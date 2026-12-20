import * as Sentry from "@sentry/react";

let isSentryInitialized = false;

const DEFAULT_SENTRY_DSN = "https://abb765395af2b2fbe4a41297311edeee@o4512005187305472.ingest.de.sentry.io/4512005205262416";

/**
 * Initializes Sentry error tracking for the browser / React client.
 * Will gracefully skip initialization if no DSN is provided or configured.
 */
export function initSentry(): boolean {
  if (isSentryInitialized) {
    return true;
  }

  const dsn = ((typeof import.meta !== 'undefined' && import.meta.env?.VITE_SENTRY_DSN) || DEFAULT_SENTRY_DSN || '').trim();

  if (!dsn) {
    console.info('[Sentry] Client tracking initialized in local mock/silent mode (no VITE_SENTRY_DSN configured).');
    isSentryInitialized = false;
    return false;
  }

  try {
    Sentry.init({
      dsn: dsn.trim(),
      environment: (typeof import.meta !== 'undefined' && import.meta.env?.MODE) || 'production',
      integrations: [
        Sentry.browserTracingIntegration(),
      ],
      // Performance Monitoring
      tracesSampleRate: 0.2, // Capture 20% of transactions for performance analysis
      // Session Replay / Error sample
      sampleRate: 1.0,
      beforeSend(event, hint) {
        const error = hint?.originalException;
        const msg = String((error as any)?.message || event.message || '');
        if (msg.includes('INTERNAL ASSERTION FAILED') && (msg.includes('ca9') || msg.includes('b815') || msg.includes('ve":-1') || msg.includes('pendingResponses'))) {
          return null; // drop benign SDK internal stream teardown error
        }
        return event;
      },
    });

    isSentryInitialized = true;
    console.info('[Sentry] Client monitoring initialized successfully.');
    return true;
  } catch (error) {
    console.warn('[Sentry] Failed to initialize client Sentry:', error);
    isSentryInitialized = false;
    return false;
  }
}

/**
 * Captures an exception with optional extra context or tags.
 */
export function captureException(error: unknown, context?: Record<string, any>): string | undefined {
  if (isSentryInitialized) {
    return Sentry.captureException(error, {
      extra: context,
    });
  } else {
    // In dev / test / unconfigured environments, log to console safely
    console.error('[ErrorReporting Exception]', error, context);
    return undefined;
  }
}

/**
 * Captures a custom error or info message.
 */
export function captureMessage(message: string, level: Sentry.SeverityLevel = 'info', context?: Record<string, any>): string | undefined {
  if (isSentryInitialized) {
    return Sentry.captureMessage(message, {
      level,
      extra: context,
    });
  } else {
    console.warn(`[ErrorReporting Message - ${level}]`, message, context);
    return undefined;
  }
}

/**
 * Sets user identity for error tracking sessions.
 */
export function setUser(user: { id?: string; email?: string; role?: string } | null): void {
  if (isSentryInitialized) {
    Sentry.setUser(user);
  }
}

/**
 * Sets custom tags on Sentry scope.
 */
export function setTag(key: string, value: string): void {
  if (isSentryInitialized) {
    Sentry.setTag(key, value);
  }
}

export { Sentry };
