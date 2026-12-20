import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import NavigationHeader from '../components/NavigationHeader';
import { AlertTriangle, Activity, Thermometer, Clock, ArrowRight, Loader2, Info, ShieldAlert, HeartPulse, Hospital, CheckCircle2, User, TrendingUp } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { appCache } from '../utils/appCache';

export default function SymptomChecker() {
  const { patientData } = useAuth();
  
  const [symptoms, setSymptoms] = useState('');
  const [duration, setDuration] = useState('');
  const [severity, setSeverity] = useState('5');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [triageResult, setTriageResult] = useState<any>(null);

  // Mock historical severity data
  const [severityHistory, setSeverityHistory] = useState([
    { date: 'May 10', severity: 3 },
    { date: 'May 14', severity: 6 },
    { date: 'May 18', severity: 4 },
    { date: 'May 20', severity: 8 },
  ]);

  const handleAnalyze = async () => {
    if (!symptoms || !duration) {
      alert('Please describe your symptoms and their duration.');
      return;
    }

    const cacheKey = `triage_${symptoms.toLowerCase().trim()}_${duration.toLowerCase().trim()}_${severity}`;
    const cachedResult = appCache.get(cacheKey);

    if (cachedResult) {
      setTriageResult(cachedResult);
      const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      setSeverityHistory(prev => [...prev, { date: today, severity: parseInt(severity) }]);
      return;
    }

    setIsAnalyzing(true);
    setTriageResult(null);

    try {
      const res = await fetch('/api/triage/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptoms,
          patientProfile: patientData,
          duration,
          severity
        })
      });

      const data = await res.json();
      if (data.triage) {
        appCache.set(cacheKey, data.triage);
        setTriageResult(data.triage);
        
        // Append current severity to historical data to show real-time progression
        const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        setSeverityHistory(prev => [...prev, { date: today, severity: parseInt(severity) }]);
      } else {
        throw new Error('Triage Engine failed to process context');
      }
    } catch (err) {
      console.error(err);
      alert('Triage Analysis Failed. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getUrgencyColor = (level: string) => {
    switch(level?.toUpperCase()) {
      case 'CRITICAL': return 'bg-rose-600 text-white shadow-rose-600/30';
      case 'HIGH': return 'bg-orange-500 text-white shadow-orange-500/30';
      case 'MEDIUM': return 'bg-amber-400 text-slate-900 shadow-amber-400/30';
      case 'LOW': return 'bg-teal-500 text-white shadow-teal-500/30';
      default: return 'bg-slate-500 text-white shadow-slate-500/30';
    }
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto relative z-10">
        <NavigationHeader />

        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-600/20 mx-auto mb-4">
            <Activity size={32} />
          </div>
          <h1 className="text-3xl font-bold text-slate-800 mb-2 tracking-tight">AI Clinical Triage</h1>
          <p className="text-slate-600">Describe your symptoms to receive an immediate AI-driven health assessment.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Input Section */}
          <div className="bg-white/70 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2rem] p-8 flex flex-col h-full">
            <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-3">
              <Thermometer className="text-blue-600" size={24} /> Symptom Details
            </h2>
            
            <div className="space-y-6 flex-1">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2 block mb-2">What are you experiencing?</label>
                <textarea 
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder="e.g. I have a severe headache on the right side of my head, sensitivity to light, and slight nausea..."
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 outline-none transition-all font-medium h-32 resize-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2 block mb-2">How long has this been happening?</label>
                <input 
                  type="text" 
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="e.g. 2 days"
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 outline-none transition-all font-medium"
                />
              </div>

              <div>
                <div className="flex justify-between items-end mb-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Pain / Severity Level</label>
                  <span className="text-xl font-black text-blue-600">{severity}/10</span>
                </div>
                <input 
                  type="range" 
                  min="1" max="10" 
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  className="w-full accent-blue-600"
                />
                <div className="flex justify-between mt-1 text-[9px] text-slate-400 font-bold uppercase">
                  <span>Mild</span>
                  <span>Unbearable</span>
                </div>
              </div>
            </div>

            <button 
              onClick={handleAnalyze}
              disabled={isAnalyzing || !symptoms.trim()}
              className="mt-8 w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-blue-600/20 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 uppercase tracking-widest text-xs"
            >
              {isAnalyzing ? <><Loader2 size={18} className="animate-spin" /> Processing Matrix...</> : 'Initiate Triage Analysis'}
            </button>
          </div>

          {/* Results Section */}
          <div className="bg-slate-900 border border-slate-800 shadow-2xl rounded-[2rem] p-8 flex flex-col h-full relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl point-events-none" />
            
            <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-3 relative z-10">
              <HeartPulse className="text-blue-400" size={24} /> Engine Assessment
            </h2>

            {!triageResult && !isAnalyzing && (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 relative z-10">
                <ShieldAlert size={48} className="mb-4 opacity-20" />
                <p className="font-medium text-sm">Awaiting clinical input parameters.</p>
              </div>
            )}

            {isAnalyzing && (
              <div className="flex-1 flex flex-col items-center justify-center text-blue-400 relative z-10">
                <Loader2 size={48} className="animate-spin mb-4" />
                <p className="font-bold tracking-widest uppercase text-xs animate-pulse">Running Neural Diagnostics</p>
              </div>
            )}

            {triageResult && !isAnalyzing && (
              <AnimatePresence>
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex-1 flex flex-col relative z-10 space-y-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Urgency Level</span>
                    <span className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-[0.2em] shadow-lg ${getUrgencyColor(triageResult.urgencyLevel)}`}>
                      {triageResult.urgencyLevel}
                    </span>
                  </div>

                  <div className="bg-slate-800/50 p-5 rounded-2xl border border-slate-700/50">
                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-400 mb-2 flex items-center gap-2">
                       Immediate Action Directive
                    </p>
                    <p className="text-white text-sm leading-relaxed font-medium">
                      {triageResult.immediateAction}
                    </p>
                  </div>

                  <div className="bg-slate-800/50 p-5 rounded-2xl border border-slate-700/50">
                    <p className="text-[10px] font-black uppercase tracking-widest text-rose-400 mb-2">
                       Possible Correlates
                    </p>
                    <ul className="text-slate-200 text-sm space-y-1 font-medium list-disc ml-4">
                      {triageResult.possibleCauses?.map((cause: string, i: number) => (
                        <li key={i}>{cause}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-slate-800/50 p-5 rounded-2xl border border-slate-700/50 flex-1">
                     <p className="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-2 flex items-center gap-2">
                       <Info size={14} /> Medical Insight
                     </p>
                     <p className="text-slate-300 text-sm leading-relaxed">
                       {triageResult.triageRecommendation}
                     </p>
                  </div>

                  {triageResult.urgencyLevel === 'CRITICAL' || triageResult.urgencyLevel === 'HIGH' ? (
                     <Link to="/emergency" className="bg-rose-600 hover:bg-rose-700 text-white font-black py-4 rounded-xl shadow-lg shadow-rose-600/20 active:scale-[0.98] transition-all text-center flex justify-center items-center gap-2 uppercase tracking-widest text-xs">
                        <Hospital size={16} /> Open Emergency Hub
                     </Link>
                  ) : (
                     <Link to="/telemedicine" className="bg-indigo-600 hover:bg-indigo-700 text-white font-black py-4 rounded-xl shadow-lg shadow-indigo-600/20 active:scale-[0.98] transition-all text-center flex justify-center items-center gap-2 uppercase tracking-widest text-xs">
                        <User size={16} /> Schedule Consult
                     </Link>
                  )}

                  <p className="text-[8px] text-slate-500 uppercase tracking-widest text-center">
                    **AI Analysis generated by PharmaSarr Matrix framework. Do not replace professional judgment.**
                  </p>
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </div>

        {/* Historical Severity Chart */}
        <div className="mt-8 bg-white/70 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2rem] p-8">
           <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-3">
             <TrendingUp className="text-blue-600" size={24} /> Symptom Progression Tracker
           </h2>
           <p className="text-sm text-slate-500 mb-8 font-medium">Track the chronological severity of your reported symptoms to help physicians assess your trajectory.</p>
           
           <div className="h-72 w-full">
             <ResponsiveContainer width="100%" height="100%">
                <LineChart data={severityHistory} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} dy={10} />
                  <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }}
                    labelStyle={{ fontWeight: 'bold', color: '#1e293b', marginBottom: '8px' }}
                    itemStyle={{ color: '#2563eb', fontWeight: 'bold' }}
                    formatter={(value: any) => [`${value} / 10`, 'Severity']}
                  />
                  <Line type="monotone" dataKey="severity" stroke="#2563eb" strokeWidth={4} dot={{ r: 6, fill: '#2563eb', strokeWidth: 2, stroke: '#ffffff' }} activeDot={{ r: 8, strokeWidth: 2, stroke: '#ffffff' }} animationDuration={1000} />
                </LineChart>
             </ResponsiveContainer>
           </div>
        </div>

      </div>
    </Layout>
  );
}
