import type {PlaceSuggestion, WeatherData} from '../types/weather';

export class WeatherApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'WeatherApiError';
    this.status = status;
  }
}

export async function getPlaceSuggestions(
  query: string,
  signal?: AbortSignal,
): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 1) {
    return [];
  }

  try {
    const response = await fetch(`/api/suggest?q=${encodeURIComponent(trimmed)}`, {signal});
    if (!response.ok) {
      return [];
    }
    const data = (await response.json()) as {suggestions?: PlaceSuggestion[]};
    return Array.isArray(data.suggestions) ? data.suggestions : [];
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return [];
    }
    return [];
  }
}

export async function getWeatherInfo(
  city: string,
  coords?: {lat: number; lon: number; country?: string},
): Promise<WeatherData> {
  const trimmedCity = city.trim();
  const params = new URLSearchParams({city: trimmedCity});

  if (coords) {
    params.set('lat', String(coords.lat));
    params.set('lon', String(coords.lon));
    if (coords.country) {
      params.set('country', coords.country);
    }
  }

  try {
    const response = await fetch(`/api/weather?${params.toString()}`);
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
      if (error.status >= 500) {
        console.error(`[WeatherApp] Server error (${error.status}) for "${trimmedCity}":`, error.message);
      }
      throw error;
    }

    console.error(`[WeatherApp] Network failure while fetching weather for "${trimmedCity}":`, error);
    throw new WeatherApiError(
      'Network error. Please check your connection and try again.',
      0,
    );
  }
}
