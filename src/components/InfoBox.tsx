import {useState, useEffect} from 'react';
import {Box, Card, CardContent, CardMedia, Skeleton, Typography} from '@mui/material';
import WbSunnyIcon from '@mui/icons-material/WbSunny';
import AcUnitIcon from '@mui/icons-material/AcUnit';
import ThunderstormIcon from '@mui/icons-material/Thunderstorm';
import CloudIcon from '@mui/icons-material/Cloud';
import GrainIcon from '@mui/icons-material/Grain';
import {
  formatTemp,
  formatTempWithUnit,
  getWeatherTier,
  type DailyForecast,
  type TempUnit,
  type WeatherData,
  type WeatherTier,
} from '../types/weather';

interface InfoBoxProps {
  info: WeatherData | null;
  unit: TempUnit;
  isLoading: boolean;
}

const TIER_VISUALS: Record<
  WeatherTier,
  {
    image: string;
    label: string;
    alt: string;
    fallbackGradient: string;
  }
> = {
  frost: {
    image: '/src/assets/images/weather_frost_snow_1798805250990.jpg',
    label: 'Frost & Snow',
    alt: 'Snow-covered winter landscape under pale blue sky',
    fallbackGradient: 'linear-gradient(135deg, #dbeafe 0%, #94a3b8 100%)',
  },
  storm: {
    image: '/src/assets/images/weather_rain_storm_1798805248087.jpg',
    label: 'Rain & Storm',
    alt: 'Moody rain clouds gathering over distant city skyline and water',
    fallbackGradient: 'linear-gradient(135deg, #334155 0%, #0f172a 100%)',
  },
  warm: {
    image: '/src/assets/images/weather_hot_sunny_1798805249365.jpg',
    label: 'Clear & Warm',
    alt: 'Bright sunny coastal horizon with golden afternoon daylight',
    fallbackGradient: 'linear-gradient(135deg, #0284c7 0%, #f59e0b 100%)',
  },
  cool: {
    image: '/src/assets/images/weather_cool_mild_1798805250261.jpg',
    label: 'Cool & Mild',
    alt: 'Calm misty morning over pine hills and quiet lake',
    fallbackGradient: 'linear-gradient(135deg, #64748b 0%, #cbd5e1 100%)',
  },
};

function TierIcon({tier}: {tier: WeatherTier}) {
  const iconSx = {fontSize: 28, color: '#ffffff'};
  if (tier === 'frost') return <AcUnitIcon sx={iconSx} />;
  if (tier === 'storm') return <ThunderstormIcon sx={iconSx} />;
  if (tier === 'warm') return <WbSunnyIcon sx={iconSx} />;
  return <CloudIcon sx={iconSx} />;
}

function ForecastDayIcon({conditionMain}: {conditionMain: string}) {
  const main = conditionMain.toLowerCase();
  if (main.includes('thunderstorm')) {
    return <ThunderstormIcon sx={{fontSize: 22, color: '#334155'}} />;
  }
  if (main.includes('snow')) {
    return <AcUnitIcon sx={{fontSize: 22, color: '#0284c7'}} />;
  }
  if (main.includes('rain') || main.includes('drizzle')) {
    return <GrainIcon sx={{fontSize: 22, color: '#0369a1'}} />;
  }
  if (main.includes('clear')) {
    return <WbSunnyIcon sx={{fontSize: 22, color: '#d97706'}} />;
  }
  return <CloudIcon sx={{fontSize: 22, color: '#64748b'}} />;
}

function getTempTone(celsius: number): {color: string; descriptor: string} {
  if (celsius > 30) {
    return {color: '#dc2626', descriptor: 'High heat'};
  }
  if (celsius <= 0) {
    return {color: '#1d4ed8', descriptor: 'Freezing'};
  }
  if (celsius < 10) {
    return {color: '#1d4ed8', descriptor: 'Cold'};
  }
  return {color: '#0f172a', descriptor: 'Comfortable'};
}

function formatCoordinate(value: number, posLabel: string, negLabel: string): string {
  const abs = Math.abs(value).toFixed(2);
  return `${abs}° ${value >= 0 ? posLabel : negLabel}`;
}

