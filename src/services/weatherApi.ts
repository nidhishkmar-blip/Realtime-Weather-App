import type {WeatherData} from '../types/weather';

export class WeatherApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'WeatherApiError';
    this.status = status;
  }
}

export async function getWeatherInfo(city: string): Promise<WeatherData> {
  const trimmedCity = city.trim();

  try {
    const response = await fetch(`/api/weather?city=${encodeURIComponent(trimmedCity)}`);
    const data = await response.json();

    if (!response.ok) {
      throw new WeatherApiError(
        data?.error ?? `Unable to load weather data for "${trimmedCity}".`,
        response.status,
      );
    }

    return data as WeatherData;
  } catch (error) {
    if (error instanceof WeatherApiError) {
      console.error(`[WeatherApp] API error (${error.status}) for "${trimmedCity}":`, error.message);
      throw error;
    }

    console.error(`[WeatherApp] Network failure while fetching weather for "${trimmedCity}":`, error);
    throw new WeatherApiError(
      'Network error. Please check your connection and try again.',
      0,
    );
  }
}
