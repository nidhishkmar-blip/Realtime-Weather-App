import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import CloseIcon from '@mui/icons-material/Close';
import {getPlaceSuggestions} from '../services/weatherApi';
import type {PlaceSuggestion} from '../types/weather';

interface SearchBoxProps {
  onSearchCity: (city: string) => Promise<void>;
  onSelectPlace: (place: PlaceSuggestion) => Promise<void>;
  isLoading: boolean;
}

export default function SearchBox({
  onSearchCity,
  onSelectPlace,
  isLoading,
}: SearchBoxProps) {
  const [city, setCity] = useState('');
  const [helperMessage, setHelperMessage] = useState<string>('');
  const [hasError, setHasError] = useState(false);

  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [hasFetchedForQuery, setHasFetchedForQuery] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const trimmed = city.trim();

    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    if (trimmed.length < 1) {
      setSuggestions([]);
      setIsSuggesting(false);
      setHasFetchedForQuery(false);
      setIsDropdownOpen(false);
      setActiveIndex(-1);
      return;
    }

    setIsSuggesting(true);
    setIsDropdownOpen(true);
    setActiveIndex(-1);

    debounceRef.current = window.setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;

      const results = await getPlaceSuggestions(trimmed, controller.signal);
      if (controller.signal.aborted) return;

      setSuggestions(results);
      setIsSuggesting(false);
      setHasFetchedForQuery(true);
      setActiveIndex(results.length > 0 ? 0 : -1);
    }, 150);

    return () => {
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [city]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    setCity(nextValue);

    if (nextValue.length > 0 && nextValue.trim().length === 0) {
      setHasError(true);
      setHelperMessage('City name cannot contain only spaces.');
    } else {
      setHasError(false);
      setHelperMessage('');
    }
  };

  const handleClear = () => {
    setCity('');
    setHasError(false);
    setHelperMessage('');
    setSuggestions([]);
    setIsDropdownOpen(false);
    setHasFetchedForQuery(false);
    setActiveIndex(-1);
  };

  const handleSelectSuggestion = async (place: PlaceSuggestion) => {
    skipNextFetchRef.current = true;
    setCity('');
    setSuggestions([]);
    setIsDropdownOpen(false);
    setHasFetchedForQuery(false);
    setActiveIndex(-1);
    setHasError(false);
    setHelperMessage('');
    await onSelectPlace(place);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isDropdownOpen && activeIndex >= 0 && suggestions[activeIndex]) {
      await handleSelectSuggestion(suggestions[activeIndex]);
      return;
    }

    const trimmed = city.trim();
    if (city.length === 0) {
      setHasError(true);
      setHelperMessage('Please enter a city name to search.');
      return;
    }

    if (trimmed.length === 0) {
      setHasError(true);
      setHelperMessage('City name cannot contain only spaces.');
      return;
    }

    skipNextFetchRef.current = true;
    setIsDropdownOpen(false);
    setSuggestions([]);
    setHasFetchedForQuery(false);
    setActiveIndex(-1);
    await onSearchCity(trimmed);
    setCity('');
    setHasError(false);
    setHelperMessage('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isDropdownOpen || suggestions.length === 0) {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsDropdownOpen(false);
      setActiveIndex(-1);
    }
  };

  const showDropdown =
    isDropdownOpen &&
    city.trim().length >= 1 &&
    (isSuggesting || suggestions.length > 0 || hasFetchedForQuery);

  return (
    <Box
      component="form"
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col sm:flex-row items-stretch sm:items-start gap-3 w-full"
    >
      <Box ref={containerRef} className="relative flex-1 min-w-0">
        <TextField
          id="city-search-input"
          label="City name"
          placeholder="Search city (e.g., Tokyo, Reykjavik, Mumbai)"
          variant="outlined"
          size="medium"
          fullWidth
          value={city}
          onChange={handleChange}
          onFocus={() => {
            if (city.trim().length >= 1 && (suggestions.length > 0 || isSuggesting)) {
              setIsDropdownOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          error={hasError}
          helperText={helperMessage || ' '}
          disabled={isLoading}
          autoComplete="off"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls="city-suggestions-listbox"
          aria-autocomplete="list"
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon
                    sx={{color: hasError ? 'error.main' : 'text.secondary', fontSize: 20}}
                  />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  {isSuggesting ? (
                    <CircularProgress size={16} sx={{color: 'text.secondary', mr: 0.5}} />
                  ) : city.length > 0 ? (
                    <IconButton
                      aria-label="Clear search"
                      size="small"
                      onClick={handleClear}
                      edge="end"
                    >
                      <CloseIcon sx={{fontSize: 18}} />
                    </IconButton>
                  ) : null}
                </InputAdornment>
              ),
            },
            formHelperText: {
              sx: {marginLeft: 0.5, minHeight: '20px'},
            },
          }}
        />

        {showDropdown && (
          <Paper
            id="city-suggestions-listbox"
            role="listbox"
            aria-label="Place recommendations"
            elevation={0}
            sx={{
              position: 'absolute',
              top: '58px',
              left: 0,
              right: 0,
              zIndex: 40,
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              boxShadow: '0 12px 32px -8px rgba(15, 23, 42, 0.14)',
              overflow: 'hidden',
              maxHeight: '320px',
              overflowY: 'auto',
            }}
          >
            {isSuggesting && suggestions.length === 0 ? (
              <Box className="px-4 py-3.5 flex items-center gap-2.5 text-sm text-slate-500">
                <CircularProgress size={14} color="inherit" />
                <span>Finding matching places…</span>
              </Box>
            ) : suggestions.length === 0 ? (
              <Box className="px-4 py-3.5 text-sm text-slate-500">
                No matching places found for &ldquo;{city.trim()}&rdquo;.
              </Box>
            ) : (
              suggestions.map((place, index) => {
                const isActive = index === activeIndex;
                const secondary = [place.region, place.country].filter(Boolean).join(', ');

                return (
                  <button
                    key={place.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => {
                      event.preventDefault();
                    }}
                    onClick={() => void handleSelectSuggestion(place)}
                    className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors cursor-pointer border-b border-slate-100 last:border-b-0 focus-visible:outline-none ${
                      isActive ? 'bg-sky-50' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <LocationOnOutlinedIcon
                      sx={{
                        fontSize: 18,
                        color: isActive ? '#0369a1' : '#64748b',
                        flexShrink: 0,
                      }}
                    />
                    <Box className="min-w-0 flex-1 flex items-baseline justify-between gap-3">
                      <Typography
                        component="span"
                        sx={{
                          fontSize: '0.9375rem',
                          fontWeight: 600,
                          color: isActive ? '#075985' : '#0f172a',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {place.name}
                      </Typography>
                      {secondary && (
                        <Typography
                          component="span"
                          sx={{
                            fontSize: '0.8125rem',
                            color: '#64748b',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            flexShrink: 1,
                          }}
                        >
                          {secondary}
                        </Typography>
                      )}
                    </Box>
                  </button>
                );
              })
            )}
          </Paper>
        )}
      </Box>

      <Button
        type="submit"
        variant="contained"
        color="primary"
        disabled={isLoading}
        sx={{
          height: '56px',
          px: 3.5,
          whiteSpace: 'nowrap',
          flexShrink: 0,
          fontSize: '0.9375rem',
        }}
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <CircularProgress size={16} color="inherit" />
            Searching
          </span>
        ) : (
          'Search Weather'
        )}
      </Button>
    </Box>
  );
}
