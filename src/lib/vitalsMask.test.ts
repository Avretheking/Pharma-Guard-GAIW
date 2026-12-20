import { describe, it, expect } from 'vitest';
import { formatBPMask, calculateBMI } from './vitalsMask';

describe('vitalsMask Clinical Utilities', () => {
  describe('formatBPMask', () => {
    it('should handle empty input', () => {
      const res = formatBPMask('');
      expect(res.isValid).toBe(false);
      expect(res.formatted).toBe('');
      expect(res.category).toBeNull();
    });

    it('should format and validate standard normal blood pressure', () => {
      const res = formatBPMask('118/76');
      expect(res.isValid).toBe(true);
      expect(res.systolic).toBe(118);
      expect(res.diastolic).toBe(76);
      expect(res.category?.level).toBe('normal');
      expect(res.category?.label).toBe('Normal BP');
      expect(res.error).toBeNull();
    });

    it('should auto-insert slash if user enters 5 or 6 digits without slash', () => {
      const res = formatBPMask('12080');
      expect(res.formatted).toBe('120/80');
      expect(res.systolic).toBe(120);
      expect(res.diastolic).toBe(80);
      expect(res.isValid).toBe(true);
    });

    it('should categorize Elevated BP (SYS 120-129 and DIA < 80)', () => {
      const res = formatBPMask('124/78');
      expect(res.isValid).toBe(true);
      expect(res.category?.level).toBe('elevated');
      expect(res.category?.label).toBe('Elevated BP');
    });

    it('should categorize Stage 1 Hypertension (SYS 130-139 or DIA 80-89)', () => {
      const res1 = formatBPMask('134/78');
      expect(res1.category?.level).toBe('stage1');

      const res2 = formatBPMask('122/84');
      expect(res2.category?.level).toBe('stage1');
    });

    it('should categorize Stage 2 Hypertension (SYS >= 140 or DIA >= 90)', () => {
      const res1 = formatBPMask('145/88');
      expect(res1.category?.level).toBe('stage2');

      const res2 = formatBPMask('135/95');
      expect(res2.category?.level).toBe('stage2');
    });

    it('should categorize Hypertensive Crisis (SYS > 180 or DIA > 120)', () => {
      const res1 = formatBPMask('185/100');
      expect(res1.category?.level).toBe('crisis');
      expect(res1.category?.label).toBe('Hypertensive Crisis');

      const res2 = formatBPMask('160/125');
      expect(res2.category?.level).toBe('crisis');
    });

    it('should reject invalid clinical bounds (e.g. systolic <= diastolic)', () => {
      const res = formatBPMask('80/120');
      expect(res.isValid).toBe(false);
      expect(res.error).toContain('Systolic pressure must be greater than Diastolic pressure');
    });

    it('should reject out of physiological range readings', () => {
      const lowSys = formatBPMask('40/35');
      expect(lowSys.isValid).toBe(false);
      expect(lowSys.error).toContain('Systolic pressure must be between 50 and 260');

      const highDia = formatBPMask('170/165');
      expect(highDia.isValid).toBe(false);
      expect(highDia.error).toContain('Diastolic pressure must be between 30 and 160');
    });
  });

  describe('calculateBMI', () => {
    it('should calculate and categorize Normal Weight BMI', () => {
      // 70kg, 175cm -> BMI = 70 / (1.75 * 1.75) = 22.86 -> 22.9
      const res = calculateBMI(70, 175);
      expect(res.isValid).toBe(true);
      expect(res.bmi).toBe(22.9);
      expect(res.category?.label).toBe('Normal Weight');
    });

    it('should categorize Underweight (BMI < 18.5)', () => {
      // 45kg, 170cm -> BMI = 15.6
      const res = calculateBMI(45, 170);
      expect(res.isValid).toBe(true);
      expect(res.category?.label).toBe('Underweight');
    });

    it('should categorize Overweight (BMI 25-29.9)', () => {
      // 80kg, 170cm -> BMI = 27.7
      const res = calculateBMI(80, 170);
      expect(res.isValid).toBe(true);
      expect(res.category?.label).toBe('Overweight');
    });

    it('should categorize Obese (BMI >= 30)', () => {
      // 100kg, 170cm -> BMI = 34.6
      const res = calculateBMI(100, 170);
      expect(res.isValid).toBe(true);
      expect(res.category?.label).toBe('Obese');
    });

    it('should return isValid: false for zero or negative values', () => {
      expect(calculateBMI(0, 170).isValid).toBe(false);
      expect(calculateBMI(70, -170).isValid).toBe(false);
      expect(calculateBMI(NaN, 170).isValid).toBe(false);
    });
  });
});
