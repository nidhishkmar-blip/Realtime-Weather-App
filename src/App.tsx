/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {CssBaseline, ThemeProvider} from '@mui/material';
import {muiTheme} from './theme/muiTheme';
import WeatherApp from './components/WeatherApp';

export default function App() {
  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <WeatherApp />
    </ThemeProvider>
  );
}