function formatForecastDate(isoDate: string, index: number): {weekday: string; shortDate: string} {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) {
    return {weekday: `Day ${index + 1}`, shortDate: ''};
  }
  const dateObj = new Date(Date.UTC(year, month - 1, day));
  const weekday =
    index === 0
      ? 'Tomorrow'
      : dateObj.toLocaleDateString('en-US', {weekday: 'short', timeZone: 'UTC'});
  const shortDate = dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return {weekday, shortDate};
}

function WeeklyForecast({
  days,
  unit,
}: {
  days: DailyForecast[];
  unit: TempUnit;
}) {
  if (days.length === 0) return null;

  const weekMin = Math.min(...days.map((d) => d.tempMin));
  const weekMax = Math.max(...days.map((d) => d.tempMax));
  const span = Math.max(weekMax - weekMin, 1);

  return (
    <Box
      className="border-t border-slate-200 px-6 sm:px-8 py-6 bg-white"
      aria-label="7-day weather forecast"
    >
      <Box className="flex items-baseline justify-between gap-4 mb-5">
        <Typography
          component="h3"
          sx={{
            fontSize: '0.9375rem',
            fontWeight: 600,
            color: '#0f172a',
          }}
        >
          Next 7 days
        </Typography>
        <Typography
          variant="caption"
          sx={{
            color: 'text.secondary',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.75rem',
          }}
          className="tabular-nums"
        >
          Range {formatTemp(weekMin, unit)} – {formatTemp(weekMax, unit)}
        </Typography>
      </Box>

      <Box className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-y-5 gap-x-4">
        {days.map((day, idx) => {
          const {weekday, shortDate} = formatForecastDate(day.date, idx);
          const leftPct = ((day.tempMin - weekMin) / span) * 100;
          const widthPct = Math.max(((day.tempMax - day.tempMin) / span) * 100, 12);
          const barColor =
            day.tempMax > 30 ? '#dc2626' : day.tempMin <= 0 ? '#1d4ed8' : '#0369a1';
          const capitalized =
            day.weather.charAt(0).toUpperCase() + day.weather.slice(1);

          return (
            <Box
              key={day.date}
              className="flex flex-col justify-between min-w-0 lg:pr-4 lg:border-r lg:border-slate-100 lg:last:border-r-0 lg:last:pr-0"
            >
              <Box className="flex items-start justify-between gap-2 mb-3">
                <Box className="min-w-0">
                  <Typography
                    sx={{
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      color: '#0f172a',
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {weekday}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: '0.75rem',
                      color: '#64748b',
                      mt: 0.25,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {shortDate}
                  </Typography>
                </Box>
                <ForecastDayIcon conditionMain={day.conditionMain} />
              </Box>

              <Box className="mb-3 min-w-0">
                <Typography
                  sx={{
                    fontSize: '0.75rem',
                    color: '#475569',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                  title={capitalized}
                >
                  {capitalized}
                </Typography>
                <Typography
                  sx={{
                    fontSize: '0.75rem',
                    color: day.precipChance >= 30 ? '#0369a1' : '#94a3b8',
                    fontFamily: 'var(--font-mono)',
                    mt: 0.25,
                    minHeight: '18px',
                  }}
                  className="tabular-nums"
                >
                  {day.precipChance > 0 ? `${day.precipChance}% rain` : 'Dry'}
                </Typography>
              </Box>

              <Box>
                <Box className="relative h-1.5 w-full rounded-full bg-slate-100 overflow-hidden mb-2">
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: `${leftPct}%`,
                      width: `${Math.min(widthPct, 100 - leftPct)}%`,
                      borderRadius: '9999px',
                      backgroundColor: barColor,
                    }}
                  />
                </Box>
                <Box
                  className="flex items-baseline justify-between gap-2 tabular-nums"
                  sx={{fontFamily: 'var(--font-mono)', fontSize: '0.8125rem'}}
                >
                  <span className="text-slate-500">{formatTemp(day.tempMin, unit)}</span>
                  <span className="font-semibold text-slate-900">
                    {formatTemp(day.tempMax, unit)}
                  </span>
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

export default function InfoBox({info, unit, isLoading}: InfoBoxProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const tier = info ? getWeatherTier(info) : 'cool';
  const visual = TIER_VISUALS[tier];

  useEffect(() => {
    setImageFailed(false);
  }, [visual.image]);

  if (isLoading && !info) {
    return (
      <Card sx={{overflow: 'hidden', borderRadius: 2.5, backgroundColor: '#ffffff'}}>
        <Box className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <Box className="lg:col-span-6">
            <Skeleton variant="rectangular" height={380} animation="wave" />
          </Box>
          <Box className="lg:col-span-6 p-6 md:p-8 flex flex-col justify-between gap-6">
            <Box>
              <Skeleton variant="text" width="40%" height={24} />
              <Skeleton variant="text" width="60%" height={88} sx={{mt: 1}} />
              <Skeleton variant="text" width="55%" height={24} />
            </Box>
            <Box className="grid grid-cols-2 gap-x-6 gap-y-5 pt-6 border-t border-slate-200">
              {Array.from({length: 4}).map((_, idx) => (
                <Box key={idx}>
                  <Skeleton variant="text" width="45%" height={18} />
                  <Skeleton variant="text" width="65%" height={30} />
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
        <Box className="border-t border-slate-200 px-6 sm:px-8 py-6">
          <Skeleton variant="text" width={120} height={22} sx={{mb: 2}} />
          <Box className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
            {Array.from({length: 7}).map((_, idx) => (
              <Skeleton key={idx} variant="rectangular" height={96} sx={{borderRadius: 1}} />
            ))}
          </Box>
        </Box>
      </Card>
    );
  }

  if (!info) {
    return (
      <Card sx={{p: {xs: 4, md: 6}, textAlign: 'center', borderRadius: 2.5}}>
        <Typography variant="h6" sx={{color: 'text.primary', mb: 1}}>
          No city loaded yet
        </Typography>
        <Typography variant="body2" sx={{color: 'text.secondary'}}>
          Enter a city name above to retrieve live temperature, wind speed, humidity, and sky conditions.
        </Typography>
      </Card>
    );
  }

  const tempTone = getTempTone(info.temp);
  const capitalizedCondition =
    info.weather.charAt(0).toUpperCase() + info.weather.slice(1);

  return (
    <Card
      sx={{
        overflow: 'hidden',
        borderRadius: 2.5,
        backgroundColor: '#ffffff',
        opacity: isLoading ? 0.72 : 1,
        transition: 'opacity 180ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <Box className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <Box
          className="lg:col-span-6 relative min-h-[280px] sm:min-h-[340px] lg:min-h-[390px]"
          sx={{background: visual.fallbackGradient}}
        >
          {!imageFailed && (
            <CardMedia
              component="img"
              image={visual.image}
              alt={`${info.city} weather scene — ${visual.alt}`}
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              sx={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
          )}

          <Box
            aria-hidden="true"
            sx={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(15,23,42,0.12) 0%, rgba(15,23,42,0.28) 45%, rgba(15,23,42,0.82) 100%)',
            }}
          />

          <Box className="relative z-10 h-full flex flex-col justify-end p-6 md:p-8 text-white">
            <Box className="flex items-center gap-2.5 mb-2">
              <TierIcon tier={tier} />
              <Typography
                variant="body2"
                sx={{
                  color: 'rgba(255,255,255,0.92)',
                  fontWeight: 500,
                  letterSpacing: '0.01em',
                }}
              >
                {visual.label} · {capitalizedCondition}
              </Typography>
            </Box>

            <Typography
              component="h2"
              sx={{
                fontSize: {xs: '2rem', md: '2.5rem'},
                lineHeight: 1.1,
                fontWeight: 700,
                color: '#ffffff',
                letterSpacing: '-0.025em',
              }}
            >
              {info.city}
              {info.country ? (
                <Box
                  component="span"
                  sx={{
                    fontWeight: 400,
                    fontSize: {xs: '1.25rem', md: '1.5rem'},
                    color: 'rgba(255,255,255,0.8)',
                    ml: 1.25,
                  }}
                >
                  {info.country}
                </Box>
              ) : null}
            </Typography>

            <Typography
              variant="body2"
              sx={{
                mt: 1.25,
                color: 'rgba(255,255,255,0.78)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.8125rem',
              }}
              className="tabular-nums"
            >
              {formatCoordinate(info.latitude, 'N', 'S')} ·{' '}
              {formatCoordinate(info.longitude, 'E', 'W')}
            </Typography>
          </Box>
        </Box>

        <CardContent
          className="lg:col-span-6 flex flex-col justify-between"
          sx={{
            p: {xs: 3, sm: 4, md: 5},
            '&:last-child': {pb: {xs: 3, sm: 4, md: 5}},
          }}
        >
          <Box>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
                fontWeight: 500,
                mb: 1,
              }}
            >
              Current temperature · {tempTone.descriptor}
            </Typography>

            <Box className="flex items-baseline gap-3">
              <Typography
                component="div"
                sx={{
                  fontSize: {xs: '4rem', sm: '5rem'},
                  lineHeight: 1,
                  fontWeight: 700,
                  letterSpacing: '-0.04em',
                  color: tempTone.color,
                  fontFamily: 'var(--font-display)',
                }}
                className="tabular-nums"
              >
                {formatTemp(info.temp, unit)}
              </Typography>
              <Typography
                component="span"
                sx={{
                  fontSize: '1.75rem',
                  fontWeight: 500,
                  color: 'text.secondary',
                }}
              >
                {unit}
              </Typography>
            </Box>

            <Typography
              variant="body1"
              sx={{
                mt: 2,
                color: 'text.secondary',
                lineHeight: 1.55,
              }}
            >
              Feels like{' '}
              <Box
                component="span"
                sx={{
                  color: 'text.primary',
                  fontWeight: 600,
                  fontFamily: 'var(--font-mono)',
                }}
                className="tabular-nums"
              >
                {formatTempWithUnit(info.feelsLike, unit)}
              </Box>{' '}
              with {info.weather} conditions.
            </Typography>
          </Box>

          <Box
            className="grid grid-cols-2 gap-x-6 gap-y-5 mt-8 pt-7 border-t border-slate-200"
            role="list"
            aria-label="Current weather measurements"
          >
            <Box role="listitem">
              <Typography variant="caption" sx={{color: 'text.secondary', fontSize: '0.8125rem'}}>
                Low / High
              </Typography>
              <Typography
                sx={{
                  mt: 0.5,
                  fontSize: '1.25rem',
                  fontWeight: 600,
                  color: 'text.primary',
                  fontFamily: 'var(--font-mono)',
                }}
                className="tabular-nums"
              >
                {formatTemp(info.tempMin, unit)} / {formatTemp(info.tempMax, unit)}
              </Typography>
            </Box>

            <Box role="listitem">
              <Typography variant="caption" sx={{color: 'text.secondary', fontSize: '0.8125rem'}}>
                Humidity
              </Typography>
              <Typography
                sx={{
                  mt: 0.5,
                  fontSize: '1.25rem',
                  fontWeight: 600,
                  color: 'text.primary',
                  fontFamily: 'var(--font-mono)',
                }}
                className="tabular-nums"
              >
                {info.humidity}%
              </Typography>
            </Box>

            <Box role="listitem">
              <Typography variant="caption" sx={{color: 'text.secondary', fontSize: '0.8125rem'}}>
                Wind speed
              </Typography>
              <Typography
                sx={{
                  mt: 0.5,
                  fontSize: '1.25rem',
                  fontWeight: 600,
                  color: 'text.primary',
                  fontFamily: 'var(--font-mono)',
                }}
                className="tabular-nums"
              >
                {info.windSpeed.toFixed(1)} m/s
              </Typography>
            </Box>

            <Box role="listitem">
              <Typography variant="caption" sx={{color: 'text.secondary', fontSize: '0.8125rem'}}>
                Pressure
              </Typography>
              <Typography
                sx={{
                  mt: 0.5,
                  fontSize: '1.25rem',
                  fontWeight: 600,
                  color: 'text.primary',
                  fontFamily: 'var(--font-mono)',
                }}
                className="tabular-nums"
              >
                {info.pressure} hPa
              </Typography>
            </Box>
          </Box>
        </CardContent>
      </Box>

      <WeeklyForecast days={info.dailyForecast ?? []} unit={unit} />
    </Card>
  );
}
