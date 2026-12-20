/**
 * Clinical Utility Functions for Health Metrics & Input Masking
 */

export interface BPCategory {
  label: string;
  color: string;
  level: 'normal' | 'elevated' | 'stage1' | 'stage2' | 'crisis';
}

export interface BPMaskResult {
  formatted: string;
  systolic: number | null;
  diastolic: number | null;
  isValid: boolean;
  error: string | null;
  category: BPCategory | null;
}

/**
 * Formats and validates blood pressure input string in 'SYS/DIA' format (e.g. 120/80).
 */
export function formatBPMask(raw: string): BPMaskResult {
  if (!raw) {
    return { formatted: '', systolic: null, diastolic: null, isValid: false, error: null, category: null };
  }

  // Sanitize: allow only numbers and a single slash
  let clean = raw.replace(/[^\d/]/g, '');
  
  // If user typed 5 or 6 digits without a slash e.g. "12080" -> auto insert slash "120/80"
  if (!clean.includes('/') && clean.length >= 5) {
    clean = clean.slice(0, 3) + '/' + clean.slice(3, 6);
  }

  // Ensure maximum 1 slash
  const parts = clean.split('/');
  if (parts.length > 2) {
    clean = parts[0] + '/' + parts.slice(1).join('');
  }

  // Limit digits: 3 max before slash, 3 max after
  const sysStr = (parts[0] || '').slice(0, 3);
  const diaStr = (parts[1] || '').slice(0, 3);

  const formatted = clean.includes('/') ? `${sysStr}/${diaStr}` : sysStr;

  const systolic = sysStr ? parseInt(sysStr, 10) : null;
  const diastolic = diaStr ? parseInt(diaStr, 10) : null;

  if (systolic === null || diastolic === null || !clean.includes('/')) {
    return {
      formatted,
      systolic,
      diastolic,
      isValid: false,
      error: 'Incomplete blood pressure format (use SYS/DIA e.g. 120/80)',
      category: null
    };
  }

  // Clinical Range Validations
  if (systolic < 50 || systolic > 260) {
    return {
      formatted,
      systolic,
      diastolic,
      isValid: false,
      error: 'Systolic pressure must be between 50 and 260 mmHg',
      category: null
    };
  }

  if (diastolic < 30 || diastolic > 160) {
    return {
      formatted,
      systolic,
      diastolic,
      isValid: false,
      error: 'Diastolic pressure must be between 30 and 160 mmHg',
      category: null
    };
  }

  if (systolic <= diastolic) {
    return {
      formatted,
      systolic,
      diastolic,
      isValid: false,
      error: 'Systolic pressure must be greater than Diastolic pressure',
      category: null
    };
  }

  // AHA Guidelines Categorization
  let category: BPCategory;
  if (systolic > 180 || diastolic > 120) {
    category = {
      label: 'Hypertensive Crisis',
      color: 'bg-rose-100 text-rose-800 border-rose-300 font-black animate-pulse',
      level: 'crisis'
    };
  } else if (systolic >= 140 || diastolic >= 90) {
    category = {
      label: 'Hypertension Stage 2',
      color: 'bg-rose-50 text-rose-700 border-rose-200',
      level: 'stage2'
    };
  } else if ((systolic >= 130 && systolic <= 139) || (diastolic >= 80 && diastolic <= 89)) {
    category = {
      label: 'Hypertension Stage 1',
      color: 'bg-amber-50 text-amber-700 border-amber-200',
      level: 'stage1'
    };
  } else if (systolic >= 120 && systolic <= 129 && diastolic < 80) {
    category = {
      label: 'Elevated BP',
      color: 'bg-yellow-50 text-yellow-800 border-yellow-200',
      level: 'elevated'
    };
  } else {
    category = {
      label: 'Normal BP',
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      level: 'normal'
    };
  }

  return {
    formatted,
    systolic,
    diastolic,
    isValid: true,
    error: null,
    category
  };
}

/**
 * Calculates and validates Body Mass Index (BMI).
 */
export function calculateBMI(weightKg: number, heightCm: number): {
  bmi: number | null;
  category: { label: string; color: string } | null;
  isValid: boolean;
} {
  if (weightKg <= 0 || heightCm <= 0 || isNaN(weightKg) || isNaN(heightCm)) {
    return { bmi: null, category: null, isValid: false };
  }

  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));

  if (bmi < 10 || bmi > 80) {
    return { bmi, category: null, isValid: false };
  }

  let category = { label: 'Normal Weight', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (bmi < 18.5) {
    category = { label: 'Underweight', color: 'bg-amber-50 text-amber-700 border-amber-200' };
  } else if (bmi >= 25 && bmi < 30) {
    category = { label: 'Overweight', color: 'bg-amber-50 text-amber-700 border-amber-200' };
  } else if (bmi >= 30) {
    category = { label: 'Obese', color: 'bg-rose-50 text-rose-700 border-rose-200' };
  }

  return { bmi, category, isValid: true };
}
