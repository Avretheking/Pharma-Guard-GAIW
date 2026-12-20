import * as Sentry from "@sentry/node";
import type { Express, Request, Response, NextFunction } from "express";

let isServerSentryInitialized = false;

const DEFAULT_SENTRY_DSN = "https://abb765395af2b2fbe4a41297311edeee@o4512005187305472.ingest.de.sentry.io/4512005205262416";

/**
 * Initializes Sentry for Node.js / Express backend.
 * Gracefully ignores if no DSN is configured.
 */
export function initServerSentry(app?: Express): boolean {
  if (isServerSentryInitialized) {
    return true;
  }

  const dsn = (process.env.SENTRY_DSN || process.env.VITE_SENTRY_DSN || DEFAULT_SENTRY_DSN || "").trim();

  if (!dsn) {
    console.info("[Sentry Node] Server monitoring in local mock/silent mode (no SENTRY_DSN configured).");
    isServerSentryInitialized = false;
    return false;
  }

  try {
    Sentry.init({
      dsn: dsn.trim(),
      environment: process.env.NODE_ENV || "development",
      tracesSampleRate: 0.2,
      sampleRate: 1.0,
      beforeSend(event) {
        // Redact any auth or sensitive tokens before transmission
        if (event.request?.headers) {
          delete event.request.headers["authorization"];
          delete event.request.headers["cookie"];
        }
        return event;
      },
    });

    if (app && typeof (Sentry as any).setupExpressErrorHandler === "function") {
      (Sentry as any).setupExpressErrorHandler(app);
    }

    isServerSentryInitialized = true;
    console.info("[Sentry Node] Express server monitoring initialized successfully.");
    return true;
  } catch (error) {
    console.warn("[Sentry Node] Failed to initialize server Sentry:", error);
    isServerSentryInitialized = false;
    return false;
  }
}

/**
 * Captures a server-side exception with context metadata.
 */
export function captureServerException(error: unknown, context?: Record<string, any>): string | undefined {
  if (isServerSentryInitialized) {
    return Sentry.captureException(error, {
      extra: context,
    });
  } else {
    console.error("[Server Sentry Local Exception]", error, context);
    return undefined;
  }
}

/**
 * Express error-handling middleware that logs uncaught errors to Sentry.
 */
export function serverSentryErrorHandler() {
  return (err: any, req: Request, res: Response, next: NextFunction) => {
    if (isServerSentryInitialized) {
      Sentry.captureException(err, {
        extra: {
          path: req.path,
          method: req.method,
          query: req.query,
        },
      });
    } else {
      console.error(`[API Uncaught Error - ${req.method} ${req.path}]`, err);
    }

    if (!res.headersSent) {
      res.status(err.status || 500).json({
        error: "Internal Server Error",
        message: err.message || "An unexpected error occurred processing your request.",
      });
    } else {
      next(err);
    }
  };
}

export { Sentry };
