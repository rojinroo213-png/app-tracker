import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { OverlayProvider } from './lib/overlay';
import { RouterProvider } from './lib/router';
import { StoreProvider } from './lib/store';
import './styles/index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <RouterProvider>
        <OverlayProvider>
          <App />
        </OverlayProvider>
      </RouterProvider>
    </StoreProvider>
  </StrictMode>,
);
