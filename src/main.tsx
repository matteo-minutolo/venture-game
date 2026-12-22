import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './ui/styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

// Ready-made worlds for the tests in the browser: `?fixture=name`, never in the published game.
if (import.meta.env.DEV) {
  const fixture = new URLSearchParams(location.search).get('fixture');
  if (fixture !== null) void import('../e2e/worlds').then(({ open }) => open(fixture));
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
