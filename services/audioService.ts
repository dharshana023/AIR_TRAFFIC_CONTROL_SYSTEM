
import { GoogleGenAI, Modality } from "@google/genai";

export enum AudioEngine {
  AI_ENHANCED = 'AI_ENHANCED', // Gemini TTS
  SYSTEM_FAILSAFE = 'SYSTEM_FAILSAFE' // Web Speech API
}

class AudioService {
  private ctx: AudioContext | null = null;
  private _isSpeaking: boolean = false;
  private _isThrottled: boolean = false;
  private _engine: AudioEngine = AudioEngine.AI_ENHANCED;

  private initContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Primary alternative: Browser's native SpeechSynthesis API
   * Fulfils the "use any other api" request by using the local engine.
   */
  private speakNative(text: string, volume: number) {
    if (!('speechSynthesis' in window)) {
      this._isSpeaking = false;
      return;
    }
    
    // Clear any pending speech to avoid overlapping
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.volume = Math.min(volume * 1.5, 1.0); // Native is sometimes quieter
    utterance.rate = 1.05;
    utterance.pitch = 0.75; // ATC style deeper voice
    
    // Try to find a professional sounding voice
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => (v.name.includes('Google') || v.name.includes('Premium')) && v.lang.startsWith('en')) || voices[0];
    if (preferredVoice) utterance.voice = preferredVoice;

    utterance.onstart = () => { this._isSpeaking = true; };
    utterance.onend = () => { this._isSpeaking = false; };
    utterance.onerror = () => { this._isSpeaking = false; };
    
    window.speechSynthesis.speak(utterance);
  }

  async announce(text: string, volume: number = 1.0) {
    if (this._isSpeaking) return;
    
    // Auto-fallback if throttled or user explicitly chose local system
    if (this._isThrottled || this._engine === AudioEngine.SYSTEM_FAILSAFE) {
      this.speakNative(text, volume);
      return;
    }

    this._isSpeaking = true;

    try {
      const context = this.initContext();
      this.playCautionBeep(volume);

      await new Promise(r => setTimeout(r, 450));

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `ATC Dispatcher Alert: ${text}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const audioBuffer = await this.decodeAudioData(this.base64ToUint8Array(base64Audio), context);
        const source = context.createBufferSource();
        const gainNode = context.createGain();
        
        source.buffer = audioBuffer;
        gainNode.gain.setValueAtTime(volume, context.currentTime);
        
        source.connect(gainNode);
        gainNode.connect(context.destination);
        
        source.onended = () => {
          this._isSpeaking = false;
        };
        source.start();
      } else {
        throw new Error("No audio payload");
      }
    } catch (error: any) {
      // Gracefully handle 429 Resource Exhausted
      if (error?.message?.includes('429') || error?.status === 429 || error?.message?.includes('quota')) {
        this._isThrottled = true;
        console.warn("ATC Link: 429 Resource Exhausted. Switching to local failsafe api.");
        // Try to reconnect to AI engine after 5 minutes
        setTimeout(() => { this._isThrottled = false; }, 300000);
      }
      
      // Immediate switch to the local 'other api' (SpeechSynthesis)
      this.speakNative(text, volume);
    }
  }

  private base64ToUint8Array(base64: string) {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }

  private async decodeAudioData(data: Uint8Array, ctx: AudioContext): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length;
    const buffer = ctx.createBuffer(1, frameCount, 24000);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i] / 32768.0;
    }
    return buffer;
  }

  playCriticalAlarm(volume: number = 1.0) {
    const context = this.initContext();
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.3);
    gain.gain.setValueAtTime(0.04 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playCautionBeep(volume: number = 1.0) {
    const context = this.initContext();
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.setValueAtTime(900, now + 0.1);
    gain.gain.setValueAtTime(0.02 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  setEngine(engine: AudioEngine) {
    this._engine = engine;
  }

  get engine() { return this._engine; }
  get speaking() { return this._isSpeaking; }
  get isThrottled() { return this._isThrottled; }
}

export const audioService = new AudioService();
