import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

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

async function fetchFromOpenWeatherMap(city: string, apiKey: string): Promise<WeatherResponse | null> {
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=metric&appid=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {signal: AbortSignal.timeout(8000)});

  if (res.status === 404) {
    return null;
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
    latitude: data.coord?.lat ?? 0,
    longitude: data.coord?.lon ?? 0,
    updatedAt: new Date().toISOString(),
    provider: 'openweathermap',
  };
}

async function fetchFromOpenMeteo(city: string): Promise<WeatherResponse | null> {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const geoRes = await fetch(geoUrl, {signal: AbortSignal.timeout(8000)});

  if (!geoRes.ok) {
    throw new Error(`Geocoding service failed with status ${geoRes.status}`);
  }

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
  if (!match) {
    return null;
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${match.latitude}&longitude=${match.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,surface_pressure` +
    `&daily=temperature_2m_max,temperature_2m_min&wind_speed_unit=ms&timezone=auto&forecast_days=1`;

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
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
    };
  };

  const condition = mapWmoCode(wxJson.current.weather_code);
  const currentTemp = wxJson.current.temperature_2m;

  return {
    city: match.name,
    country: match.country_code ?? match.country ?? '',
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
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/weather', async (req: Request, res: Response) => {
    const rawCity = typeof req.query.city === 'string' ? req.query.city.trim() : '';

    if (rawCity.length < 2 || rawCity.length > 100) {
      res.status(400).json({
        error: 'Please enter a valid city name (at least 2 characters).',
      });
      return;
    }

    const openWeatherKey = process.env.OPENWEATHER_API_KEY?.trim();

    try {
      const result = openWeatherKey
        ? await fetchFromOpenWeatherMap(rawCity, openWeatherKey)
        : await fetchFromOpenMeteo(rawCity);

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
