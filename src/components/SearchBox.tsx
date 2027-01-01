import {useState, type FormEvent, type ChangeEvent} from 'react';
import {Box, Button, CircularProgress, InputAdornment, TextField} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';

interface SearchBoxProps {
  onSearchCity: (city: string) => Promise<void>;
  isLoading: boolean;
}

export default function SearchBox({onSearchCity, isLoading}: SearchBoxProps) {
  const [city, setCity] = useState('');
  const [helperMessage, setHelperMessage] = useState<string>('');
  const [hasError, setHasError] = useState(false);

  const validateInput = (value: string, isSubmitAttempt: boolean) => {
    const trimmed = value.trim();

    if (value.length === 0) {
      if (isSubmitAttempt) {
        setHasError(true);
        setHelperMessage('Please enter a city name to search.');
        return false;
      }
      setHasError(false);
      setHelperMessage('');
      return false;
    }

    if (trimmed.length === 0) {
      setHasError(true);
      setHelperMessage('City name cannot contain only spaces.');
      return false;
    }

    if (trimmed.length < 2) {
      setHasError(true);
      setHelperMessage('Enter at least 2 characters.');
      return false;
    }

    setHasError(false);
    setHelperMessage('');
    return true;
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    setCity(nextValue);
    validateInput(nextValue, false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validateInput(city, true)) {
      return;
    }

    const query = city.trim();
    await onSearchCity(query);
    setCity('');
    setHasError(false);
    setHelperMessage('');
  };

  return (
    <Box
      component="form"
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col sm:flex-row items-stretch sm:items-start gap-3 w-full"
    >
      <TextField
        id="city-search-input"
        label="City name"
        placeholder="Search city (e.g., Tokyo, Reykjavik, Mumbai)"
        variant="outlined"
        size="medium"
        fullWidth
        value={city}
        onChange={handleChange}
        error={hasError}
        helperText={helperMessage || ' '}
        disabled={isLoading}
        autoComplete="off"
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{color: hasError ? 'error.main' : 'text.secondary', fontSize: 20}} />
              </InputAdornment>
            ),
          },
          formHelperText: {
            sx: {marginLeft: 0.5, minHeight: '20px'},
          },
        }}
      />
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
