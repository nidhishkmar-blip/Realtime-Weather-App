import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

interface DailyForecast {
  date: string;
  tempMin: number;
  tempMax: number;
  weather: string;
  conditionMain: string;
  precipChance: number;
}

interface WeatherResponse {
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

function mapWmoCode(code: number): {description: string; main: string} {
  if (code === 0) return {description: 'clear sky', main: 'Clear'};
  if (code === 1) return {description: 'mainly clear', main: 'Clear'};
  if (code === 2) return {description: 'partly cloudy', main: 'Clouds'};
  if (code === 3) return {description: 'overcast clouds', main: 'Clouds'};
  if (code === 45 || code === 48) return {description: 'foggy mist', main: 'Fog'};
  if (code >= 51 && code <= 55) return {description: 'light drizzle', main: 'Drizzle'};
  if (code === 56 || code === 57) return {description: 'freezing drizzle', main: 'Snow'};
  if (code === 61) return {description: 'light rain', main: 'Rain'};
  if (code === 63) return {description: 'moderate rain', main: 'Rain'};
  if (code === 65) return {description: 'heavy rain', main: 'Rain'};
  if (code === 66 || code === 67) return {description: 'freezing rain', main: 'Snow'};
  if (code === 71) return {description: 'light snow', main: 'Snow'};
  if (code === 73) return {description: 'moderate snow', main: 'Snow'};
  if (code === 75 || code === 77) return {description: 'heavy snowfall', main: 'Snow'};
  if (code >= 80 && code <= 82) return {description: 'rain showers', main: 'Rain'};
  if (code === 85 || code === 86) return {description: 'snow showers', main: 'Snow'};
  if (code === 95) return {description: 'thunderstorm', main: 'Thunderstorm'};
  if (code === 96 || code === 99) return {description: 'thunderstorm with hail', main: 'Thunderstorm'};
  return {description: 'partly cloudy', main: 'Clouds'};
}

class OpenWeatherFallbackError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OpenWeatherFallbackError';
  }
}

let openWeatherKeyWarned = false;

async function fetchFromOpenWeatherMap(city: string, apiKey: string): Promise<WeatherResponse | null> {
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=metric&appid=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {signal: AbortSignal.timeout(8000)});

  if (res.status === 404) {
    return null;
  }

  if (res.status === 401 || res.status === 403 || res.status === 429) {
    throw new OpenWeatherFallbackError(`OpenWeatherMap returned status ${res.status}`);
  }

  if (!res.ok) {
    throw new Error(`OpenWeatherMap request failed with status ${res.status}`);
  }

  const data = (await res.json()) as {
    name: string;
    sys?: {country?: string};
    main: {
      temp: number;
      temp_min: number;
      temp_max: number;
      feels_like: number;
      humidity: number;
      pressure: number;
    };
    wind?: {speed?: number};
    weather?: Array<{description?: string; main?: string}>;
    coord?: {lat?: number; lon?: number};
  };

  const lat = data.coord?.lat ?? 0;
  const lon = data.coord?.lon ?? 0;
  const dailyForecast = await fetchDailyForecastOnly(lat, lon).catch(() => []);

  return {
    city: data.name,
    country: data.sys?.country ?? '',
    temp: Math.round(data.main.temp * 10) / 10,
    tempMin: Math.round(data.main.temp_min * 10) / 10,
    tempMax: Math.round(data.main.temp_max * 10) / 10,
    feelsLike: Math.round(data.main.feels_like * 10) / 10,
    humidity: Math.round(data.main.humidity),
    windSpeed: Math.round((data.wind?.speed ?? 0) * 10) / 10,
    pressure: Math.round(data.main.pressure),
    weather: data.weather?.[0]?.description ?? 'clear sky',
    conditionMain: data.weather?.[0]?.main ?? 'Clear',
    latitude: lat,
    longitude: lon,
    updatedAt: new Date().toISOString(),
    provider: 'openweathermap',
    dailyForecast,
  };
}

interface GeoMatch {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
}

