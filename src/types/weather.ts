export type TempUnit = 'C' | 'F';

export type WeatherTier = 'frost' | 'storm' | 'warm' | 'cool';

export interface DailyForecast {
  date: string;
  tempMin: number;
  tempMax: number;
  weather: string;
  conditionMain: string;
  precipChance: number;
}

export interface WeatherData {
  city: string;
  country: string;
  temp: number;
  tempMin: number;
  tempMax: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  pressure: number;
  weather: string;
  conditionMain: string;
  latitude: number;
  longitude: number;
  updatedAt: string;
  provider: 'openweathermap' | 'open-meteo';
  dailyForecast: DailyForecast[];
}

export interface PlaceSuggestion {
  id: string;
  name: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
}

export function formatTemp(celsius: number, unit: TempUnit): string {
  const value = unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
  return `${Math.round(value)}°`;
}

export function formatTempWithUnit(celsius: number, unit: TempUnit): string {
  const value = unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
  return `${Math.round(value)}°${unit}`;
}

export function getWeatherTier(info: WeatherData): WeatherTier {
  const main = info.conditionMain.toLowerCase();
  if (info.temp <= 0 || main.includes('snow')) {
    return 'frost';
  }
  if (
    main.includes('thunderstorm') ||
    main.includes('rain') ||
    main.includes('drizzle') ||
    info.humidity >= 85
  ) {
    return 'storm';
  }
  if (info.temp >= 20 && !main.includes('fog')) {
    return 'warm';
  }
  return 'cool';
}
