
import { AirportWeather } from '../types';

const AIRPORTS = ['LHR', 'JFK', 'HND', 'DXB', 'CDG', 'SIN', 'FRA', 'LAX', 'SYD', 'PEK'];

const CONDITIONS: AirportWeather['condition'][] = ['Clear', 'Fog', 'Storm', 'Snow', 'Cloudy'];

export const generateInitialWeather = (): AirportWeather[] => {
  return AIRPORTS.map(code => createWeather(code));
};

const createWeather = (code: string): AirportWeather => {
  const condition = CONDITIONS[Math.floor(Math.random() * CONDITIONS.length)];
  const visibility = condition === 'Fog' ? Math.random() * 2 : Math.random() * 10 + 5;
  const windSpeed = condition === 'Storm' ? Math.random() * 40 + 20 : Math.random() * 15;
  
  let status: AirportWeather['status'] = 'Good';
  if (visibility < 3 || windSpeed > 35) status = 'Critical';
  else if (visibility < 6 || windSpeed > 20) status = 'Fair';

  return {
    code,
    temp: Math.floor(Math.random() * 35) - 5,
    condition,
    visibility: parseFloat(visibility.toFixed(1)),
    windSpeed: Math.floor(windSpeed),
    status
  };
};

export const updateWeather = (current: AirportWeather[]): AirportWeather[] => {
  return current.map(w => {
    if (Math.random() > 0.8) {
      // Small fluctuation
      const newTemp = w.temp + (Math.random() > 0.5 ? 1 : -1);
      return { ...w, temp: newTemp };
    }
    if (Math.random() > 0.98) {
      // Condition change
      return createWeather(w.code);
    }
    return w;
  });
};
