/**
 * Clinical & Pharmaceutical Utility Functions
 */

export interface InteractionSeverityResult {
  level: 'none' | 'mild' | 'moderate' | 'severe' | 'critical';
  requiresDoctorAlert: boolean;
  badgeColor: string;
  recommendedAction: string;
}

/**
 * Calculates the total dose in mg based on patient weight (kg) and target dose (mg/kg).
 */
export function calculateMgDose(weightKg: number, targetDoseMgKg: number): number {
  if (weightKg <= 0 || targetDoseMgKg <= 0 || isNaN(weightKg) || isNaN(targetDoseMgKg)) return 0;
  return Number((weightKg * targetDoseMgKg).toFixed(2));
}

/**
 * Calculates the required volume in mL based on the total dose and concentration.
 */
export function calculateMlVolume(totalMg: number, concentrationMg: number, concentrationMl: number): number {
  if (totalMg <= 0 || concentrationMg <= 0 || concentrationMl <= 0 || isNaN(totalMg) || isNaN(concentrationMg) || isNaN(concentrationMl)) {
    return 0;
  }
  return Number(((totalMg / concentrationMg) * concentrationMl).toFixed(2));
}

/**
 * Checks if a patient is considered pediatric based on age (under 18 years).
 */
export function isPediatric(age: number): boolean {
  if (isNaN(age) || age < 0) return false;
  return age < 18;
}

/**
 * Calculates Body Surface Area (BSA) in m^2 using the Mosteller Formula:
 * BSA (m^2) = sqrt((height_cm * weight_kg) / 3600)
 */
export function calculateBSA(heightCm: number, weightKg: number): number {
  if (heightCm <= 0 || weightKg <= 0 || isNaN(heightCm) || isNaN(weightKg)) return 0;
  const bsa = Math.sqrt((heightCm * weightKg) / 3600);
  return Number(bsa.toFixed(2));
}

/**
 * Calculates Creatinine Clearance (CrCl / eGFR in mL/min) using Cockcroft-Gault equation:
 * CrCl = [ (140 - age) * weight_kg ] / (72 * serum_creatinine_mg_dl) * (0.85 if female)
 */
export function calculateCreatinineClearance(
  age: number,
  weightKg: number,
  serumCreatinineMgDl: number,
  isFemale: boolean = false
): number {
  if (age <= 0 || weightKg <= 0 || serumCreatinineMgDl <= 0 || isNaN(age) || isNaN(weightKg) || isNaN(serumCreatinineMgDl)) {
    return 0;
  }
  const factor = isFemale ? 0.85 : 1.0;
  const crCl = (((140 - age) * weightKg) / (72 * serumCreatinineMgDl)) * factor;
  return Number(crCl.toFixed(1));
}

/**
 * Parses dosage frequencies into estimated doses per day.
 * Supports standard medical Latin abbreviations and common hyphenated formats (e.g., '1-0-1').
 */
export function parseDailyDoseCount(frequency: string): number {
  if (!frequency || typeof frequency !== 'string') return 1;
  const norm = frequency.trim().toUpperCase();

  // Pattern: 1-0-1, 1-1-1, 0-0-1, 1-1-1-1
  if (/^\d-\d(-\d)+$/.test(norm)) {
    const parts = norm.split('-').map(p => parseInt(p, 10) || 0);
    const sum = parts.reduce((acc, curr) => acc + curr, 0);
    return sum > 0 ? sum : 1;
  }

  if (norm.includes('QID') || norm.includes('4X') || norm.includes('4 TIMES')) return 4;
  if (norm.includes('TID') || norm.includes('3X') || norm.includes('3 TIMES')) return 3;
  if (norm.includes('BID') || norm.includes('2X') || norm.includes('2 TIMES') || norm.includes('TWICE')) return 2;
  if (norm.includes('QD') || norm.includes('ONCE') || norm.includes('DAILY') || norm.includes('HS') || norm.includes('QAM') || norm.includes('QPM')) return 1;
  if (norm.includes('QOD') || norm.includes('EVERY OTHER DAY')) return 0.5;
  if (norm.includes('Q4H')) return 6;
  if (norm.includes('Q6H')) return 4;
  if (norm.includes('Q8H')) return 3;
  if (norm.includes('Q12H')) return 2;

  return 1;
}

/**
 * Calculates remaining days of pill supply based on stock and daily frequency.
 */
export function calculateDaysSupply(remainingPills: number, dailyDoseCount: number): number {
  if (remainingPills <= 0 || dailyDoseCount <= 0 || isNaN(remainingPills) || isNaN(dailyDoseCount)) return 0;
  return Math.floor(remainingPills / dailyDoseCount);
}

/**
 * Evaluates clinical drug interaction severity rating and returns structured safety response.
 */
export function assessDrugInteractionRisk(severity: string): InteractionSeverityResult {
  const norm = (severity || '').toLowerCase().trim();

  switch (norm) {
    case 'critical':
    case 'contraindicated':
      return {
        level: 'critical',
        requiresDoctorAlert: true,
        badgeColor: 'bg-rose-100 text-rose-800 border-rose-300',
        recommendedAction: 'Contraindicated: Do not administer combination. Contact prescribing physician immediately.',
      };
    case 'severe':
    case 'major':
      return {
        level: 'severe',
        requiresDoctorAlert: true,
        badgeColor: 'bg-red-100 text-red-700 border-red-200',
        recommendedAction: 'High Risk: Major interaction. Requires clinical monitoring or dose modification.',
      };
    case 'moderate':
      return {
        level: 'moderate',
        requiresDoctorAlert: false,
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        recommendedAction: 'Moderate Risk: Monitor patient symptoms and therapeutic efficacy.',
      };
    case 'mild':
    case 'minor':
      return {
        level: 'mild',
        requiresDoctorAlert: false,
        badgeColor: 'bg-yellow-50 text-yellow-700 border-yellow-200',
        recommendedAction: 'Low Risk: Minor interaction. Minimal clinical intervention required.',
      };
    default:
      return {
        level: 'none',
        requiresDoctorAlert: false,
        badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        recommendedAction: 'Safe: No known adverse cross-interactions recorded.',
      };
  }
}
