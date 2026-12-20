import React, { useState, useEffect } from 'react';
import { formatBPMask, BPMaskResult } from '../../lib/vitalsMask';
import { Activity, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface BloodPressureInputProps {
  value?: string;
  systolic?: number;
  diastolic?: number;
  onChange: (formatted: string, sys: number | null, dia: number | null, isValid: boolean) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  className?: string;
  showCategoryBadge?: boolean;
}

export const BloodPressureInput: React.FC<BloodPressureInputProps> = ({
  value,
  systolic,
  diastolic,
  onChange,
  label = 'Blood Pressure (SYS/DIA mmHg)',
  placeholder = '120/80',
  required = false,
  className = '',
  showCategoryBadge = true,
}) => {
  // Initialize local input string
  const getInitialString = () => {
    if (value) return value;
    if (systolic && diastolic) return `${systolic}/${diastolic}`;
    return '';
  };

  const [inputVal, setInputVal] = useState<string>(getInitialString());
  const [bpResult, setBpResult] = useState<BPMaskResult>(formatBPMask(getInitialString()));

  useEffect(() => {
    if (value !== undefined && value !== inputVal) {
      setInputVal(value);
      const res = formatBPMask(value);
      setBpResult(res);
    } else if (systolic && diastolic && `${systolic}/${diastolic}` !== inputVal) {
      const combined = `${systolic}/${diastolic}`;
      setInputVal(combined);
      const res = formatBPMask(combined);
      setBpResult(res);
    }
  }, [value, systolic, diastolic]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const res = formatBPMask(raw);
    setInputVal(res.formatted);
    setBpResult(res);
    onChange(res.formatted, res.systolic, res.diastolic, res.isValid);
  };

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <div className="flex items-center justify-between ml-1">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
            <Activity size={12} className="text-rose-500" />
            <span>{label}</span>
          </label>
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
            Format: <span className="text-rose-600 font-mono">XXX/XXX</span>
          </span>
        </div>
      )}

      <div className="relative flex items-center">
        <input
          type="text"
          required={required}
          value={inputVal}
          onChange={handleChange}
          placeholder={placeholder}
          maxLength={7}
          className={`w-full px-4 py-3.5 bg-slate-50 border-2 rounded-2xl text-sm font-black font-mono shadow-inner outline-none transition-all pr-12 ${
            inputVal && bpResult.isValid
              ? 'border-emerald-200 focus:border-emerald-500/30 focus:bg-white text-slate-800'
              : inputVal && bpResult.error
              ? 'border-rose-300 bg-rose-50/30 focus:border-rose-500/40 text-rose-950'
              : 'border-slate-100 focus:border-rose-500/20 focus:bg-white text-slate-800'
          }`}
        />
        <div className="absolute right-4 flex items-center pointer-events-none">
          {inputVal && bpResult.isValid ? (
            <CheckCircle2 size={18} className="text-emerald-500" />
          ) : inputVal && bpResult.error ? (
            <AlertTriangle size={18} className="text-rose-500 animate-pulse" />
          ) : null}
        </div>
      </div>

      {/* Realtime Clinical Feedback */}
      {inputVal && bpResult.error && (
        <p className="text-[10px] font-bold text-rose-600 ml-1 flex items-center gap-1">
          <span>•</span> {bpResult.error}
        </p>
      )}

      {showCategoryBadge && bpResult.isValid && bpResult.category && (
        <div className="flex items-center justify-between mt-1 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all shadow-sm">
          <span className="text-[10px] text-slate-500 uppercase tracking-wider font-extrabold">AHA Category:</span>
          <span className={`text-[10px] uppercase font-black tracking-wider px-2 py-0.5 rounded-lg border ${bpResult.category.color}`}>
            {bpResult.category.label}
          </span>
        </div>
      )}
    </div>
  );
};
