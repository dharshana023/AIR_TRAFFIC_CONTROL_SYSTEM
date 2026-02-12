
import { GoogleGenAI, Modality } from "@google/genai";

class AudioService {
  private ctx: AudioContext | null = null;
  private isSpeaking: boolean = false;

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
   * @param text The message to announce
   * @param volume Multiplier from 0.1 to 1.0
   */
  async announce(text: string, volume: number = 1.0) {
    if (this.isSpeaking) return;
    this.isSpeaking = true;

    try {
      const context = this.initContext();
      
      // Play a pre-announcement chime scaled by volume
      this.playCautionBeep(volume);
      await new Promise(r => setTimeout(r, 400));

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `Announce clearly and professionally: ${text}` }] }],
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
          this.isSpeaking = false;
        };
        source.start();
      } else {
        this.isSpeaking = false;
      }
    } catch (error) {
      console.error("TTS Announcement Error:", error);
      this.isSpeaking = false;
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
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.5);
    gain.gain.setValueAtTime(0.05 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001 * volume, now + 0.5);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  playCautionBeep(volume: number = 1.0) {
    const context = this.initContext();
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.1);
    gain.gain.setValueAtTime(0.03 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001 * volume, now + 0.2);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  get speaking() {
    return this.isSpeaking;
  }
}

export const audioService = new AudioService();
