import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import './index.css';

// Register service worker for offline support and seamless updates
registerSW({
  immediate: true,
  onRegisterError(err) {
    console.warn('Service worker registration skipped:', err);
  },
});

createRoot(document.getElementById('root')).render(<App />);
