import React, { useState, useEffect } from 'react';
import { X, Settings, Check, RotateCcw, Sliders, Shield, AlertTriangle, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';

interface PMSConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave?: () => void;
}

export interface PMSConfig {
  lowStockThreshold: number;
  criticalExpiryDays: number;
  warningExpiryDays: number;
  enableAutoFefoDeduct: boolean;
  substitutionMinSavings: number;
  requireDualSignature: boolean;
}

export const DEFAULT_PMS_CONFIG: PMSConfig = {
  lowStockThreshold: 15,
  criticalExpiryDays: 30,
  warningExpiryDays: 90,
  enableAutoFefoDeduct: true,
  substitutionMinSavings: 25,
  requireDualSignature: false
};

export default function PMSConfigModal({ isOpen, onClose, onSave }: PMSConfigModalProps) {
  const [config, setConfig] = useState<PMSConfig>(DEFAULT_PMS_CONFIG);
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('pharma_pms_config_v1');
    if (saved) {
      try {
        setConfig(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse PMS configs:", e);
      }
    }
  }, [isOpen]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('pharma_pms_config_v1', JSON.stringify(config));
    setIsSaved(true);
    setTimeout(() => {
      setIsSaved(false);
      onSave?.();
      onClose();
    }, 1000);
  };

  const handleReset = () => {
    if (window.confirm("Restore standard PMS clinical configuration defaults?")) {
      setConfig(DEFAULT_PMS_CONFIG);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-white/20 dark:border-slate-800 w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-6 py-5 bg-gradient-to-r from-amber-500 to-amber-600 text-white flex justify-between items-center relative overflow-hidden">
          <div className="absolute right-[-10%] top-[-30%] opacity-10 pointer-events-none">
            <Settings size={150} />
          </div>
          <div className="flex items-center gap-2 relative z-10">
            <div className="p-2 bg-white/20 rounded-xl">
              <Sliders size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">PMS Feature Configuration</h2>
              <p className="text-[10px] text-amber-100 font-bold uppercase tracking-widest mt-0.5">Customize Pharmacy Control Protocols</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-full transition-colors relative z-10">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-6 overflow-y-auto max-h-[80vh] custom-scrollbar">
          {/* Section 1: Expiry Alerts */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-amber-600 uppercase tracking-widest flex items-center gap-2">
              <AlertTriangle size={14} /> Expiry Telemetry (FEFO Matrix)
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Critical Threshold</label>
                <div className="flex items-center gap-2 mt-1">
                  <input 
                    type="number" 
                    min={5} 
                    max={120} 
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-sm font-bold focus:ring-1 focus:ring-amber-500 outline-none"
                    value={config.criticalExpiryDays}
                    onChange={e => setConfig({ ...config, criticalExpiryDays: parseInt(e.target.value) || 30 })}
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-400 font-bold">Days</span>
                </div>
              </div>
              <div className="space-y-1 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Warning Threshold</label>
                <div className="flex items-center gap-2 mt-1">
                  <input 
                    type="number" 
                    min={15} 
                    max={360} 
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-sm font-bold focus:ring-1 focus:ring-amber-500 outline-none"
                    value={config.warningExpiryDays}
                    onChange={e => setConfig({ ...config, warningExpiryDays: parseInt(e.target.value) || 90 })}
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-400 font-bold">Days</span>
                </div>
              </div>
            </div>
            <p className="text-[10px] text-slate-400 leading-normal">
              System classifies stocks under specified thresholds into Expiry warning categories and sorts them for prioritised FEFO dispensation rules.
            </p>
          </div>

          <hr className="border-slate-100 dark:border-slate-800" />

          {/* Section 2: Stock Allocation & Dispensing */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-amber-600 uppercase tracking-widest flex items-center gap-2">
              <Shield size={14} /> Dispensation & Security Parameters
            </h3>
            
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
              <div className="max-w-[75%]">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Auto FEFO Deduction</p>
                <p className="text-[10px] text-slate-400 leading-normal mt-0.5">Dispensation auto-deducts medical stock from earliest expiring batches matching chemical ingredients.</p>
              </div>
              <button 
                type="button"
                onClick={() => setConfig({ ...config, enableAutoFefoDeduct: !config.enableAutoFefoDeduct })}
                className={`w-12 h-6 rounded-full p-1 transition-colors duration-300 ${config.enableAutoFefoDeduct ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'}`}
              >
                <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-300 ${config.enableAutoFefoDeduct ? 'translate-x-6' : 'translate-x-0'}`}></div>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Low Stock Warn Cap</label>
                <div className="flex items-center gap-2 mt-1">
                  <input 
                    type="number" 
                    min={1} 
                    max={200} 
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-sm font-bold focus:ring-1 focus:ring-amber-500 outline-none"
                    value={config.lowStockThreshold}
                    onChange={e => setConfig({ ...config, lowStockThreshold: parseInt(e.target.value) || 15 })}
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-400 font-bold">Units</span>
                </div>
              </div>

              <div className="space-y-1 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Min Saving for Rx Sub</label>
                <div className="flex items-center gap-2 mt-1">
                  <input 
                    type="number" 
                    min={5} 
                    max={75} 
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-sm font-bold focus:ring-1 focus:ring-amber-500 outline-none"
                    value={config.substitutionMinSavings}
                    onChange={e => setConfig({ ...config, substitutionMinSavings: parseInt(e.target.value) || 25 })}
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-400 font-bold">%</span>
                </div>
              </div>
            </div>
          </div>

          <hr className="border-slate-100 dark:border-slate-800" />

          {/* Actions Column */}
          <div className="flex items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="text-xs text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5 hover:text-amber-600 transition-colors"
            >
              <RotateCcw size={14} /> Restore Defaults
            </button>
            
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-3 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-2xl text-xs font-black uppercase tracking-widest transition-all"
              >
                Cancel
              </button>
              
              <button
                type="submit"
                disabled={isSaved}
                className={`px-6 py-3 rounded-2xl text-white text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-lg transition-all active:scale-95 ${
                  isSaved ? 'bg-emerald-500 shadow-emerald-500/20' : 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                }`}
              >
                {isSaved ? (
                  <>
                    <Check size={16} /> Saved!
                  </>
                ) : (
                  <>
                    <Check size={16} /> Save Changes
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
