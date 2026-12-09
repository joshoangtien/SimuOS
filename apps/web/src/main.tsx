import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './platform/App';
import './platform/platform.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