async function resolveWithArcGis(city: string): Promise<GeoMatch | null> {
  const url =
    `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates` +
    `?SingleLine=${encodeURIComponent(city)}&f=json&maxLocations=1&outFields=PlaceName,City,Region,Country,Match_addr`;

  const res = await fetch(url, {signal: AbortSignal.timeout(8000)});
  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      address?: string;
      score?: number;
      location?: {x: number; y: number};
      attributes?: {
        PlaceName?: string;
        City?: string;
        Region?: string;
        Country?: string;
        Match_addr?: string;
      };
    }>;
  };

  const best = data.candidates?.[0];
  if (!best?.location || (best.score ?? 0) < 70) {
    return null;
  }

  const name =
    best.attributes?.PlaceName?.trim() ||
    best.attributes?.City?.trim() ||
    best.address?.split(',')[0]?.trim() ||
    city;

  const country = best.attributes?.Country?.trim() ?? '';

  return {
    name,
    country,
    latitude: best.location.y,
    longitude: best.location.x,
  };
}

async function resolveLocation(city: string): Promise<GeoMatch | null> {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const geoRes = await fetch(geoUrl, {signal: AbortSignal.timeout(8000)});

  if (geoRes.ok) {
    const geoJson = (await geoRes.json()) as {
      results?: Array<{
        name: string;
        country_code?: string;
        country?: string;
        latitude: number;
        longitude: number;
      }>;
    };

    const match = geoJson.results?.[0];
    if (match) {
      return {
        name: match.name,
        country: match.country_code ?? match.country ?? '',
        latitude: match.latitude,
        longitude: match.longitude,
      };
    }
  }

  return resolveWithArcGis(city);
}

interface PlaceSuggestion {
  id: string;
  name: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
}

function parseDailyForecast(daily?: {
  time?: string[];
  weather_code?: number[];
  temperature_2m_max?: number[];
  temperature_2m_min?: number[];
  precipitation_probability_max?: number[];
}): DailyForecast[] {
  if (!daily?.time || daily.time.length <= 1) {
    return [];
  }

  // Skip index 0 (today) so the array strictly represents the next 7 days
  return daily.time.slice(1, 8).map((date, offset) => {
    const idx = offset + 1;
    const mapped = mapWmoCode(daily.weather_code?.[idx] ?? 2);
    return {
      date,
      tempMin: Math.round((daily.temperature_2m_min?.[idx] ?? 0) * 10) / 10,
      tempMax: Math.round((daily.temperature_2m_max?.[idx] ?? 0) * 10) / 10,
      weather: mapped.description,
      conditionMain: mapped.main,
      precipChance: Math.round(daily.precipitation_probability_max?.[idx] ?? 0),
    };
  });
}

