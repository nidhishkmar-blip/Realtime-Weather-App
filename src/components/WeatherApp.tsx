import {useCallback, useEffect, useState} from 'react';
import {Alert, Box, Button, Typography} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchBox from './SearchBox';
import InfoBox from './InfoBox';
import {getWeatherInfo, WeatherApiError} from '../services/weatherApi';
import type {PlaceSuggestion, TempUnit, WeatherData} from '../types/weather';

const QUICK_CITIES = ['London', 'New York', 'Tokyo', 'Mumbai', 'Reykjavik'];
const DEFAULT_CITY = 'London';
const RECENT_STORAGE_KEY = 'atmosphere_recent_cities';
const MAX_RECENT = 5;

function loadRecentCities(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function saveRecentCities(cities: string[]) {
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(cities));
  } catch {
    // Ignore storage quota errors silently
  }
}

function formatUpdatedTime(date: Date | null): string {
  if (!date) return 'Waiting for update';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function WeatherApp() {
  const [weatherInfo, setWeatherInfo] = useState<WeatherData | null>(null);
  const [unit, setUnit] = useState<TempUnit>('C');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recentCities, setRecentCities] = useState<string[]>(loadRecentCities);

  const updateInfo = useCallback((nextData: WeatherData) => {
    setWeatherInfo(nextData);
    setLastUpdated(new Date(nextData.updatedAt));
    setErrorMessage(null);

    setRecentCities((prev) => {
      const normalized = nextData.city.trim();
      const updated = [
        normalized,
        ...prev.filter((item) => item.toLowerCase() !== normalized.toLowerCase()),
      ].slice(0, MAX_RECENT);
      saveRecentCities(updated);
      return updated;
    });
  }, []);

  const handleSearchCity = useCallback(
    async (city: string) => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const result = await getWeatherInfo(city);
        updateInfo(result);
      } catch (err) {
        const message =
          err instanceof WeatherApiError
            ? err.message
            : 'Unable to retrieve weather data right now.';
        setErrorMessage(message);
      } finally {
        setIsLoading(false);
      }
    },
    [updateInfo],
  );

  const handleSelectPlace = useCallback(
    async (place: PlaceSuggestion) => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const result = await getWeatherInfo(place.name, {
          lat: place.latitude,
          lon: place.longitude,
          country: place.country,
        });
        updateInfo(result);
      } catch (err) {
        const message =
          err instanceof WeatherApiError
            ? err.message
            : 'Unable to retrieve weather data right now.';
        setErrorMessage(message);
      } finally {
        setIsLoading(false);
      }
    },
    [updateInfo],
  );

  useEffect(() => {
    void handleSearchCity(DEFAULT_CITY);
  }, [handleSearchCity]);

  const handleRefresh = () => {
    const target = weatherInfo?.city ?? DEFAULT_CITY;
    void handleSearchCity(target);
  };

  return (
    <Box className="min-h-screen flex flex-col bg-[#f4f6f9] text-[#0f172a]">
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 rounded"
            style={{fontFamily: 'var(--font-display)'}}
          >
            Atmosphere
          </a>

          <nav
            aria-label="Featured cities"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {QUICK_CITIES.map((city) => {
              const isActive = weatherInfo?.city.toLowerCase() === city.toLowerCase();
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => void handleSearchCity(city)}
                  disabled={isLoading}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 rounded ${
                    isActive
                      ? 'text-sky-800 underline underline-offset-8 decoration-2'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {city}
                </button>
              );
            })}
          </nav>

          <Button
            variant="outlined"
            size="small"
            startIcon={<RefreshIcon sx={{fontSize: 16}} />}
            onClick={handleRefresh}
            disabled={isLoading}
            sx={{
              borderColor: '#cbd5e1',
              color: '#0f172a',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              px: 2,
              py: 0.75,
              '&:hover': {
                borderColor: '#94a3b8',
                backgroundColor: '#f8fafc',
              },
            }}
          >
            Refresh
          </Button>
        </div>
      </header>

      <main id="top" className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-8 md:py-12">
        <Box className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <Box>
            <Typography
              component="h1"
              sx={{
                fontSize: {xs: '1.875rem', md: '2.375rem'},
                lineHeight: 1.15,
                fontWeight: 700,
                color: '#0f172a',
                textWrap: 'balance',
              }}
            >
              Local weather forecast
            </Typography>
            <Typography
              variant="body2"
              sx={{
                mt: 0.75,
                color: 'text.secondary',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.8125rem',
              }}
              className="tabular-nums"
            >
              Last updated {formatUpdatedTime(lastUpdated)}
              {weatherInfo ? ` · ${weatherInfo.city}${weatherInfo.country ? `, ${weatherInfo.country}` : ''}` : ''}
            </Typography>
          </Box>

          <Box
            role="group"
            aria-label="Temperature unit"
            className="inline-flex items-center p-1 bg-slate-200/80 rounded-lg self-start md:self-auto shrink-0"
          >
            {(['C', 'F'] as const).map((option) => {
              const selected = unit === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setUnit(option)}
                  aria-pressed={selected}
                  className={`px-3.5 py-1.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 ${
                    selected
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  °{option}
                </button>
              );
            })}
          </Box>
        </Box>

        <Box className="mb-5">
          <SearchBox
            onSearchCity={handleSearchCity}
            onSelectPlace={handleSelectPlace}
            isLoading={isLoading}
          />
        </Box>

        {errorMessage && (
          <Alert
            severity="error"
            onClose={() => setErrorMessage(null)}
            sx={{mb: 3, border: '1px solid #fecaca'}}
          >
            {errorMessage}
          </Alert>
        )}

        <InfoBox info={weatherInfo} unit={unit} isLoading={isLoading} />

        <Box className="mt-8 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Box className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="text-slate-500 font-medium">
              {recentCities.length > 0 ? 'Recent searches' : 'Explore cities'}
            </span>
            {(recentCities.length > 0 ? recentCities : QUICK_CITIES).map((city, idx) => (
              <span key={city} className="inline-flex items-center gap-4">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-slate-300">
                    /
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void handleSearchCity(city)}
                  disabled={isLoading}
                  className="text-slate-700 hover:text-sky-800 underline-offset-4 hover:underline transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 rounded"
                >
                  {city}
                </button>
              </span>
            ))}
          </Box>

          <Typography
            variant="caption"
            sx={{color: 'text.secondary', whiteSpace: 'nowrap'}}
          >
            Weather data by{' '}
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-600 hover:text-sky-800 underline underline-offset-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 rounded"
            >
              Open-Meteo
            </a>
          </Typography>
        </Box>
      </main>
    </Box>
  );
}
