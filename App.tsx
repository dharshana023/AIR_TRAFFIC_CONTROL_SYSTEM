
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { generateMockFlights, updateFlights } from './services/dataService';
import { generateInitialWeather, updateWeather } from './services/weatherService';
import { audioService, AudioEngine } from './services/audioService';
import { Flight, AirportWeather } from './types';
import FlightMap from './components/FlightMap';
import StatsPanel from './components/StatsPanel';
import AirportWeatherPanel from './components/AirportWeatherPanel';

const App: React.FC = () => {
  const [flights, setFlights] = useState<Flight[]>([]);
  const [weather, setWeather] = useState<AirportWeather[]>([]);
  const [selectedFlight, setSelectedFlight] = useState<Flight | null>(null);
  const [isAudioEnabled, setIsAudioEnabled] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isThrottled, setIsThrottled] = useState(false);
  const [currentEngine, setCurrentEngine] = useState<AudioEngine>(audioService.engine);
  const [lastVolume, setLastVolume] = useState(1.0);

  const [filters, setFilters] = useState({
    status: 'all',
    search: '',
  });
  
  const alertedIds = useRef<Set<string>>(new Set());
  const lastAlertTime = useRef<number>(0);

  useEffect(() => {
    const initialFlights = generateMockFlights(40);
    const initialWeather = generateInitialWeather();
    setFlights(initialFlights);
    setWeather(initialWeather);

    const flightTimer = setInterval(() => {
      setFlights(prev => updateFlights(prev));
    }, 1000); 

    const weatherTimer = setInterval(() => {
      setWeather(prev => updateWeather(prev));
    }, 5000);

    const speakSyncTimer = setInterval(() => {
      setIsSpeaking(audioService.speaking);
      setIsThrottled(audioService.isThrottled);
    }, 200);

    return () => {
      clearInterval(flightTimer);
      clearInterval(weatherTimer);
      clearInterval(speakSyncTimer);
    };
  }, []);

  useEffect(() => {
    if (!isAudioEnabled || audioService.speaking) return;

    const now = Date.now();
    // Safety cooldown to manage request density
    if (now - lastAlertTime.current < 25000) return; 

    const fuelCriticalFlight = flights.find(f => f.fuelRemaining < 20 && !alertedIds.current.has(f.id + '_fuel_20'));
    const fuelCautionFlight = flights.find(f => f.fuelRemaining < 30 && !alertedIds.current.has(f.id + '_fuel_30'));

    if (fuelCriticalFlight) {
      setLastVolume(1.0);
      audioService.playCriticalAlarm(1.0);
      audioService.announce(`Emergency. Flight ${fuelCriticalFlight.callsign} fuel state critical. Level at ${Math.round(fuelCriticalFlight.fuelRemaining)} percent.`, 1.0);
      alertedIds.current.add(fuelCriticalFlight.id + '_fuel_20');
      alertedIds.current.add(fuelCriticalFlight.id + '_fuel_30');
      lastAlertTime.current = now;
    } else if (fuelCautionFlight) {
      setLastVolume(0.2); 
      audioService.announce(`Advisory. Flight ${fuelCautionFlight.callsign} low fuel reserve. Level ${Math.round(fuelCautionFlight.fuelRemaining)} percent.`, 0.2);
      alertedIds.current.add(fuelCautionFlight.id + '_fuel_30');
      lastAlertTime.current = now;
    }

    const currentIds = new Set(flights.map(f => f.id));
    for (let key of alertedIds.current) {
      const flightId = key.split('_')[0];
      if (!currentIds.has(flightId)) {
        alertedIds.current.delete(key);
      }
    }
  }, [flights, isAudioEnabled]);

  const toggleEngine = () => {
    const next = currentEngine === AudioEngine.AI_ENHANCED ? AudioEngine.SYSTEM_FAILSAFE : AudioEngine.AI_ENHANCED;
    audioService.setEngine(next);
    setCurrentEngine(next);
  };

  const filteredFlights = useMemo(() => {
    return flights.filter(f => {
      const matchesStatus = filters.status === 'all' || 
        (filters.status === 'delayed' ? (f.delayMinutes > 0 || f.status === 'delayed') : f.status === filters.status);
      const searchLower = filters.search.toLowerCase();
      const matchesSearch = !filters.search || 
        f.callsign.toLowerCase().includes(searchLower) ||
        f.origin.toLowerCase().includes(searchLower) ||
        f.destination.toLowerCase().includes(searchLower);
      return matchesStatus && matchesSearch;
    });
  }, [flights, filters]);

  const activeStats = useMemo(() => {
    const total = filteredFlights.length;
    const critical = filteredFlights.filter(f => f.fuelRemaining < 20).length;
    const caution = filteredFlights.filter(f => f.fuelRemaining < 30 && f.fuelRemaining >= 20).length;
    return { total, critical, caution };
  }, [filteredFlights]);

  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-red-500 font-sans p-4 lg:p-8">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 border-b border-red-900/30 pb-6">
        <div>
          <h1 className="text-3xl font-black tracking-tighter flex items-center gap-2">
            <span className="bg-red-600 text-black px-2 py-1 rounded shadow-[0_0_15px_rgba(220,38,38,0.5)]">CRIMSON</span>
            <span className="text-zinc-100 italic">CONTROL</span>
          </h1>
          <p className="text-zinc-500 font-mono text-[10px] mt-1 uppercase tracking-widest">Sector Intelligence Node • Ver 4.2.0</p>
        </div>
        
        <div className="flex flex-wrap gap-4 items-center">
            {/* Audio Engine Selector - Fulfils "use any other api" */}
            <div className="flex bg-zinc-900 border border-zinc-800 rounded p-1">
                <button 
                   onClick={() => toggleEngine()}
                   className={`px-3 py-1.5 rounded text-[8px] font-black uppercase tracking-tighter transition-all ${currentEngine === AudioEngine.AI_ENHANCED && !isThrottled ? 'bg-red-600 text-black shadow-lg shadow-red-900/20' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                    AI Dispatcher
                </button>
                <button 
                   onClick={() => toggleEngine()}
                   className={`px-3 py-1.5 rounded text-[8px] font-black uppercase tracking-tighter transition-all ${currentEngine === AudioEngine.SYSTEM_FAILSAFE || isThrottled ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                    System Failsafe
                </button>
            </div>

            {isThrottled && (
               <div className="bg-red-900/20 border border-red-500 text-red-500 text-[8px] font-black px-2 py-1 rounded flex items-center gap-2 animate-pulse">
                  QUOTA DEPLETED: AUTO-FAILSAFE ACTIVE
               </div>
            )}
            
            <button 
              onClick={() => setIsAudioEnabled(!isAudioEnabled)}
              className={`flex items-center gap-2 px-4 py-2 rounded border font-mono text-[10px] transition-all ${
                isAudioEnabled 
                ? 'bg-red-600/10 border-red-600 text-red-500' 
                : 'bg-zinc-950 border-zinc-900 text-zinc-700'
              }`}
            >
              <div className={`w-2 h-2 rounded-full ${isAudioEnabled ? 'bg-red-500 animate-ping' : 'bg-zinc-800'}`}></div>
              {isAudioEnabled ? 'AUDIO UPLINK' : 'LINK OFFLINE'}
            </button>

            <div className="h-10 w-[1px] bg-zinc-800 mx-2"></div>
            
            <div className="text-right">
                <p className="text-zinc-500 text-[8px] uppercase font-black tracking-widest">Protocol</p>
                <div className="text-zinc-100 font-mono text-xs">A-SEC-9</div>
            </div>
        </div>
      </header>

      <AirportWeatherPanel weather={weather} />

      <main className="grid grid-cols-1 xl:grid-cols-12 gap-8 flex-grow">
        <div className="xl:col-span-8 space-y-8">
          <FlightMap flights={filteredFlights} selectedFlight={selectedFlight} onFlightSelect={setSelectedFlight} />
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-zinc-950 p-5 border border-zinc-900 rounded-lg shadow-inner">
                  <span className="text-zinc-500 text-[10px] uppercase font-mono tracking-widest">Contacts</span>
                  <p className="text-4xl font-black text-zinc-100">{activeStats.total}</p>
              </div>
              <div className="bg-zinc-950 p-5 border border-red-900/30 rounded-lg shadow-inner">
                  <span className="text-red-900 text-[10px] uppercase font-mono tracking-widest font-black">Emergency</span>
                  <p className="text-4xl font-black text-red-600">{activeStats.critical}</p>
              </div>
              <div className="bg-zinc-950 p-5 border border-yellow-900/30 rounded-lg shadow-inner">
                  <span className="text-yellow-900 text-[10px] uppercase font-mono tracking-widest font-black">Warning</span>
                  <p className="text-4xl font-black text-yellow-500">{activeStats.caution}</p>
              </div>
          </div>

          <StatsPanel flights={filteredFlights} />
        </div>

        <div className="xl:col-span-4 space-y-8 flex flex-col">
          <section className="bg-zinc-950 border border-zinc-900 rounded-lg flex-grow flex flex-col overflow-hidden shadow-2xl">
             <div className="p-5 border-b border-zinc-900 bg-black/40 space-y-4">
                 <div className="flex justify-between items-center">
                    <h2 className="text-[10px] font-black uppercase tracking-widest flex items-center gap-3">
                        <span className="w-1.5 h-1.5 bg-red-600 rounded-full shadow-[0_0_10px_rgba(239,68,68,0.8)]"></span>
                        Active Vector Log
                    </h2>
                 </div>
                 <div className="relative group">
                    <input 
                        type="text" 
                        placeholder="FILTER BY CALLSIGN..." 
                        className="w-full bg-black border border-zinc-800 rounded-md px-4 py-3 text-[10px] font-mono text-zinc-100 placeholder:text-zinc-800 focus:outline-none focus:border-red-600 transition-all uppercase tracking-widest"
                        value={filters.search}
                        onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[8px] text-zinc-800 font-black">LIVE_SCN</div>
                 </div>
             </div>

             <div className="overflow-y-auto max-h-[600px] xl:max-h-none flex-grow font-mono text-[10px]">
                 <table className="w-full text-left border-collapse">
                     <thead className="bg-black/60 sticky top-0 text-zinc-700 uppercase border-b border-zinc-900 z-10 backdrop-blur-sm">
                         <tr>
                             <th className="p-4 font-black tracking-widest">Vector</th>
                             <th className="p-4 font-black tracking-widest">Energy</th>
                             <th className="p-4 font-black tracking-widest">Status</th>
                         </tr>
                     </thead>
                     <tbody className="divide-y divide-zinc-900/50">
                         {filteredFlights.length > 0 ? filteredFlights.slice(0, 40).map(f => (
                             <tr 
                                key={f.id} 
                                onClick={() => setSelectedFlight(f)}
                                className={`hover:bg-red-900/5 cursor-pointer transition-colors group ${selectedFlight?.id === f.id ? 'bg-red-900/10 border-l-2 border-red-600' : ''}`}
                             >
                                 <td className="p-4">
                                     <div className={`font-black text-sm ${selectedFlight?.id === f.id ? 'text-red-500' : 'text-zinc-300'}`}>{f.callsign}</div>
                                     <div className="text-zinc-600 text-[8px] tracking-tighter">{f.origin} » {f.destination}</div>
                                 </td>
                                 <td className="p-4">
                                     <div className="flex flex-col gap-1.5">
                                         <div className="w-12 h-1 bg-zinc-900 rounded-full overflow-hidden">
                                             <div 
                                                className={`h-full transition-all duration-700 ${f.fuelRemaining < 20 ? 'bg-red-600' : f.fuelRemaining < 30 ? 'bg-yellow-500' : 'bg-zinc-400'}`} 
                                                style={{ width: `${f.fuelRemaining}%` }}
                                             />
                                         </div>
                                         <span className="text-[8px] text-zinc-500 font-black">{Math.round(f.fuelRemaining)}%</span>
                                     </div>
                                 </td>
                                 <td className="p-4 text-right">
                                     <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-sm ${f.fuelRemaining < 20 ? 'bg-red-600 text-black' : f.fuelRemaining < 30 ? 'bg-yellow-600/20 text-yellow-500' : 'text-zinc-700'}`}>
                                         {f.fuelRemaining < 20 ? 'CRIT' : f.fuelRemaining < 30 ? 'CAUT' : 'NORM'}
                                     </span>
                                 </td>
                             </tr>
                         )) : (
                             <tr>
                                <td colSpan={3} className="p-12 text-center text-zinc-800 font-black uppercase tracking-[0.2em] text-[10px]">
                                    No Data Received
                                </td>
                             </tr>
                         )}
                     </tbody>
                 </table>
             </div>
          </section>
        </div>
      </main>

      {selectedFlight && (
          <div className="fixed bottom-8 right-8 w-80 bg-zinc-950 border border-zinc-800 rounded-lg shadow-[0_35px_60px_-15px_rgba(0,0,0,1)] z-50 p-6 animate-in fade-in zoom-in-95 backdrop-blur-xl">
              <button onClick={() => setSelectedFlight(null)} className="absolute top-4 right-4 text-zinc-700 hover:text-red-500 transition-colors">✕</button>
              <h3 className="text-2xl font-black text-zinc-100 mb-0.5 tracking-tighter">{selectedFlight.callsign}</h3>
              <p className="text-[8px] text-red-600 font-black mb-6 uppercase tracking-[0.3em] border-b border-zinc-900 pb-2">Full Telemetry Matrix</p>
              
              <div className="space-y-4 font-mono text-xs">
                  <div className="flex justify-between border-b border-zinc-900 pb-2">
                      <span className="text-zinc-600 text-[10px] uppercase font-black">Alt / Spd</span>
                      <span className="text-zinc-100">{selectedFlight.altitude.toLocaleString()} FT / {selectedFlight.speed} KT</span>
                  </div>
                  <div className="flex justify-between border-b border-zinc-900 pb-2">
                      <span className="text-zinc-600 text-[10px] uppercase font-black">Energy</span>
                      <span className={selectedFlight.fuelRemaining < 20 ? 'text-red-500 animate-pulse font-bold' : selectedFlight.fuelRemaining < 30 ? 'text-yellow-500' : 'text-zinc-100'}>
                        {selectedFlight.fuelRemaining.toFixed(1)}%
                      </span>
                  </div>
                  <div className="flex justify-between">
                      <span className="text-zinc-600 text-[10px] uppercase font-black">Vector Status</span>
                      <span className="text-zinc-100 uppercase font-black">{selectedFlight.fuelRemaining < 20 ? 'Emergency' : selectedFlight.fuelRemaining < 30 ? 'Warning' : 'Nominal'}</span>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default App;
