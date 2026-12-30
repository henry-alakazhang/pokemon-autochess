import './phaser-global';
// Load these first so component styles can override them
import './ui/styles/tokens.css';
import './ui/styles/typography.css';
import './ui/styles/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
