import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import './index.css';

// Register service worker for offline support and seamless updates
if (import.meta.env.PROD)
  registerSW({
    onNeedRefresh() {
      window.alert('Update available. Save your work and close all app tabs to apply it.');
    },
    immediate: true,
    onRegisterError(err) {
      console.warn('Service worker registration skipped:', err);
    },
  });

createRoot(document.getElementById('root')).render(<App />);
