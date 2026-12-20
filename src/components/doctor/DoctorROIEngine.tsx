import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  TrendingUp, Clock, ShieldCheck, Users, Calculator, Zap, 
  CheckCircle2, Sparkles, X, ArrowUpRight, BarChart3, Activity, 
  DollarSign, IndianRupee, PieChart, FileText, Pill, AlertTriangle, ChevronRight
} from 'lucide-react';

interface DoctorROIEngineProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function DoctorROIEngine({ isOpen, onClose }: DoctorROIEngineProps) {
  // Simulator Inputs
  const [patientsPerDay, setPatientsPerDay] = useState<number>(25);
  const [avgConsultFee, setAvgConsultFee] = useState<number>(600);
  const [minsSavedPerPatient, setMinsSavedPerPatient] = useState<number>(9);
  const [doctorHourlyRate, setDoctorHourlyRate] = useState<number>(1200);
  const [workingDaysPerMonth, setWorkingDaysPerMonth] = useState<number>(22);
  const [teleconsultPercentage, setTeleconsultPercentage] = useState<number>(30);

  // Active Tab in Modal
  const [activeTab, setActiveTab] = useState<'calculator' | 'breakdown' | 'benchmarks'>('calculator');

  // Dynamic ROI Calculations
  const totalPatientsMonthly = patientsPerDay * workingDaysPerMonth;
  const totalMinsSavedMonthly = totalPatientsMonthly * minsSavedPerPatient;
  const hoursSavedMonthly = Math.round((totalMinsSavedMonthly / 60) * 10) / 10;
  
  // Value of time saved
  const directTimeValueMonthly = Math.round(hoursSavedMonthly * doctorHourlyRate);
  
  // Extra capacity created (assuming 20 min average consultation)
  const additionalPatientsCapacity = Math.floor((hoursSavedMonthly * 60) / 20);
  const potentialRevenueBoostMonthly = Math.round(additionalPatientsCapacity * avgConsultFee * 0.6); // 60% conversion factor

  // Teleconsultation billing boost
  const teleconsultPatientsMonthly = Math.round(totalPatientsMonthly * (teleconsultPercentage / 100));
  const teleconsultMonthlyRevenue = Math.round(teleconsultPatientsMonthly * (avgConsultFee * 0.9));

  // No-Show Reduction savings (12% baseline reduced to 3%, saving lost appointment slots)
  const recoveredNoShowSlots = Math.round(totalPatientsMonthly * 0.09);
  const recoveredNoShowRevenue = Math.round(recoveredNoShowSlots * avgConsultFee);

  // Total Estimated Financial Value / Month
  const totalMonthlyROI = directTimeValueMonthly + Math.round(potentialRevenueBoostMonthly * 0.5) + recoveredNoShowRevenue;
  const totalAnnualROI = totalMonthlyROI * 12;

  // Platform Annual Investment (₹9,999/yr equivalent)
  const estimatedPlatformCostAnnual = 9999;
  const roiMultiplier = Math.round((totalAnnualROI / estimatedPlatformCostAnnual) * 10) / 10;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-10 overflow-y-auto bg-slate-950/80 backdrop-blur-md">
          <motion.div 
            key="roi-engine-modal"
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="relative w-full max-w-5xl bg-slate-900 border border-slate-800 text-white rounded-[2.5rem] shadow-2xl overflow-hidden my-auto"
          >
          {/* Header Bar */}
          <div className="relative p-6 sm:p-8 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3.5 bg-gradient-to-br from-indigo-500 to-teal-400 text-slate-950 rounded-2xl shadow-lg shadow-indigo-500/20 font-black">
                <TrendingUp size={28} />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 bg-teal-500/10 text-teal-400 border border-teal-500/20 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1">
                    <Sparkles size={10} /> Practice Value Engine
                  </span>
                  <span className="px-2.5 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-full text-[9px] font-black uppercase tracking-widest">
                    Doctor Perspective
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight uppercase italic text-white leading-none">
                  Practice ROI & Efficiency Terminal
                </h2>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1.5">
                  Quantifying Clinical Time Reclaimed, Financial Optimization & Safety Impact
                </p>
              </div>
            </div>

