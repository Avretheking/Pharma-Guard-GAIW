import { describe, it, expect } from 'vitest';
import {
  calculateMgDose,
  calculateMlVolume,
  isPediatric,
  calculateBSA,
  calculateCreatinineClearance,
  parseDailyDoseCount,
  calculateDaysSupply,
  assessDrugInteractionRisk,
} from './pharmaUtils';

describe('pharmaUtils Clinical Calculations', () => {
  describe('calculateMgDose', () => {
    it('should correctly calculate dose for standard weight and mg/kg', () => {
      expect(calculateMgDose(10, 15)).toBe(150);
      expect(calculateMgDose(70, 7.5)).toBe(525);
    });

    it('should handle zero, negative, or NaN inputs gracefully', () => {
      expect(calculateMgDose(-5, 10)).toBe(0);
      expect(calculateMgDose(10, 0)).toBe(0);
      expect(calculateMgDose(0, 0)).toBe(0);
      expect(calculateMgDose(NaN, 10)).toBe(0);
    });
  });

  describe('calculateMlVolume', () => {
    it('should correctly calculate volume for standard concentration', () => {
      // 150mg total / (250mg / 5mL) = 3mL
      expect(calculateMlVolume(150, 250, 5)).toBe(3);
      // 500mg total / (125mg / 5mL) = 20mL
      expect(calculateMlVolume(500, 125, 5)).toBe(20);
    });

    it('should return 0 for non-positive or invalid values', () => {
      expect(calculateMlVolume(0, 100, 1)).toBe(0);
      expect(calculateMlVolume(100, 0, 1)).toBe(0);
      expect(calculateMlVolume(100, 100, -1)).toBe(0);
      expect(calculateMlVolume(NaN, 100, 5)).toBe(0);
    });
  });

  describe('isPediatric', () => {
    it('should return true for age < 18', () => {
      expect(isPediatric(0)).toBe(true);
      expect(isPediatric(5)).toBe(true);
      expect(isPediatric(17)).toBe(true);
    });

    it('should return false for age >= 18 and invalid ages', () => {
      expect(isPediatric(18)).toBe(false);
      expect(isPediatric(45)).toBe(false);
      expect(isPediatric(90)).toBe(false);
      expect(isPediatric(-1)).toBe(false);
      expect(isPediatric(NaN)).toBe(false);
    });
  });

  describe('calculateBSA (Mosteller Formula)', () => {
    it('should calculate standard adult BSA accurately', () => {
      // Height: 175cm, Weight: 70kg -> sqrt((175 * 70) / 3600) = sqrt(3.40277) ≈ 1.84 m^2
      const bsa = calculateBSA(175, 70);
      expect(bsa).toBe(1.84);
    });

    it('should return 0 for invalid or non-positive measurements', () => {
      expect(calculateBSA(0, 70)).toBe(0);
      expect(calculateBSA(175, -10)).toBe(0);
      expect(calculateBSA(NaN, 70)).toBe(0);
    });
  });

  describe('calculateCreatinineClearance (Cockcroft-Gault)', () => {
    it('should calculate CrCl for male patient', () => {
      // Age 50, Weight 72kg, Serum Cr 1.0 mg/dL, Male -> ((140 - 50) * 72) / (72 * 1.0) * 1.0 = 90.0 mL/min
      const crCl = calculateCreatinineClearance(50, 72, 1.0, false);
      expect(crCl).toBe(90.0);
    });

    it('should adjust with 0.85 multiplier for female patient', () => {
      // Age 50, Weight 72kg, Serum Cr 1.0 mg/dL, Female -> 90 * 0.85 = 76.5 mL/min
      const crClFemale = calculateCreatinineClearance(50, 72, 1.0, true);
      expect(crClFemale).toBe(76.5);
    });

    it('should return 0 for invalid clinical values', () => {
      expect(calculateCreatinineClearance(0, 70, 1.0)).toBe(0);
      expect(calculateCreatinineClearance(50, 0, 1.0)).toBe(0);
      expect(calculateCreatinineClearance(50, 70, 0)).toBe(0);
      expect(calculateCreatinineClearance(50, 70, -1)).toBe(0);
    });
  });

  describe('parseDailyDoseCount', () => {
    it('should parse medical Latin abbreviations', () => {
      expect(parseDailyDoseCount('QD')).toBe(1);
      expect(parseDailyDoseCount('Once Daily')).toBe(1);
      expect(parseDailyDoseCount('BID')).toBe(2);
      expect(parseDailyDoseCount('twice a day')).toBe(2);
      expect(parseDailyDoseCount('TID')).toBe(3);
      expect(parseDailyDoseCount('3x daily')).toBe(3);
      expect(parseDailyDoseCount('QID')).toBe(4);
      expect(parseDailyDoseCount('4 times a day')).toBe(4);
      expect(parseDailyDoseCount('QOD')).toBe(0.5);
      expect(parseDailyDoseCount('Q6H')).toBe(4);
      expect(parseDailyDoseCount('Q8H')).toBe(3);
      expect(parseDailyDoseCount('Q12H')).toBe(2);
    });

    it('should parse custom dosage frequency patterns like 1-0-1 or 1-1-1', () => {
      expect(parseDailyDoseCount('1-0-1')).toBe(2);
      expect(parseDailyDoseCount('1-1-1')).toBe(3);
      expect(parseDailyDoseCount('0-0-1')).toBe(1);
      expect(parseDailyDoseCount('1-1-1-1')).toBe(4);
    });

    it('should fallback to 1 for unparseable or empty values', () => {
      expect(parseDailyDoseCount('')).toBe(1);
      expect(parseDailyDoseCount('As directed')).toBe(1);
    });
  });

  describe('calculateDaysSupply', () => {
    it('should compute correct remaining days of medication', () => {
      expect(calculateDaysSupply(30, 1)).toBe(30);
      expect(calculateDaysSupply(60, 2)).toBe(30);
      expect(calculateDaysSupply(45, 3)).toBe(15);
      expect(calculateDaysSupply(25, 2)).toBe(12); // Floored
    });

    it('should return 0 when stock or frequency is zero or negative', () => {
      expect(calculateDaysSupply(0, 2)).toBe(0);
      expect(calculateDaysSupply(30, 0)).toBe(0);
      expect(calculateDaysSupply(-10, 2)).toBe(0);
    });
  });

  describe('assessDrugInteractionRisk', () => {
    it('should flag critical / contraindicated risks requiring doctor alerts', () => {
      const result = assessDrugInteractionRisk('critical');
      expect(result.level).toBe('critical');
      expect(result.requiresDoctorAlert).toBe(true);
      expect(result.badgeColor).toContain('rose');
    });

    it('should flag severe / major interactions', () => {
      const result = assessDrugInteractionRisk('severe');
      expect(result.level).toBe('severe');
      expect(result.requiresDoctorAlert).toBe(true);
    });

    it('should flag moderate and mild interactions appropriately without alert', () => {
      const mod = assessDrugInteractionRisk('moderate');
      expect(mod.level).toBe('moderate');
      expect(mod.requiresDoctorAlert).toBe(false);

      const mild = assessDrugInteractionRisk('mild');
      expect(mild.level).toBe('mild');
      expect(mild.requiresDoctorAlert).toBe(false);
    });

    it('should fallback to safe for unknown or empty severity', () => {
      const safe = assessDrugInteractionRisk('');
      expect(safe.level).toBe('none');
      expect(safe.requiresDoctorAlert).toBe(false);
    });
  });
});
