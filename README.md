# Atmosphere — Weather Application

A live weather forecast application built with **React**, **TypeScript**, **Material UI (MUI)**, **Tailwind CSS**, and an **Express** backend proxy. Search any city or town worldwide with instant autocomplete recommendations, dynamic weather imagery, Celsius/Fahrenheit conversion, and a 7-day forecast.

---

## Features

- **Instant Search & Recommendations** — Live place suggestions appear from the very first character typed, with keyboard navigation (`ArrowUp` / `ArrowDown` / `Enter` / `Escape`) and fuzzy matching for smaller towns and alternate spellings.
- **Current Conditions** — Displays current temperature (with color emphasis for high heat `> 30°C` and cold/freezing `< 10°C`), feels-like temperature, daily low/high, humidity, wind speed, atmospheric pressure, and coordinates.
- **Dynamic Visual Tiers** — Automatically swaps background photography and Material UI weather icons across four condition tiers:
  - **Frost & Snow** (`≤ 0°C` or snowfall)
  - **Rain & Storm** (rain, drizzle, thunderstorm, or high humidity)
  - **Clear & Warm** (`≥ 20°C` and clear/sunny)
  - **Cool & Mild** (moderate overcast or crisp conditions)
- **Next 7 Days Forecast** — Shows daily date, weather icon, sky condition, precipitation chance, low/high temperatures, and a visual range bar scaled against the full week.
- **Unit Toggle & State Persistence** — Switch seamlessly between **°C** and **°F** across current conditions and the 7-day forecast. Includes featured city quick-links, a **Last updated** timestamp, recent search history (`localStorage`), and dismissible Material UI `Alert` feedback for invalid or missing cities.
- **Automatic Live Data Fallback** — Fetches live weather via **Open-Meteo** out of the box (no API key required) and automatically uses **OpenWeatherMap** when `OPENWEATHER_API_KEY` is configured and active.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Material UI (`@mui/material`, `@mui/icons-material`, `@emotion/react`, `@emotion/styled`), Tailwind CSS v4
- **Backend:** Express, `tsx`, dotenv
- **Data & Geocoding APIs:** Open-Meteo Forecast & Geocoding API, OpenWeatherMap REST API (optional), ArcGIS World Geocoding Service, Photon (Komoot)

---

## Project Structure

```text
├── server.ts                  # Express server with /api/weather & /api/suggest routes
├── index.html                 # HTML entry point & Google Fonts (Plus Jakarta Sans, IBM Plex Mono)
├── vite.config.ts             # Vite config with pre-bundled React/MUI deps
├── .env.example               # Environment variable template
└── src/
    ├── App.tsx                # MUI ThemeProvider & root mount
    ├── main.tsx               # React entry point
    ├── index.css              # Tailwind CSS v4 base styles & font variables
    ├── components/
    │   ├── WeatherApp.tsx     # Root state container (lifted state, unit toggle, history)
    │   ├── SearchBox.tsx      # Controlled search input with live autocomplete dropdown
    │   └── InfoBox.tsx        # Presentational MUI Card + dynamic visuals + 7-day forecast
    ├── services/
    │   └── weatherApi.ts      # Async fetch client for /api/weather & /api/suggest
    ├── theme/
    │   └── muiTheme.ts        # Custom Material UI theme
    ├── types/
    │   └── weather.ts         # TypeScript types & temperature/tier helpers
    └── assets/images/         # Generated weather condition photography
```

---

## Getting Started

### Prerequisites

- **Node.js** v18 or higher
- **npm**

### Installation

```bash
git clone https://github.com/nidhishkmar-blip/Realtime-Weather-App.git
cd Realtime-Weather-App
npm install
```

### Environment Variables (Optional)

Copy `.env.example` to `.env` if you want to configure an OpenWeatherMap API key:

```env
OPENWEATHER_API_KEY=""
```

> You can leave `OPENWEATHER_API_KEY` blank—the app works immediately using the live Open-Meteo API. Newly created OpenWeatherMap keys may take up to 1–2 hours to activate; during that time the server falls back gracefully to Open-Meteo.

### Development

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Express + Vite development server on port 3000 |
| `npm run build` | Build production frontend assets to `dist/` |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run preview` | Preview the built frontend locally |

---

## API Endpoints

| Endpoint | Method | Query Parameters | Description |
| :--- | :--- | :--- | :--- |
| `/api/weather` | `GET` | `city` (required unless `lat`/`lon` provided), or `lat`, `lon`, `country` | Returns current weather conditions and the next 7 days of daily forecasts. |
| `/api/suggest` | `GET` | `q` (1+ characters) | Returns deduplicated place recommendations with coordinates for instant search. |

---

## Credits

- Weather data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Optional weather data support via [OpenWeatherMap](https://openweathermap.org/)
- Built as a structured React + Material UI Weather Application project.

---

## License

Apache-2.0