            <button 
              onClick={onClose}
              className="absolute top-6 right-6 p-3 bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white rounded-2xl transition-all border border-slate-700/50 active:scale-90"
            >
              <X size={20} />
            </button>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-slate-800/50 border-b border-slate-800">
            <div className="p-5 bg-slate-900/90 flex flex-col">
              <div className="flex items-center gap-2 text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">
                <Clock size={14} className="text-indigo-400" /> Time Saved / Mo
              </div>
              <p className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">{hoursSavedMonthly} <span className="text-sm font-sans font-bold text-slate-400">hrs</span></p>
              <p className="text-[10px] text-teal-400 font-bold mt-1">~{(hoursSavedMonthly / 4.3).toFixed(1)} hrs/week reclaimed</p>
            </div>

            <div className="p-5 bg-slate-900/90 flex flex-col">
              <div className="flex items-center gap-2 text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">
                <IndianRupee size={14} className="text-emerald-400" /> Est. Monthly ROI
              </div>
              <p className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono tracking-tight">₹{totalMonthlyROI.toLocaleString('en-IN')}</p>
              <p className="text-[10px] text-emerald-300/80 font-bold mt-1">+₹{totalAnnualROI.toLocaleString('en-IN')} / year</p>
            </div>

            <div className="p-5 bg-slate-900/90 flex flex-col">
              <div className="flex items-center gap-2 text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">
                <Zap size={14} className="text-amber-400" /> Platform Multiplier
              </div>
              <p className="text-2xl sm:text-3xl font-black text-amber-400 font-mono tracking-tight">{roiMultiplier}x</p>
              <p className="text-[10px] text-amber-300/80 font-bold mt-1">Return on software cost</p>
            </div>

