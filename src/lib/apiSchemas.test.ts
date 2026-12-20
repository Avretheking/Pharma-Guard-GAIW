import { describe, it, expect } from "vitest";
import {
  PatientProfileSchema,
  PharmacyQuerySchema,
  EmergencyDispatchSchema,
  EmergencyBedsQuerySchema,
  SafetyEvaluateSchema,
  ScannerAnalyzeSchema,
  TriageAnalyzeSchema,
  PharmacistSubstitutionSchema,
  SoapNotesGenerateSchema,
  SoapSummarySchema
} from "./apiSchemas";

describe("Zod API Schemas Validation", () => {
  describe("PatientProfileSchema", () => {
    it("validates valid patient profiles with strings and numbers", () => {
      const validProfile = {
        age: 45,
        weightKg: "70",
        gender: "Male",
        medicalConditions: ["Hypertension", "Asthma"],
        knownAllergies: ["Penicillin"],
        currentMedications: ["Amlodipine 5mg"],
        bloodGroup: "O+",
        insuranceProvider: "CarePlus",
        insurancePolicyNo: "CP-12345"
      };
      const result = PatientProfileSchema.safeParse(validProfile);
      expect(result.success).toBe(true);
      if (result.success && result.data) {
        expect(result.data.weightKg).toBe(70);
      }
    });

    it("allows empty or undefined profiles", () => {
      expect(PatientProfileSchema.safeParse(undefined).success).toBe(true);
      expect(PatientProfileSchema.safeParse({}).success).toBe(true);
    });

    it("fails on non-numeric age strings", () => {
      const invalid = { age: "not-a-number" };
      const result = PatientProfileSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe("PharmacyQuerySchema", () => {
    it("accepts valid query strings and coerced coordinates", () => {
      const valid = { query: "Paracetamol", lat: "28.6139", lng: "77.2090" };
      const result = PharmacyQuerySchema.safeParse(valid);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.lat).toBe(28.6139);
        expect(result.data.lng).toBe(77.209);
      }
    });

    it("accepts empty query parameters", () => {
      expect(PharmacyQuerySchema.safeParse({}).success).toBe(true);
    });
  });

  describe("EmergencyDispatchSchema", () => {
    it("validates coordinates as numbers or numeric strings", () => {
      const valid = {
        lat: 19.0760,
        lng: "72.8777",
        profile: { callerName: "Doctor Sarah", emergencyType: "Cardiac" }
      };
      const result = EmergencyDispatchSchema.safeParse(valid);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.lat).toBe(19.0760);
        expect(result.data.lng).toBe(72.8777);
      }
    });

    it("rejects invalid or missing coordinates", () => {
      const invalid = { lat: "invalid-lat", lng: 72.8777 };
      expect(EmergencyDispatchSchema.safeParse(invalid).success).toBe(false);
      expect(EmergencyDispatchSchema.safeParse({}).success).toBe(false);
    });
  });

  describe("SafetyEvaluateSchema", () => {
    it("validates a proper clinical evaluation request", () => {
      const valid = {
        query: "Check interaction between Metformin 500mg and Lisinopril 10mg",
        patientProfile: {
          age: 58,
          medicalConditions: ["Type 2 Diabetes"],
          knownAllergies: []
        }
      };
      const result = SafetyEvaluateSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it("rejects empty query", () => {
      const invalid = { query: "" };
      expect(SafetyEvaluateSchema.safeParse(invalid).success).toBe(false);
    });
  });

  describe("ScannerAnalyzeSchema", () => {
    it("validates image base64 data and mimeType", () => {
      const valid = {
        image: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD...",
        mimeType: "image/jpeg"
      };
      const result = ScannerAnalyzeSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it("rejects missing image payload", () => {
      expect(ScannerAnalyzeSchema.safeParse({}).success).toBe(false);
      expect(ScannerAnalyzeSchema.safeParse({ image: "" }).success).toBe(false);
    });
  });

  describe("TriageAnalyzeSchema", () => {
    it("validates symptoms, severity coercion, and profile", () => {
      const valid = {
        symptoms: "Severe crushing chest pain radiating to left arm",
        patientProfile: { age: 62 },
        duration: "30 minutes",
        severity: "9"
      };
      const result = TriageAnalyzeSchema.safeParse(valid);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.severity).toBe(9);
      }
    });

    it("rejects missing symptoms", () => {
      expect(TriageAnalyzeSchema.safeParse({ severity: 5 }).success).toBe(false);
    });
  });

  describe("PharmacistSubstitutionSchema", () => {
    it("validates medicine brand name", () => {
      const valid = { brandName: "Augmentin 625 Duo" };
      expect(PharmacistSubstitutionSchema.safeParse(valid).success).toBe(true);
    });

    it("rejects empty brand name", () => {
      expect(PharmacistSubstitutionSchema.safeParse({ brandName: "" }).success).toBe(false);
    });
  });

  describe("SoapNotesGenerateSchema", () => {
    it("validates SOAP generation parameters", () => {
      const valid = {
        discussionText: "Patient reports chronic migraines for 2 weeks.",
        patientProfile: { age: 34 },
        doctorObservations: "Normal neurological exam."
      };
      expect(SoapNotesGenerateSchema.safeParse(valid).success).toBe(true);
    });
  });

  describe("SoapSummarySchema", () => {
    it("validates transcript string presence", () => {
      const valid = { transcript: "Vitals: BP 120/80, HR 72, SPO2 99%" };
      expect(SoapSummarySchema.safeParse(valid).success).toBe(true);
    });

    it("rejects empty transcript", () => {
      expect(SoapSummarySchema.safeParse({ transcript: "" }).success).toBe(false);
    });
  });
});
