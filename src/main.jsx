import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { RouterProvider } from './lib/router';
import { StoreProvider } from './lib/store';
import { ThemeProvider } from './lib/theme';
import './styles/index.css';

/** Open on whichever view the user set as their landing page. */
const openView = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem('life-dashboard:v3') ?? '{}');
    return saved?.profile?.openView ?? 'today';
  } catch {
    return 'today';
  }
})();

// Store outside Theme: the area→colour hook reads the stored colour slots.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <ThemeProvider>
        <RouterProvider initial={{ view: openView }}>
          <App />
        </RouterProvider>
      </ThemeProvider>
    </StoreProvider>
  </StrictMode>,
);
