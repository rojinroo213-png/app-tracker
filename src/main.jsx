import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { RouterProvider } from './lib/router';
import { StoreProvider } from './lib/store';
import { ThemeProvider } from './lib/theme';
import './styles/index.css';

// Store outside Theme: the area→colour hook reads the stored colour slots.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <ThemeProvider>
        <RouterProvider>
          <App />
        </RouterProvider>
      </ThemeProvider>
    </StoreProvider>
  </StrictMode>,
);
