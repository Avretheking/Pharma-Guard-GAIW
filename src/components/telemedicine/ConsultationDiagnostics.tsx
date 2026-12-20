import React from 'react';
import { Activity, SignalLow, Zap, AlertTriangle } from 'lucide-react';

export default function ConsultationDiagnostics() {
  return (
    <div className="bg-white rounded-3xl p-8 shadow-2xl max-w-sm w-full mx-4">
      <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-slate-800">
        <Activity className="text-indigo-600" /> WebRTC Diagnostics
      </h3>
      <div className="space-y-4">
        <div className="bg-slate-50 p-4 rounded-xl">
          <p className="text-xs font-bold text-slate-500 uppercase">ICE State</p>
          <p className="font-mono text-sm">Checking...</p>
        </div>
        <div className="bg-slate-50 p-4 rounded-xl">
          <p className="text-xs font-bold text-slate-500 uppercase">Signaling State</p>
          <p className="font-mono text-sm">Stable</p>
        </div>
      </div>
      <button className="w-full mt-6 py-3 bg-indigo-600 text-white font-bold rounded-xl active:scale-95 transition-all">
        Run Deep Scan
      </button>
    </div>
  );
}