async function fetchDailyForecastOnly(latitude: number, longitude: number): Promise<DailyForecast[]> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=8`;

  const res = await fetch(url, {signal: AbortSignal.timeout(6000)});
  if (!res.ok) return [];
  const json = (await res.json()) as {
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
    };
  };
  return parseDailyForecast(json.daily);
}

async function fetchOpenMeteoByCoords(match: GeoMatch): Promise<WeatherResponse> {
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${match.latitude}&longitude=${match.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,surface_pressure` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&wind_speed_unit=ms&timezone=auto&forecast_days=8`;

  const wxRes = await fetch(forecastUrl, {signal: AbortSignal.timeout(8000)});
  if (!wxRes.ok) {
    throw new Error(`Weather forecast request failed with status ${wxRes.status}`);
  }

  const wxJson = (await wxRes.json()) as {
    current: {
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      weather_code: number;
      wind_speed_10m: number;
      surface_pressure: number;
    };
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
    };
  };

  const condition = mapWmoCode(wxJson.current.weather_code);
  const currentTemp = wxJson.current.temperature_2m;

  return {
    city: match.name,
    country: match.country,
    temp: Math.round(currentTemp * 10) / 10,
    tempMin: Math.round((wxJson.daily?.temperature_2m_min?.[0] ?? currentTemp) * 10) / 10,
    tempMax: Math.round((wxJson.daily?.temperature_2m_max?.[0] ?? currentTemp) * 10) / 10,
    feelsLike: Math.round(wxJson.current.apparent_temperature * 10) / 10,
    humidity: Math.round(wxJson.current.relative_humidity_2m),
    windSpeed: Math.round(wxJson.current.wind_speed_10m * 10) / 10,
    pressure: Math.round(wxJson.current.surface_pressure),
    weather: condition.description,
    conditionMain: condition.main,
    latitude: match.latitude,
    longitude: match.longitude,
    updatedAt: new Date().toISOString(),
    provider: 'open-meteo',
    dailyForecast: parseDailyForecast(wxJson.daily),
  };
}

async function fetchFromOpenMeteo(city: string): Promise<WeatherResponse | null> {
  const match = await resolveLocation(city);
  if (!match) {
    return null;
  }
  return fetchOpenMeteoByCoords(match);
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function dedupeSuggestions(items: PlaceSuggestion[], limit: number): PlaceSuggestion[] {
  const out: PlaceSuggestion[] = [];

  for (const item of items) {
    const cleanName = item.name.trim();
    if (!cleanName) continue;

    const normName = normalizeText(cleanName);
    const normCountry = normalizeText(item.country);
    const isDuplicate = out.some((existing) => {
      const sameName = normalizeText(existing.name) === normName;
      const sameCoords =
        Math.abs(existing.latitude - item.latitude) < 0.05 &&
        Math.abs(existing.longitude - item.longitude) < 0.05;
      const sameRegion =
        sameName &&
        normalizeText(existing.country) === normCountry &&
        normalizeText(existing.region) === normalizeText(item.region);
      return (sameName && sameCoords) || sameRegion;
    });

    if (isDuplicate) continue;
    out.push({...item, name: cleanName});
    if (out.length >= limit) break;
  }

  return out;
}

async function suggestFromPhoton(query: string): Promise<PlaceSuggestion[]> {
  const isSingleChar = query.length === 1;
  const layerParam = isSingleChar ? '&layer=city' : '';
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=8${layerParam}&lang=en`;

  const res = await fetch(url, {signal: AbortSignal.timeout(5000)});
  if (!res.ok) return [];

  const data = (await res.json()) as {
    features?: Array<{
      geometry?: {coordinates?: [number, number]};
      properties?: {
        osm_id?: number;
        name?: string;
        city?: string;
        state?: string;
        county?: string;
        country?: string;
        countrycode?: string;
      };
    }>;
  };

  const lowerQuery = query.toLowerCase();
  const mapped: PlaceSuggestion[] = [];

  for (const f of data.features ?? []) {
    const coords = f.geometry?.coordinates;
    const p = f.properties;
    const name = p?.name?.trim() || p?.city?.trim() || '';
    if (!name || !coords || coords.length < 2) continue;

    mapped.push({
      id: `ph-${p?.osm_id ?? `${coords[1]}-${coords[0]}`}`,
      name,
      region: (p?.state || p?.county || '').trim(),
      country: (p?.countrycode || p?.country || '').toUpperCase().trim(),
      latitude: coords[1],
      longitude: coords[0],
    });
  }

  mapped.sort((a, b) => {
    const aStarts = a.name.toLowerCase().startsWith(lowerQuery) ? 0 : 1;
    const bStarts = b.name.toLowerCase().startsWith(lowerQuery) ? 0 : 1;
    return aStarts - bStarts;
  });

  return mapped;
}

