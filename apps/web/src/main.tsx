import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './lib/gsap';
import './styles/global.css';
import App from './App';

/**
 * The app decides where each view starts, not the browser.
 *
 * With automatic restoration, returning to the landing page could drop the
 * visitor at the bottom of the intro — right on top of the scroll handoff — and
 * bounce them straight back into the store, making Back unusable.
 */
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root was not found in index.html');

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
