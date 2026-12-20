import { describe, it, expect, vi, beforeEach } from "vitest";
import { initSentry, captureException, captureMessage, setUser, setTag } from "./sentry";
import { initServerSentry, captureServerException, serverSentryErrorHandler } from "./serverSentry";

describe("Sentry Error Tracking Integration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("Client Sentry (Browser / React)", () => {
    it("handles initialization gracefully when DSN is not set", () => {
      const consoleSpy = vi.spyOn(console, "info").mockImplementation(() => {});
      const initialized = initSentry();
      expect(typeof initialized).toBe("boolean");
      consoleSpy.mockRestore();
    });

    it("captures client exceptions safely without crashing", () => {
      const err = new Error("Test client clinical exception");
      expect(() => {
        captureException(err, { component: "MedicationTracker" });
      }).not.toThrow();
    });

    it("captures client messages safely without crashing", () => {
      expect(() => {
        captureMessage("Telemetry anomaly detected", "warning", { patientId: "P-109" });
      }).not.toThrow();
    });

    it("sets user and tag context without errors", () => {
      expect(() => {
        setUser({ id: "DOC-99", email: "doctor@pharmasaar.com", role: "physician" });
        setTag("clinic_id", "DELHI_CENTRAL");
      }).not.toThrow();
    });
  });

  describe("Server Sentry (Node / Express)", () => {
    it("handles server initialization gracefully when DSN is not set", () => {
      const consoleSpy = vi.spyOn(console, "info").mockImplementation(() => {});
      const initialized = initServerSentry();
      expect(typeof initialized).toBe("boolean");
      consoleSpy.mockRestore();
    });

    it("captures server exceptions safely without crashing", () => {
      const err = new Error("Test server database timeout");
      expect(() => {
        captureServerException(err, { endpoint: "/api/safety/evaluate" });
      }).not.toThrow();
    });

    it("provides an Express error handler middleware that catches and responds cleanly", () => {
      const errorHandler = serverSentryErrorHandler();
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const mockReq = {
        path: "/api/safety/evaluate",
        method: "POST",
        query: {},
      } as any;

      let statusCode = 0;
      let jsonPayload: any = null;

      const mockRes = {
        headersSent: false,
        status: (code: number) => {
          statusCode = code;
          return mockRes;
        },
        json: (payload: any) => {
          jsonPayload = payload;
          return mockRes;
        },
      } as any;

      const mockNext = vi.fn();
      const testError = new Error("Database query failed");

      errorHandler(testError, mockReq, mockRes, mockNext);

      expect(statusCode).toBe(500);
      expect(jsonPayload.error).toBe("Internal Server Error");
      expect(jsonPayload.message).toBe("Database query failed");

      consoleSpy.mockRestore();
    });
  });
});