async function suggestFromOpenMeteo(query: string): Promise<PlaceSuggestion[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=en&format=json`;
  const res = await fetch(url, {signal: AbortSignal.timeout(5000)});
  if (!res.ok) return [];

  const data = (await res.json()) as {
    results?: Array<{
      id: number;
      name: string;
      admin1?: string;
      admin2?: string;
      country_code?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  };

  return (data.results ?? []).map((r) => ({
    id: `om-${r.id}`,
    name: r.name,
    region: (r.admin1 || r.admin2 || '').trim(),
    country: (r.country_code || r.country || '').toUpperCase().trim(),
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

async function suggestFromArcGis(query: string): Promise<PlaceSuggestion[]> {
  const url =
    `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates` +
    `?SingleLine=${encodeURIComponent(query)}&f=json&maxLocations=5&outFields=PlaceName,City,Region,Country,Match_addr`;

  const res = await fetch(url, {signal: AbortSignal.timeout(5000)});
  if (!res.ok) return [];

  const data = (await res.json()) as {
    candidates?: Array<{
      address?: string;
      score?: number;
      location?: {x: number; y: number};
      attributes?: {
        PlaceName?: string;
        City?: string;
        Region?: string;
        Country?: string;
      };
    }>;
  };

  const results: PlaceSuggestion[] = [];
  for (const c of data.candidates ?? []) {
    if (!c.location || (c.score ?? 0) < 70) continue;
    const name =
      c.attributes?.PlaceName?.trim() ||
      c.attributes?.City?.trim() ||
      c.address?.split(',')[0]?.trim() ||
      '';
    if (!name) continue;
    const region = [c.attributes?.City, c.attributes?.Region]
      .filter((v): v is string => Boolean(v && v.trim() && v.trim().toLowerCase() !== name.toLowerCase()))
      .join(', ');

    results.push({
      id: `ag-${c.location.y.toFixed(4)}-${c.location.x.toFixed(4)}`,
      name,
      region,
      country: (c.attributes?.Country || '').toUpperCase().trim(),
      latitude: c.location.y,
      longitude: c.location.x,
    });
  }
  return results;
}

async function fetchSuggestions(query: string): Promise<PlaceSuggestion[]> {
  if (query.length === 1) {
    const photon = await suggestFromPhoton(query).catch(() => []);
    return dedupeSuggestions(photon, 6);
  }

  const [openMeteo, arcGis, photon] = await Promise.all([
    suggestFromOpenMeteo(query).catch(() => []),
    suggestFromArcGis(query).catch(() => []),
    suggestFromPhoton(query).catch(() => []),
  ]);

  // Prioritize Open-Meteo exact matches, then ArcGIS fuzzy/village matches, then Photon
  return dedupeSuggestions([...openMeteo, ...arcGis, ...photon], 6);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/suggest', async (req: Request, res: Response) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    if (rawQuery.length < 1 || rawQuery.length > 100) {
      res.json({suggestions: []});
      return;
    }

    try {
      const suggestions = await fetchSuggestions(rawQuery);
      res.json({suggestions});
    } catch (err) {
      console.warn('Suggestion lookup error:', err);
      res.json({suggestions: []});
    }
  });

  app.get('/api/weather', async (req: Request, res: Response) => {
    const rawCity = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    const rawCountry = typeof req.query.country === 'string' ? req.query.country.trim() : '';
    const rawLat = typeof req.query.lat === 'string' ? Number(req.query.lat) : NaN;
    const rawLon = typeof req.query.lon === 'string' ? Number(req.query.lon) : NaN;

    const hasValidCoords =
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLon) &&
      rawLat >= -90 &&
      rawLat <= 90 &&
      rawLon >= -180 &&
      rawLon <= 180;

    if (hasValidCoords) {
      try {
        const result = await fetchOpenMeteoByCoords({
          name: rawCity || `${rawLat.toFixed(2)}, ${rawLon.toFixed(2)}`,
          country: rawCountry,
          latitude: rawLat,
          longitude: rawLon,
        });
        res.json(result);
        return;
      } catch (err) {
        console.error('Weather API error (coords):', err);
        res.status(502).json({
          error: 'Unable to reach the weather service right now. Please try again shortly.',
        });
        return;
      }
    }

    if (rawCity.length < 1 || rawCity.length > 100) {
      res.status(400).json({
        error: 'Please enter a valid city name.',
      });
      return;
    }

    const openWeatherKey = process.env.OPENWEATHER_API_KEY?.trim();

    try {
      let result: WeatherResponse | null = null;

      if (openWeatherKey) {
        try {
          result = await fetchFromOpenWeatherMap(rawCity, openWeatherKey);
        } catch (owmErr) {
          if (owmErr instanceof OpenWeatherFallbackError) {
            if (!openWeatherKeyWarned) {
              openWeatherKeyWarned = true;
              console.warn(
                `${owmErr.message} (key may be invalid, inactive, or rate-limited). Falling back to live Open-Meteo API.`,
              );
            }
          } else {
            console.warn('OpenWeatherMap lookup failed, falling back to Open-Meteo:', owmErr);
          }
          result = await fetchFromOpenMeteo(rawCity);
        }

        if (!result) {
          result = await fetchFromOpenMeteo(rawCity);
        }
      } else {
        result = await fetchFromOpenMeteo(rawCity);
      }

      if (!result) {
        res.status(404).json({
          error: `City "${rawCity}" was not found. Check the spelling and try again.`,
        });
        return;
      }

      res.json(result);
    } catch (err) {
      console.error('Weather API error:', err);
      res.status(502).json({
        error: 'Unable to reach the weather service right now. Please try again shortly.',
      });
    }
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atmosphere Weather Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
