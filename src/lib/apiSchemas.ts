import { z } from "zod";

/**
 * Shared Zod Schemas for API Request Validation
 */

// Helper to coerce or validate numbers/strings
const numericCoerce = z.union([
  z.number(),
  z.string().transform((val, ctx) => {
    const num = Number(val);
    if (isNaN(num)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Must be a valid number or numeric string",
      });
      return z.NEVER;
    }
    return num;
  }),
]);

const optionalNumericCoerce = z.union([
  z.number(),
  z.string().transform((val, ctx) => {
    if (!val || val.trim() === '') return undefined;
    const num = Number(val);
    if (isNaN(num)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Must be a valid number or numeric string",
      });
      return z.NEVER;
    }
    return num;
  }),
]).optional();

export const PatientProfileSchema = z.object({
  age: optionalNumericCoerce,
  weightKg: optionalNumericCoerce,
  gender: z.string().optional(),
  medicalConditions: z.array(z.string()).optional(),
  knownAllergies: z.array(z.string()).optional(),
  currentMedications: z.array(z.string()).optional(),
  bloodGroup: z.string().optional(),
  insuranceProvider: z.string().optional(),
  insurancePolicyNo: z.string().optional(),
  notes: z.string().optional(),
}).passthrough().optional();

export const PharmacyQuerySchema = z.object({
  query: z.string().optional(),
  lat: optionalNumericCoerce,
  lng: optionalNumericCoerce,
});

export const EmergencyDispatchSchema = z.object({
  lat: numericCoerce,
  lng: numericCoerce,
  profile: z.record(z.string(), z.any()).optional(),
});

export const EmergencyBedsQuerySchema = z.object({
  lat: optionalNumericCoerce,
  lng: optionalNumericCoerce,
}).optional();

export const SafetyEvaluateSchema = z.object({
  query: z.string().min(1, "Medical query is required"),
  patientProfile: PatientProfileSchema,
});

export const ScannerAnalyzeSchema = z.object({
  image: z.string().min(1, "Base64 or image URI payload is required"),
  mimeType: z.string().optional(),
});

export const TriageAnalyzeSchema = z.object({
  symptoms: z.string().min(1, "Symptoms description is required"),
  patientProfile: PatientProfileSchema,
  duration: z.string().optional(),
  severity: optionalNumericCoerce,
});

export const PharmacistSubstitutionSchema = z.object({
  brandName: z.string().min(1, "Brand name is required"),
});

export const SoapNotesGenerateSchema = z.object({
  discussionText: z.string().optional(),
  patientProfile: PatientProfileSchema,
  doctorObservations: z.string().optional(),
});

export const SoapSummarySchema = z.object({
  transcript: z.string().min(1, "Clinical transcript or notes text is required"),
});
