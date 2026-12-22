import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/boogaloo/400.css';
import '@fontsource/truculenta/500.css';
import '@fontsource/truculenta/700.css';
import '@fontsource/spline-sans-mono/600.css';
import './ui/theme/tokens.css';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';

const Root: React.FC = () => {
  const [offlineReady, setOfflineReady] = useState(false);

  useEffect(() => {
    // Non-destructive update: never interrupts an active session or clears IndexedDB
    registerSW({
      immediate: true,
      onOfflineReady() {
        setOfflineReady(true);
      },
      onNeedRefresh() {
        // Apply smoothly on next navigation/reopen without interrupting current session
      },
    });
  }, []);

  return <App offlineReady={offlineReady} />;
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
