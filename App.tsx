
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { generateMockFlights, updateFlights } from './services/dataService';
import { generateInitialWeather, updateWeather } from './services/weatherService';
import { audioService } from './services/audioService';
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
    // 8s cooldown to allow for sequential reporting
    if (now - lastAlertTime.current < 8000) return; 

    // TIER 1: Fuel < 30% (Low Volume)
    // TIER 2: Fuel < 20% (High Volume + Alarm)
    const fuelCriticalFlight = flights.find(f => f.fuelRemaining < 20 && !alertedIds.current.has(f.id + '_fuel_20'));
    const fuelCautionFlight = flights.find(f => f.fuelRemaining < 30 && !alertedIds.current.has(f.id + '_fuel_30'));
    const delayFlight = flights.find(f => f.delayMinutes > 60 && !alertedIds.current.has(f.id + '_delay'));

    if (fuelCriticalFlight) {
      setLastVolume(1.0);
      audioService.playCriticalAlarm(1.0);
      audioService.announce(`Emergency. Flight ${fuelCriticalFlight.callsign} fuel state critical. Level at ${Math.round(fuelCriticalFlight.fuelRemaining)} percent. Priority landing vector requested.`, 1.0);
      alertedIds.current.add(fuelCriticalFlight.id + '_fuel_20');
      alertedIds.current.add(fuelCriticalFlight.id + '_fuel_30'); // Suppress caution if critical hits first
      lastAlertTime.current = now;
    } else if (fuelCautionFlight) {
      setLastVolume(0.3);
      audioService.announce(`Advisory. Flight ${fuelCautionFlight.callsign} has reached low fuel reserve threshold. Current level ${Math.round(fuelCautionFlight.fuelRemaining)} percent. Monitor closely.`, 0.3);
      alertedIds.current.add(fuelCautionFlight.id + '_fuel_30');
      lastAlertTime.current = now;
    } else if (delayFlight) {
      setLastVolume(0.6);
      audioService.announce(`System Note. Flight ${delayFlight.callsign} experiencing prolonged delay exceeding 60 minutes. Logistics update required.`, 0.6);
      alertedIds.current.add(delayFlight.id + '_delay');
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
          <p className="text-zinc-500 font-mono text-xs mt-1 uppercase tracking-widest">Global Air Traffic EDA System • Ver 3.9.0</p>
        </div>
        <div className="flex gap-4 items-center">
            {isSpeaking && (
              <div className={`flex items-center gap-2 text-[8px] font-black text-white px-2 py-1 rounded animate-pulse border ${lastVolume > 0.5 ? 'bg-red-600 border-red-400 shadow-[0_0_10px_rgba(239,68,68,0.6)]' : 'bg-red-900/40 border-red-800'}`}>
                <span className="w-1.5 h-1.5 bg-white rounded-full"></span>
                {lastVolume > 0.5 ? 'PRIORITY DISPATCH' : 'ROUTINE COMMS'}
              </div>
            )}
            <button 
              onClick={() => setIsAudioEnabled(!isAudioEnabled)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded border font-mono text-[10px] transition-all ${
                isAudioEnabled 
                ? 'bg-red-600/20 border-red-600 text-red-500 shadow-[0_0_10px_rgba(220,38,38,0.2)]' 
                : 'bg-zinc-900 border-zinc-800 text-zinc-500'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isAudioEnabled ? 'bg-red-500 animate-pulse' : 'bg-zinc-700'}`}></span>
              {isAudioEnabled ? 'AUDIO INTELLIGENCE LIVE' : 'AUDIO MUTED'}
            </button>
            <div className="h-10 w-[1px] bg-zinc-800"></div>
            <div className="text-right">
                <p className="text-zinc-500 text-[10px] uppercase font-bold tracking-tighter">Status</p>
                <div className="flex items-center gap-2 text-green-500 font-mono text-xs">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                    ACTIVE
                </div>
            </div>
        </div>
      </header>

      <AirportWeatherPanel weather={weather} />

      <main className="grid grid-cols-1 xl:grid-cols-12 gap-8 flex-grow">
        <div className="xl:col-span-8 space-y-8">
          <FlightMap 
            flights={filteredFlights} 
            selectedFlight={selectedFlight} 
            onFlightSelect={setSelectedFlight} 
          />
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-zinc-900/40 p-4 border border-red-900/20 rounded-lg shadow-inner">
                  <span className="text-zinc-500 text-[10px] uppercase font-mono tracking-widest">Active Contacts</span>
                  <p className="text-3xl font-black text-white">{activeStats.total}</p>
              </div>
              <div className="bg-zinc-900/40 p-4 border border-red-900/20 rounded-lg shadow-inner">
                  <span className="text-zinc-500 text-[10px] uppercase font-mono tracking-widest">Critical Alert Vector</span>
                  <p className="text-3xl font-black text-red-600">{activeStats.critical}</p>
              </div>
              <div className="bg-zinc-900/40 p-4 border border-red-900/20 rounded-lg shadow-inner">
                  <span className="text-zinc-500 text-[10px] uppercase font-mono tracking-widest">Caution Contacts</span>
                  <p className="text-3xl font-black text-yellow-500">{activeStats.caution}</p>
              </div>
          </div>

          <StatsPanel flights={filteredFlights} />
        </div>

        <div className="xl:col-span-4 space-y-8 flex flex-col">
          <section className="bg-zinc-900/40 border border-zinc-800 rounded-lg flex-grow flex flex-col overflow-hidden">
             <div className="p-4 border-b border-zinc-800 bg-zinc-950/50 space-y-4">
                 <div className="flex justify-between items-center">
                    <h2 className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                        <span className="w-2 h-2 bg-red-600 rounded-full"></span>
                        Mission Log
                    </h2>
                 </div>
                 
                 <div className="grid grid-cols-2 gap-2">
                    <div className="col-span-2">
                        <input 
                            type="text" 
                            placeholder="SEARCH CONTACTS..." 
                            className="w-full bg-black border border-zinc-800 rounded px-3 py-2 text-[10px] font-mono text-zinc-100 placeholder:text-zinc-700 focus:outline-none focus:border-red-600 transition-colors uppercase"
                            value={filters.search}
                            onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                        />
                    </div>
                 </div>
             </div>

             <div className="overflow-y-auto max-h-[600px] xl:max-h-none flex-grow font-mono text-[10px]">
                 <table className="w-full text-left border-collapse">
                     <thead className="bg-zinc-900 sticky top-0 text-zinc-600 uppercase border-b border-zinc-800 z-10">
                         <tr>
                             <th className="p-3 font-black">Callsign</th>
                             <th className="p-3 font-black">Fuel</th>
                             <th className="p-3 font-black">Status</th>
                         </tr>
                     </thead>
                     <tbody className="divide-y divide-zinc-800/30">
                         {filteredFlights.length > 0 ? filteredFlights.slice(0, 50).map(f => (
                             <tr 
                                key={f.id} 
                                onClick={() => setSelectedFlight(f)}
                                className={`hover:bg-red-900/10 cursor-pointer transition-colors group ${selectedFlight?.id === f.id ? 'bg-red-900/20' : ''}`}
                             >
                                 <td className="p-3">
                                     <div className={`font-bold ${selectedFlight?.id === f.id ? 'text-red-400' : 'text-zinc-200'}`}>{f.callsign}</div>
                                     <div className="text-zinc-600 text-[8px]">{f.origin} → {f.destination}</div>
                                 </td>
                                 <td className="p-3">
                                     <div className={`w-10 h-1.5 rounded-full overflow-hidden bg-zinc-800`}>
                                         <div 
                                            className={`h-full transition-all duration-1000 ${f.fuelRemaining < 20 ? 'bg-red-600 animate-pulse' : f.fuelRemaining < 30 ? 'bg-orange-500' : 'bg-green-600'}`} 
                                            style={{ width: `${f.fuelRemaining}%` }}
                                         />
                                     </div>
                                 </td>
                                 <td className="p-3">
                                     <span className={`px-1 text-[8px] rounded-sm uppercase font-black ${f.fuelRemaining < 20 ? 'text-red-500' : f.fuelRemaining < 30 ? 'text-orange-400' : 'text-zinc-500'}`}>
                                         {f.fuelRemaining < 20 ? 'CRITICAL' : f.fuelRemaining < 30 ? 'CAUTION' : 'STABLE'}
                                     </span>
                                 </td>
                             </tr>
                         )) : (
                             <tr>
                                <td colSpan={3} className="p-8 text-center text-zinc-700 italic font-mono uppercase tracking-widest text-[8px]">
                                    No contacts found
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
          <div className="fixed bottom-8 right-8 w-80 bg-zinc-900 border-2 border-red-600 rounded-lg shadow-[0_0_50px_rgba(220,38,38,0.4)] z-50 p-6 animate-in slide-in-from-bottom-4 backdrop-blur-md bg-opacity-95">
              <button onClick={() => setSelectedFlight(null)} className="absolute top-4 right-4 text-zinc-500 hover:text-white transition-colors">✕</button>
              <h3 className="text-xl font-black text-white mb-1 flex items-center gap-2">
                {selectedFlight.callsign}
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-ping"></span>
              </h3>
              <p className="text-[10px] text-red-500 font-mono mb-4 uppercase tracking-widest border-b border-red-900/30 pb-2">Telemetry Data</p>
              
              <div className="space-y-3 font-mono text-xs">
                  <div className="flex justify-between border-b border-zinc-800 pb-1">
                      <span className="text-zinc-500 text-[10px] uppercase tracking-tighter">Current Fuel</span>
                      <span className={selectedFlight.fuelRemaining < 20 ? 'text-red-500 animate-pulse font-bold' : selectedFlight.fuelRemaining < 30 ? 'text-orange-400' : 'text-zinc-100'}>
                        {selectedFlight.fuelRemaining.toFixed(1)}%
                      </span>
                  </div>
                  <div className="flex justify-between border-b border-zinc-800 pb-1">
                      <span className="text-zinc-500 text-[10px] uppercase tracking-tighter">Status Vector</span>
                      <span className="text-zinc-100">{selectedFlight.fuelRemaining < 20 ? 'EMERGENCY' : selectedFlight.fuelRemaining < 30 ? 'CAUTION' : 'NORMAL'}</span>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default App;
