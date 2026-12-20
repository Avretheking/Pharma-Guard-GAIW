import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initSentry } from './lib/sentry';
import { testConnection } from './lib/firebase-test';

// Intercept known internal Firestore 12.11.0 watch-stream assertion race conditions
if (typeof window !== 'undefined') {
  const isFirestoreAssertion = (msg: unknown) => {
    const s = String(msg || '');
    return s.includes('INTERNAL ASSERTION FAILED') && (s.includes('ca9') || s.includes('b815') || s.includes('ve":-1') || s.includes('pendingResponses'));
  };

  window.addEventListener('error', (event) => {
    if (isFirestoreAssertion(event?.message) || isFirestoreAssertion(event?.error?.message) || isFirestoreAssertion(event?.error?.stack)) {
      event.preventDefault?.();
      event.stopImmediatePropagation?.();
      console.warn('[Firestore Watch Shield] Gracefully intercepted SDK stream assertion ca9/ve:-1:', event?.error?.message || event?.message);
      return true;
    }
  }, true);

  window.addEventListener('unhandledrejection', (event) => {
    if (isFirestoreAssertion(event?.reason?.message) || isFirestoreAssertion(event?.reason?.stack)) {
      event.preventDefault?.();
      event.stopImmediatePropagation?.();
      console.warn('[Firestore Watch Shield] Gracefully intercepted unhandled SDK stream rejection:', event?.reason?.message);
    }
  }, true);
}

// Initialize Sentry error tracking
initSentry();

// Register Service Worker for Local & Expiry Push Notifications
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js')
      .then((reg) => {
        console.log('PharmaSarr Service Worker Registered with scope:', reg.scope);
      })
      .catch((err) => {
        console.error('PharmaSarr Service Worker registration failed:', err);
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
