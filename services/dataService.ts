
import { Flight } from '../types';

const AIRPORTS = ['LHR', 'JFK', 'HND', 'DXB', 'CDG', 'SIN', 'FRA', 'LAX', 'SYD', 'PEK'];
const CALLSIGNS = ['BAW', 'UAL', 'DLH', 'QFA', 'AFR', 'EMR', 'ANA', 'SIA', 'AIC', 'AAL'];

export const generateMockFlights = (count: number): Flight[] => {
  return Array.from({ length: count }, (_, i) => createNewFlight(i));
};

const createNewFlight = (indexOffset: number): Flight => {
  const origin = AIRPORTS[Math.floor(Math.random() * AIRPORTS.length)];
  let destination = AIRPORTS[Math.floor(Math.random() * AIRPORTS.length)];
  while (destination === origin) {
    destination = AIRPORTS[Math.floor(Math.random() * AIRPORTS.length)];
  }

  return {
    id: `FL-${Date.now()}-${indexOffset}`,
    callsign: `${CALLSIGNS[Math.floor(Math.random() * CALLSIGNS.length)]}${Math.floor(Math.random() * 900) + 100}`,
    origin,
    destination,
    altitude: Math.floor(Math.random() * 30000) + 10000,
    speed: Math.floor(Math.random() * 150) + 350,
    latitude: (Math.random() * 140) - 70,
    longitude: (Math.random() * 300) - 150,
    status: ['en-route', 'ascending', 'descending', 'delayed'][Math.floor(Math.random() * 4)] as any,
    delayMinutes: Math.floor(Math.random() * 120) > 100 ? Math.floor(Math.random() * 60) : 0,
    fuelRemaining: Math.floor(Math.random() * 80) + 20,
    heading: Math.floor(Math.random() * 360),
  };
};

export const updateFlights = (flights: Flight[]): Flight[] => {
  // Update existing
  let updated = flights.map(f => ({
    ...f,
    latitude: f.latitude + (Math.random() - 0.5) * 0.15,
    longitude: f.longitude + (Math.random() - 0.5) * 0.15,
    altitude: Math.max(0, f.altitude + (Math.random() - 0.5) * 50),
    heading: (f.heading + (Math.random() - 0.5) * 3) % 360,
    fuelRemaining: Math.max(0, f.fuelRemaining - 0.05),
  }));

  // Occasionally remove a flight (landed)
  if (updated.length > 20 && Math.random() > 0.95) {
    updated.splice(Math.floor(Math.random() * updated.length), 1);
  }

  // Occasionally add a flight (takeoff)
  if (updated.length < 50 && Math.random() > 0.9) {
    updated.push(createNewFlight(updated.length));
  }

  return updated;
};

/**
 * Calculates a trajectory of coordinates for the next X minutes.
 * Uses a basic spherical approximation for visualization.
 */
export const calculatePredictionPath = (
  flight: Flight,
  minutes: number = 30,
  steps: number = 10
): [number, number][] => {
  const points: [number, number][] = [[flight.longitude, flight.latitude]];
  const speedKnots = flight.speed;
  const headingRad = (flight.heading * Math.PI) / 180;
  
  // Speed is in Nautical Miles per Hour. 
  // 1 NM is roughly 1 minute of latitude.
  const totalDistance = (speedKnots / 60) * minutes;
  const distPerStep = totalDistance / steps;

  let currentLat = flight.latitude;
  let currentLon = flight.longitude;

  for (let i = 1; i <= steps; i++) {
    // Approximation for local movement:
    // dLat = dist * cos(heading) / 60
    // dLon = dist * sin(heading) / (60 * cos(lat))
    const dLat = (distPerStep * Math.cos(headingRad)) / 60;
    const dLon = (distPerStep * Math.sin(headingRad)) / (60 * Math.cos((currentLat * Math.PI) / 180));
    
    currentLat += dLat;
    currentLon += dLon;
    
    // Boundary checks
    if (currentLat > 90) currentLat = 90;
    if (currentLat < -90) currentLat = -90;
    if (currentLon > 180) currentLon -= 360;
    if (currentLon < -180) currentLon += 360;

    points.push([currentLon, currentLat]);
  }

  return points;
};
