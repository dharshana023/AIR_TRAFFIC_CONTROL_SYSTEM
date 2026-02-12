
import React from 'react';
import { AirportWeather } from '../types';

interface Props {
  weather: AirportWeather[];
}

const AirportWeatherPanel: React.FC<Props> = ({ weather }) => {
  const getStatusClasses = (status: AirportWeather['status']) => {
    switch (status) {
      case 'Good':
        return 'text-green-500';
      case 'Fair':
        return 'text-yellow-500';
      case 'Critical':
        return 'text-red-500 animate-pulse drop-shadow-[0_0_5px_rgba(239,68,68,1)]';
      default:
        return 'text-zinc-500';
    }
  };

  const getConditionIcon = (condition: AirportWeather['condition']) => {
    switch (condition) {
      case 'Clear': return '☀';
      case 'Cloudy': return '☁';
      case 'Fog': return '≡';
      case 'Storm': return '⚡';
      case 'Snow': return '❄';
      default: return '•';
    }
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-10 gap-2 mb-8">
      {weather.map((item) => (
        <div 
          key={item.code} 
          className={`bg-zinc-900/40 border p-2 rounded flex flex-col items-center justify-center transition-all group ${
            item.status === 'Critical' ? 'border-red-600/50 shadow-[inset_0_0_10px_rgba(220,38,38,0.1)]' : 'border-zinc-800 hover:border-red-900/40'
          }`}
        >
          <div className="flex justify-between w-full px-1 mb-1">
            <span className="text-[10px] font-black text-white">{item.code}</span>
            <span className={`text-[8px] font-mono leading-none ${getStatusClasses(item.status)}`}>●</span>
          </div>
          <div className="text-lg mb-1 group-hover:scale-110 transition-transform">
            {getConditionIcon(item.condition)}
          </div>
          <div className="text-[10px] font-mono text-zinc-100">{item.temp}°C</div>
          <div className="text-[7px] font-mono text-zinc-500 uppercase tracking-tighter">
            VIS: {item.visibility}M
          </div>
        </div>
      ))}
    </div>
  );
};

export default AirportWeatherPanel;