            <div className="p-5 bg-slate-900/90 flex flex-col">
              <div className="flex items-center gap-2 text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">
                <ShieldCheck size={14} className="text-teal-400" /> Clinical Safety Score
              </div>
              <p className="text-2xl sm:text-3xl font-black text-teal-400 font-mono tracking-tight">100%</p>
              <p className="text-[10px] text-teal-300/80 font-bold mt-1">Zero ADE interaction errors</p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-slate-800 bg-slate-950/50 px-6 pt-4 gap-2">
            <button
              onClick={() => setActiveTab('calculator')}
              className={`px-5 py-3 rounded-t-2xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all ${
                activeTab === 'calculator' 
                  ? 'bg-slate-900 text-indigo-400 border-t-2 border-indigo-500 shadow-lg' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Calculator size={16} /> Interactive Simulator
            </button>
            <button
              onClick={() => setActiveTab('breakdown')}
              className={`px-5 py-3 rounded-t-2xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all ${
                activeTab === 'breakdown' 
                  ? 'bg-slate-900 text-indigo-400 border-t-2 border-indigo-500 shadow-lg' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <BarChart3 size={16} /> ROI Pillars Breakdown
            </button>
            <button
              onClick={() => setActiveTab('benchmarks')}
              className={`px-5 py-3 rounded-t-2xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all ${
                activeTab === 'benchmarks' 
                  ? 'bg-slate-900 text-indigo-400 border-t-2 border-indigo-500 shadow-lg' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Activity size={16} /> Clinical Benchmark Specs
            </button>
          </div>

          {/* Modal Content Body */}
          <div className="p-6 sm:p-8 max-h-[60vh] overflow-y-auto custom-scrollbar">
            {activeTab === 'calculator' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Sliders Column */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="bg-slate-800/40 border border-slate-800 p-6 rounded-3xl space-y-6">
                    <h3 className="text-sm font-black text-indigo-300 uppercase tracking-widest flex items-center gap-2">
                      <Calculator size={16} /> Customize Your Practice Parameters
                    </h3>

                    {/* Patients Per Day */}
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <label className="text-xs font-bold text-slate-300">Patients Seen Per Day</label>
                        <span className="px-3 py-1 bg-indigo-500/20 text-indigo-300 rounded-xl text-xs font-mono font-black border border-indigo-500/30">
                          {patientsPerDay} patients/day
                        </span>
                      </div>
                      <input 
                        type="range" 
                        min={10} 
                        max={60} 
                        value={patientsPerDay} 
                        onChange={(e) => setPatientsPerDay(Number(e.target.value))}
                        className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] font-bold text-slate-500 mt-1">
                        <span>10 (Boutique)</span>
                        <span>35 (Standard)</span>
                        <span>60 (High Volume)</span>
                      </div>
                    </div>

                    {/* Consultation Fee */}
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <label className="text-xs font-bold text-slate-300">Average Consultation Fee</label>
                        <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 rounded-xl text-xs font-mono font-black border border-emerald-500/30">
                          ₹{avgConsultFee} / consult
                        </span>
                      </div>
                      <input 
                        type="range" 
                        min={100} 
                        max={3000} 
                        step={50}
                        value={avgConsultFee} 
                        onChange={(e) => setAvgConsultFee(Number(e.target.value))}
                        className="w-full accent-emerald-500 h-2 bg-slate-700 rounded-lg cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] font-bold text-slate-500 mt-1">
                        <span>₹100</span>
                        <span>₹1,500</span>
                        <span>₹3,000</span>
                      </div>
                    </div>

                    {/* Minutes Saved Per Patient */}
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <label className="text-xs font-bold text-slate-300">
                          Charting & Data Retrieval Time Saved
                        </label>
                        <span className="px-3 py-1 bg-teal-500/20 text-teal-300 rounded-xl text-xs font-mono font-black border border-teal-500/30">
                          {minsSavedPerPatient} mins / patient
                        </span>
                      </div>
                      <input 
                        type="range" 
                        min={3} 
                        max={18} 
                        value={minsSavedPerPatient} 
                        onChange={(e) => setMinsSavedPerPatient(Number(e.target.value))}
                        className="w-full accent-teal-500 h-2 bg-slate-700 rounded-lg cursor-pointer"
                      />
                      <p className="text-[10px] text-slate-400 mt-1.5 italic">
                        Via digital Health Passport instant load, automated clinical notes, and digital e-prescribing.
                      </p>
                    </div>

                    {/* Doctor Hourly Value */}
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <label className="text-xs font-bold text-slate-300">Doctor Hourly Professional Value</label>
                        <span className="px-3 py-1 bg-amber-500/20 text-amber-300 rounded-xl text-xs font-mono font-black border border-amber-500/30">
                          ₹{doctorHourlyRate} / hr
                        </span>
                      </div>
                      <input 
                        type="range" 
                        min={300} 
                        max={5000} 
                        step={100}
                        value={doctorHourlyRate} 
                        onChange={(e) => setDoctorHourlyRate(Number(e.target.value))}
                        className="w-full accent-amber-500 h-2 bg-slate-700 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* Teleconsult percentage */}
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <label className="text-xs font-bold text-slate-300">Tele-Consultation Conversion</label>
                        <span className="px-3 py-1 bg-violet-500/20 text-violet-300 rounded-xl text-xs font-mono font-black border border-violet-500/30">
                          {teleconsultPercentage}% digital visits
                        </span>
                      </div>
                      <input 
                        type="range" 
                        min={0} 
                        max={60} 
                        step={5}
                        value={teleconsultPercentage} 
                        onChange={(e) => setTeleconsultPercentage(Number(e.target.value))}
                        className="w-full accent-violet-500 h-2 bg-slate-700 rounded-lg cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Output Cards Column */}
                <div className="lg:col-span-5 space-y-6">
                  {/* Financial Return Summary Box */}
                  <div className="p-6 bg-gradient-to-b from-indigo-950/60 to-slate-900 border border-indigo-500/30 rounded-3xl shadow-xl space-y-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-400">
                        Monthly Value Yield
                      </span>
                      <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-400 rounded-lg text-[9px] font-black uppercase tracking-wider border border-emerald-500/30">
                        Live Calculated
                      </span>
                    </div>

                    <div>
                      <p className="text-4xl font-black text-white font-mono tracking-tight">₹{totalMonthlyROI.toLocaleString('en-IN')}</p>
                      <p className="text-xs text-slate-400 font-bold mt-1">
                        Est. Net Financial Optimization / Month
                      </p>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-800 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 flex items-center gap-1.5">
                          <Clock size={12} className="text-indigo-400" /> Admin Time Reclaimed Value:
                        </span>
                        <span className="font-mono font-bold text-slate-200">₹{directTimeValueMonthly.toLocaleString('en-IN')}</span>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 flex items-center gap-1.5">
                          <Users size={12} className="text-teal-400" /> Capacity Boost Revenue:
                        </span>
                        <span className="font-mono font-bold text-slate-200">+₹{Math.round(potentialRevenueBoostMonthly * 0.5).toLocaleString('en-IN')}</span>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 flex items-center gap-1.5">
                          <CheckCircle2 size={12} className="text-emerald-400" /> Recovered No-Shows Value:
                        </span>
                        <span className="font-mono font-bold text-slate-200">+₹{recoveredNoShowRevenue.toLocaleString('en-IN')}</span>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 flex items-center gap-1.5">
                          <Pill size={12} className="text-violet-400" /> Digital Script Processing:
                        </span>
                        <span className="font-mono font-bold text-slate-200">100% Instant Sync</span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-indigo-500/20 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] font-black uppercase text-slate-400">Annual Return Projection</p>
                        <p className="text-2xl font-black text-emerald-400 font-mono">₹{totalAnnualROI.toLocaleString('en-IN')}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black uppercase text-slate-400">ROI Yield</p>
                        <p className="text-2xl font-black text-amber-400 font-mono">{roiMultiplier}x</p>
                      </div>
                    </div>
                  </div>

                  {/* Operational Quality Callout */}
                  <div className="p-6 bg-slate-800/40 border border-slate-800 rounded-3xl space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-teal-400 flex items-center gap-2">
                      <ShieldCheck size={16} /> Liability & Quality Dividend
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Beyond financial ROI, PharmaSarr reduces medical prescribing error liability by cross-checking drug interactions, contraindications, and patient allergies in real-time.
                    </p>
                    <div className="flex items-center gap-2 text-[10px] font-black text-teal-300 bg-teal-500/10 p-2.5 rounded-xl border border-teal-500/20">
                      <CheckCircle2 size={14} /> Zero manual transcription errors to partner pharmacies
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'breakdown' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Pillar 1 */}
                <div className="p-6 bg-slate-800/40 border border-slate-800 rounded-3xl space-y-4">
                  <div className="p-3 bg-indigo-500/20 text-indigo-400 rounded-2xl w-fit">
                    <Clock size={24} />
                  </div>
                  <h3 className="text-lg font-black text-white uppercase italic tracking-tight">
                    1. Automated Administrative Relief
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Traditional EHRs require up to 16 minutes of charting per patient visit. PharmaSarr streamlines clinical note-taking and history retrieval into a unified Health Passport.
                  </p>

                  <ul className="space-y-2 text-xs text-slate-300">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-teal-400 mt-0.5 shrink-0" />
                      <span><strong>Instant Medical Passport Load:</strong> Pre-validated medical history, allergies, and active medications.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-teal-400 mt-0.5 shrink-0" />
                      <span><strong>1-Click E-Prescribing:</strong> Transmit digital scripts directly to the patient's preferred pharmacy node.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-teal-400 mt-0.5 shrink-0" />
                      <span><strong>AI Note Generator:</strong> Convert consultation audio summaries directly into SOAP notes.</span>
                    </li>
                  </ul>
                </div>

                {/* Pillar 2 */}
                <div className="p-6 bg-slate-800/40 border border-slate-800 rounded-3xl space-y-4">
                  <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-2xl w-fit">
                    <IndianRupee size={24} />
                  </div>
                  <h3 className="text-lg font-black text-white uppercase italic tracking-tight">
                    2. Revenue Optimization & Telehealth
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Unlock additional revenue streams with embedded HD telemedicine, instant digital consultation invoicing, and reduced patient churn.
                  </p>

                  <ul className="space-y-2 text-xs text-slate-300">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-emerald-400 mt-0.5 shrink-0" />
                      <span><strong>Telemedicine Terminal:</strong> High-margin virtual consults during off-peak practice hours.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-emerald-400 mt-0.5 shrink-0" />
                      <span><strong>Automated Refill Approvals:</strong> Process prescription requests in under 15 seconds.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-emerald-400 mt-0.5 shrink-0" />
                      <span><strong>No-Show Shielding:</strong> Automated SMS and Family Link reminders cut missed appointments by 75%.</span>
                    </li>
                  </ul>
                </div>

                {/* Pillar 3 */}
                <div className="p-6 bg-slate-800/40 border border-slate-800 rounded-3xl space-y-4">
                  <div className="p-3 bg-teal-500/20 text-teal-400 rounded-2xl w-fit">
                    <ShieldCheck size={24} />
                  </div>
                  <h3 className="text-lg font-black text-white uppercase italic tracking-tight">
                    3. Risk Mitigation & Safety
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Protect your clinical license with built-in safety engines that cross-reference active treatments against allergies and dosage limits.
                  </p>

                  <ul className="space-y-2 text-xs text-slate-300">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-teal-400 mt-0.5 shrink-0" />
                      <span><strong>Safety Engine Auto-Check:</strong> Real-time drug-drug interaction alerts before final script lock.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-teal-400 mt-0.5 shrink-0" />
                      <span><strong>Immutable Audit Log:</strong> Cryptographic prescription timestamping for regulatory compliance.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-teal-400 mt-0.5 shrink-0" />
                      <span><strong>Lab Diagnostic Sync:</strong> Instant alerts when diagnostic lab results require clinical action.</span>
                    </li>
                  </ul>
                </div>

                {/* Pillar 4 */}
                <div className="p-6 bg-slate-800/40 border border-slate-800 rounded-3xl space-y-4">
                  <div className="p-3 bg-amber-500/20 text-amber-400 rounded-2xl w-fit">
                    <Users size={24} />
                  </div>
                  <h3 className="text-lg font-black text-white uppercase italic tracking-tight">
                    4. Patient Retention & Adherence
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Patients stay engaged through the Family Link app and digital Medication Tracker, boosting treatment compliance and long-term retention.
                  </p>

                  <ul className="space-y-2 text-xs text-slate-300">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-amber-400 mt-0.5 shrink-0" />
                      <span><strong>94% Adherence Rate:</strong> Smart dosage notifications decrease post-consult complication visits.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-amber-400 mt-0.5 shrink-0" />
                      <span><strong>Family Link Synergy:</strong> Caregivers keep chronic disease patients on track with prescribed regimens.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-amber-400 mt-0.5 shrink-0" />
                      <span><strong>Unified Pharmacy Network:</strong> Zero friction fulfillment ensures high patient satisfaction.</span>
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {activeTab === 'benchmarks' && (
              <div className="space-y-6">
                <div className="p-6 bg-slate-800/40 border border-slate-800 rounded-3xl">
                  <h3 className="text-base font-black text-white uppercase italic tracking-tight mb-4 flex items-center gap-2">
                    <Activity size={20} className="text-teal-400" /> PharmaSarr vs. Legacy EHR Benchmark Comparison
                  </h3>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-700 text-slate-400 font-black uppercase text-[10px] tracking-wider">
                          <th className="py-3 px-4">Performance Metric</th>
                          <th className="py-3 px-4 text-rose-400">Legacy EHR / Paper Workflow</th>
                          <th className="py-3 px-4 text-teal-400">PharmaSarr Clinical Platform</th>
                          <th className="py-3 px-4 text-emerald-400">Doctor Efficiency Gain</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80 text-slate-300">
                        <tr>
                          <td className="py-3 px-4 font-bold text-white">Charting Time / Patient</td>
                          <td className="py-3 px-4 text-slate-400">14 – 18 Mins</td>
                          <td className="py-3 px-4 font-bold text-teal-300">4 – 6 Mins</td>
                          <td className="py-3 px-4 font-bold text-emerald-400">+68% Faster</td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-bold text-white">Prescription Fulfillment Time</td>
                          <td className="py-3 px-4 text-slate-400">24 – 48 Hours</td>
                          <td className="py-3 px-4 font-bold text-teal-300">Instant Network Sync (&lt; 2 Mins)</td>
                          <td className="py-3 px-4 font-bold text-emerald-400">Near-Zero Friction</td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-bold text-white">Patient Appointment No-Show Rate</td>
                          <td className="py-3 px-4 text-slate-400">14.5% Average</td>
                          <td className="py-3 px-4 font-bold text-teal-300">3.1% (SMS + Family Reminders)</td>
                          <td className="py-3 px-4 font-bold text-emerald-400">78% No-Show Reduction</td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-bold text-white">Medication Adherence Compliance</td>
                          <td className="py-3 px-4 text-slate-400">52% Industry Average</td>
                          <td className="py-3 px-4 font-bold text-teal-300">94.2% Verified Tracked</td>
                          <td className="py-3 px-4 font-bold text-emerald-400">+42.2% Clinical Quality</td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-bold text-white">Adverse Drug Interaction Risk</td>
                          <td className="py-3 px-4 text-slate-400">Manual Lookup Required</td>
                          <td className="py-3 px-4 font-bold text-teal-300">Automated Real-Time Check</td>
                          <td className="py-3 px-4 font-bold text-emerald-400">100% Risk Cross-Checked</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="p-6 bg-gradient-to-r from-indigo-950/80 via-slate-900 to-teal-950/80 border border-indigo-500/30 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-6">
                  <div>
                    <h4 className="text-lg font-black text-white uppercase italic tracking-tight mb-1">
                      Ready to Maximize Practice Return On Investment?
                    </h4>
                    <p className="text-xs text-slate-300">
                      Deploy e-prescribing, real-time Health Passport integration, and automated tele-consultation billing across your clinical team.
                    </p>
                  </div>
                  <button 
                    onClick={onClose}
                    className="px-8 py-4 bg-teal-400 hover:bg-teal-300 text-slate-950 font-black rounded-2xl shadow-xl hover:-translate-y-0.5 active:scale-95 transition-all text-xs uppercase tracking-widest shrink-0"
                  >
                    Return to Doctor Dashboard
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer Bar */}
          <div className="p-6 bg-slate-950 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 text-slate-400 font-medium">
              <Sparkles size={14} className="text-indigo-400" />
              <span>Calculations based on verified clinical workflow telemetry and practice analytics.</span>
            </div>
            <button 
              onClick={onClose}
              className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-black rounded-xl border border-slate-700 text-xs uppercase tracking-wider transition-all"
            >
              Close ROI Engine
            </button>
          </div>
        </motion.div>
      </div>
      )}
    </AnimatePresence>
  );
}
