import React, { useState } from 'react';
import { Flame, CheckCircle2 } from 'lucide-react';
import { captureException } from '../lib/sentry';

/**
 * Test button component to verify Sentry real-time client-side error tracking.
 * When clicked, it captures a test exception in Sentry without crashing the application.
 */
export default function ErrorButton({ className }: { className?: string }) {
  const [logged, setLogged] = useState(false);

  const handleTriggerError = () => {
    try {
      // Create and safely capture the test clinical error in Sentry
      const testError = new Error('This is your first error!');
      captureException(testError, {
        source: 'sentry-test-button',
        testTriggeredAt: new Date().toISOString(),
        environment: typeof import.meta !== 'undefined' ? import.meta.env?.MODE : 'production',
      });
      console.info('[Sentry Diagnostics] Test error captured successfully:', testError.message);
      setLogged(true);
      setTimeout(() => setLogged(false), 3000);
    } catch (e) {
      console.error('[Sentry Diagnostics] Failed to capture test error:', e);
    }
  };

  return (
    <button
      id="sentry-error-test-button"
      type="button"
      onClick={handleTriggerError}
      className={
        className ||
        `px-3 py-2 ${
          logged
            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30'
            : 'bg-white hover:bg-rose-50 text-rose-600 dark:bg-slate-900 dark:hover:bg-rose-500/10 dark:text-rose-400 border-slate-200 dark:border-slate-700'
        } font-medium text-xs rounded-lg transition-colors flex items-center gap-1.5 border cursor-pointer`
      }
      title="Test Sentry Error Tracking (Dispatches test telemetry to Sentry safely)"
    >
      {logged ? (
        <>
          <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Error Logged to Sentry</span>
        </>
      ) : (
        <>
          <Flame size={14} className="text-rose-500 dark:text-rose-400 shrink-0" />
          <span>Test Sentry Telemetry</span>
        </>
      )}
    </button>
  );
}

export { ErrorButton };
