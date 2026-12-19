import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider } from './lib/state';
import '@fontsource-variable/inter';
import './styles.css';

try {
  document.documentElement.dataset.theme = localStorage.getItem('sl-theme') ?? 'light';
  document.documentElement.dataset.size = localStorage.getItem('sl-size') ?? '0';
} catch { /* light, normal size */ }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <StoreProvider>
          <App />
        </StoreProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
