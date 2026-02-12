
export interface Flight {
  id: string;
  callsign: string;
  origin: string;
  destination: string;
  altitude: number; // in ft
  speed: number; // in knots
  latitude: number;
  longitude: number;
  status: 'en-route' | 'ascending' | 'descending' | 'delayed';
  delayMinutes: number;
  fuelRemaining: number;
  heading: number;
}

export interface AirportWeather {
  code: string;
  temp: number;
  condition: 'Clear' | 'Fog' | 'Storm' | 'Snow' | 'Cloudy';
  visibility: number; // miles
  windSpeed: number; // knots
  status: 'Good' | 'Fair' | 'Critical';
}

export interface AirportStats {
  id: string;
  name: string;
  load: number; // 0-100
  weatherCode: string;
  visibility: number; // miles
}

export interface FlightTelemetryChunk {
  timestamp: number;
  flights: Flight[];
}
