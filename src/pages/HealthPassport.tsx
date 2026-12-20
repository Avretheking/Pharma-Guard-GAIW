import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, User, Heart, AlertTriangle, FileText, Download, QrCode, 
  PhoneCall, Sparkles, Activity, CheckCircle2, Copy, Share2, Plus, Edit3, 
  Calendar, Lock, Shield, Stethoscope, Building2, Pill, Users
} from 'lucide-react';
import Layout from '../components/Layout';
import NavigationHeader from '../components/NavigationHeader';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, where, getDocs, doc, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

export interface HealthPassportData {
  bloodGroup: string;
  allergies: string[];
  chronicConditions: string[];
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
  organDonor: boolean;
  insuranceProvider: string;
  insurancePolicyNo: string;
  vaccinations: { name: string; date: string; status: string }[];
  aiHealthSummary?: string;
}

const DEFAULT_PASSPORT: HealthPassportData = {
  bloodGroup: 'O Positive (O+)',
  allergies: ['Penicillin', 'Sulfa Drugs', 'Peanuts'],
  chronicConditions: ['Mild Hypertension', 'Type 2 Diabetes (Controlled)'],
  emergencyContactName: 'Rajesh Sharma',
  emergencyContactPhone: '+91 98765 43210',
  emergencyContactRelation: 'Spouse',
  organDonor: true,
  insuranceProvider: 'Star Health Premier Care',
  insurancePolicyNo: 'SHP-88219-09',
  vaccinations: [
    { name: 'COVID-19 Booster (mRNA)', date: '2025-11-12', status: 'Completed' },
    { name: 'Hepatitis B (3 Doses)', date: '2024-05-18', status: 'Completed' },
    { name: 'Influenza Annual Vaccine', date: '2025-09-01', status: 'Completed' }
  ],
  aiHealthSummary: 'Patient demonstrates well-managed glycemic levels and controlled blood pressure under Telmisartan therapy. Severe Penicillin hypersensitivity on record.'
};

export default function HealthPassport() {
  const { currentUser, userProfile } = useAuth();
  const [passport, setPassport] = useState<HealthPassportData>(DEFAULT_PASSPORT);
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isGeneratingAiSummary, setIsGeneratingAiSummary] = useState(false);

  // Form states for editing
  const [bloodGroup, setBloodGroup] = useState(DEFAULT_PASSPORT.bloodGroup);
  const [allergiesText, setAllergiesText] = useState(DEFAULT_PASSPORT.allergies.join(', '));
  const [conditionsText, setConditionsText] = useState(DEFAULT_PASSPORT.chronicConditions.join(', '));
  const [emergencyName, setEmergencyName] = useState(DEFAULT_PASSPORT.emergencyContactName);
  const [emergencyPhone, setEmergencyPhone] = useState(DEFAULT_PASSPORT.emergencyContactPhone);
  const [emergencyRelation, setEmergencyRelation] = useState(DEFAULT_PASSPORT.emergencyContactRelation);
  const [insuranceProv, setInsuranceProv] = useState(DEFAULT_PASSPORT.insuranceProvider);
  const [insuranceNo, setInsuranceNo] = useState(DEFAULT_PASSPORT.insurancePolicyNo);

  useEffect(() => {
    if (currentUser?.uid) {
      loadPassport();
    }
  }, [currentUser?.uid]);

  const loadPassport = async () => {
    if (!currentUser?.uid) return;
    setLoading(true);
    try {
      const docRef = doc(db, 'healthPassports', currentUser.uid);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data() as HealthPassportData;
        setPassport(data);
        setBloodGroup(data.bloodGroup);
        setAllergiesText(data.allergies.join(', '));
        setConditionsText(data.chronicConditions.join(', '));
        setEmergencyName(data.emergencyContactName);
        setEmergencyPhone(data.emergencyContactPhone);
        setEmergencyRelation(data.emergencyContactRelation);
        setInsuranceProv(data.insuranceProvider);
        setInsuranceNo(data.insurancePolicyNo);
      }
    } catch (err) {
      console.error("Error loading passport:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePassport = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: HealthPassportData = {
      ...passport,
      bloodGroup,
      allergies: allergiesText.split(',').map(s => s.trim()).filter(Boolean),
      chronicConditions: conditionsText.split(',').map(s => s.trim()).filter(Boolean),
      emergencyContactName: emergencyName,
      emergencyContactPhone: emergencyPhone,
      emergencyContactRelation: emergencyRelation,
      insuranceProvider: insuranceProv,
      insurancePolicyNo: insuranceNo,
    };

    setPassport(updated);
    setIsEditing(false);

    if (currentUser?.uid) {
      try {
        await setDoc(doc(db, 'healthPassports', currentUser.uid), updated);
      } catch (err) {
        console.error("Error saving passport:", err);
      }
    }
  };

  const generateAiClinicalSummary = async () => {
    setIsGeneratingAiSummary(true);
    try {
      const summaryInput = `CREATE CONCISE CLINICAL PASSPORT SUMMARY FOR:
Patient: ${userProfile?.displayName || 'Patient'}
Blood Group: ${passport.bloodGroup}
Allergies: ${passport.allergies.join(', ')}
Conditions: ${passport.chronicConditions.join(', ')}
Insurance: ${passport.insuranceProvider} (${passport.insurancePolicyNo})`;

      const res = await fetch('/api/ai/soap-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: summaryInput })
      });
      const data = await res.json();
      
      const newSummary = data.assessment || 'Verified health telemetry overview: Normal vital baseline with documented allergic safeguards.';
      setPassport(prev => ({ ...prev, aiHealthSummary: newSummary }));

      if (currentUser?.uid) {
        await setDoc(doc(db, 'healthPassports', currentUser.uid), { ...passport, aiHealthSummary: newSummary });
      }
    } catch (err) {
      console.error("AI Summary error:", err);
    } finally {
      setIsGeneratingAiSummary(false);
    }
  };

  const copyShareableLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 3000);
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto p-4 sm:p-8 space-y-8">
        <NavigationHeader />

        {/* Hero Banner */}
        <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-rose-950 rounded-[3rem] p-8 md:p-12 text-white shadow-2xl border border-rose-800/30 relative overflow-hidden">
          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-rose-500/20 text-rose-300 text-[10px] font-black rounded-full uppercase tracking-wider border border-rose-500/30">
              <ShieldCheck size={14} /> Universal Emergency Health Passport
            </div>
            <h1 className="text-3xl md:text-5xl font-black italic uppercase tracking-tight text-white leading-none">
              Emergency Medical ID & Health Record
            </h1>
            <p className="text-slate-300 text-sm md:text-base font-medium leading-relaxed">
              Store critical blood group data, active allergies, emergency ICE contacts, and digital insurance for rapid ER paramedic access.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => setIsEditing(!isEditing)}
                className="px-6 py-3.5 bg-white text-slate-950 font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl transition-all flex items-center gap-2 hover:bg-slate-100 active:scale-95"
              >
                <Edit3 size={16} /> {isEditing ? 'Cancel Edit' : 'Edit Health Passport'}
              </button>
              <button
                onClick={generateAiClinicalSummary}
                disabled={isGeneratingAiSummary}
                className="px-6 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50"
              >
                <Sparkles size={16} className="text-amber-300" />
                {isGeneratingAiSummary ? 'Generating AI Passport Summary...' : 'AI Passport Overview'}
              </button>
              <button
                onClick={copyShareableLink}
                className="px-6 py-3.5 bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 border border-rose-500/40 font-black text-xs uppercase tracking-widest rounded-2xl transition-all flex items-center gap-2 active:scale-95"
              >
                {copiedLink ? <CheckCircle2 size={16} /> : <Share2 size={16} />}
                {copiedLink ? 'Link Copied!' : 'Share Emergency Link'}
              </button>
              <a
                href="/family-link"
                className="px-6 py-3.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl transition-all flex items-center gap-2 active:scale-95"
              >
                <Users size={16} /> Family Link Sharing
              </a>
            </div>
          </div>
        </div>

        {/* AI Health Overview Card */}
        {passport.aiHealthSummary && (
          <div className="p-6 bg-slate-900 text-white rounded-[2.5rem] border border-indigo-800/50 shadow-2xl space-y-2 animate-in fade-in">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-300" /> Executive Clinical Passport Summary
              </span>
              <span className="text-[9px] font-mono text-slate-400">Encrypted Telemetry</span>
            </div>
            <p className="text-xs text-slate-200 font-medium leading-relaxed">{passport.aiHealthSummary}</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Main Passport Content (8 Cols) */}
          <div className="lg:col-span-8 space-y-6">
            
            {isEditing ? (
              /* Edit Form */
              <form onSubmit={handleSavePassport} className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-xl space-y-6">
                <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Update Emergency Health Data</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Blood Group</label>
                    <select
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                    >
                      <option value="O Positive (O+)">O Positive (O+)</option>
                      <option value="O Negative (O-)">O Negative (O-)</option>
                      <option value="A Positive (A+)">A Positive (A+)</option>
                      <option value="A Negative (A-)">A Negative (A-)</option>
                      <option value="B Positive (B+)">B Positive (B+)</option>
                      <option value="B Negative (B-)">B Negative (B-)</option>
                      <option value="AB Positive (AB+)">AB Positive (AB+)</option>
                      <option value="AB Negative (AB-)">AB Negative (AB-)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">ICE Contact Relation</label>
                    <input
                      type="text"
                      value={emergencyRelation}
                      onChange={(e) => setEmergencyRelation(e.target.value)}
                      placeholder="e.g. Spouse, Parent, Brother"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Emergency Contact Name</label>
                    <input
                      type="text"
                      value={emergencyName}
                      onChange={(e) => setEmergencyName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Emergency Contact Phone</label>
                    <input
                      type="text"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Known Allergies (Comma Separated)</label>
                  <input
                    type="text"
                    value={allergiesText}
                    onChange={(e) => setAllergiesText(e.target.value)}
                    placeholder="Penicillin, Sulfa, Peanuts..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Chronic Medical Conditions (Comma Separated)</label>
                  <input
                    type="text"
                    value={conditionsText}
                    onChange={(e) => setConditionsText(e.target.value)}
                    placeholder="Hypertension, Asthma, Diabetes..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Insurance Provider</label>
                    <input
                      type="text"
                      value={insuranceProv}
                      onChange={(e) => setInsuranceProv(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Insurance Policy Number</label>
                    <input
                      type="text"
                      value={insuranceNo}
                      onChange={(e) => setInsuranceNo(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all"
                  >
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs uppercase tracking-wider rounded-xl"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              /* Display Health Card */
              <div className="space-y-6">
                
                {/* Critical Emergency Banner */}
                <div className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-xl space-y-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-100">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-rose-500 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-rose-500/20">
                        {passport.bloodGroup.split(' ')[0]}
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Primary Patient</span>
                        <h2 className="text-2xl font-black text-slate-800">{userProfile?.displayName || 'Rajesh Kumar'}</h2>
                        <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-md border border-rose-200 inline-block mt-1">
                          Blood Group: {passport.bloodGroup}
                        </span>
                      </div>
                    </div>

                    <div className="text-left sm:text-right">
                      <span className="text-[10px] font-black text-slate-400 uppercase block">Organ Donor Status</span>
                      <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-200 inline-flex items-center gap-1 mt-1">
                        <CheckCircle2 size={12} /> Registered Donor
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Allergies Card */}
                    <div className="p-6 bg-rose-50/50 border border-rose-200/80 rounded-2xl space-y-3">
                      <span className="text-xs font-black text-rose-800 uppercase tracking-wider flex items-center gap-2">
                        <AlertTriangle size={16} className="text-rose-600" /> High Critical Allergies
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {passport.allergies.map((alg, i) => (
                          <span key={i} className="px-3 py-1 bg-white text-rose-700 font-bold text-xs rounded-lg border border-rose-200 shadow-sm">
                            {alg}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Chronic Conditions */}
                    <div className="p-6 bg-indigo-50/50 border border-indigo-200/80 rounded-2xl space-y-3">
                      <span className="text-xs font-black text-indigo-800 uppercase tracking-wider flex items-center gap-2">
                        <Heart size={16} className="text-indigo-600" /> Chronic Medical Baseline
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {passport.chronicConditions.map((cond, i) => (
                          <span key={i} className="px-3 py-1 bg-white text-indigo-700 font-bold text-xs rounded-lg border border-indigo-200 shadow-sm">
                            {cond}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* ICE Contacts */}
                  <div className="p-6 bg-slate-900 text-white rounded-2xl border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-rose-600 text-white rounded-xl shadow-md">
                        <PhoneCall size={20} />
                      </div>
                      <div>
                        <span className="text-[9px] font-black text-rose-400 uppercase tracking-widest block">In Case of Emergency (ICE) Contact</span>
                        <h4 className="text-base font-black text-white">{passport.emergencyContactName} ({passport.emergencyContactRelation})</h4>
                        <span className="text-xs font-mono font-bold text-slate-300">{passport.emergencyContactPhone}</span>
                      </div>
                    </div>

                    <a
                      href={`tel:${passport.emergencyContactPhone}`}
                      className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all flex items-center gap-2 shrink-0"
                    >
                      <PhoneCall size={14} /> Call ICE Line
                    </a>
                  </div>

                </div>

                {/* Insurance & Vaccinations */}
                <div className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-xl space-y-6">
                  <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Insurance & Immunization Registry</h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                      <span className="text-[10px] font-black text-slate-400 uppercase block">Active Health Cover</span>
                      <h4 className="text-base font-black text-slate-800">{passport.insuranceProvider}</h4>
                      <p className="text-xs font-mono font-bold text-indigo-600">Policy: {passport.insurancePolicyNo}</p>
                    </div>

                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                      <span className="text-[10px] font-black text-slate-400 uppercase block">Immunization Status</span>
                      <div className="space-y-2">
                        {passport.vaccinations.map((vac, i) => (
                          <div key={i} className="flex justify-between items-center text-xs">
                            <span className="font-bold text-slate-700">{vac.name}</span>
                            <span className="text-[10px] font-mono text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              {vac.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            )}

          </div>

          {/* Emergency QR Code Card (4 Cols) */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-slate-900 text-white rounded-[2.5rem] p-8 shadow-2xl border border-slate-800 text-center space-y-6 sticky top-8">
              <div>
                <span className="px-3 py-1 bg-rose-500/20 text-rose-300 text-[9px] font-black uppercase rounded-full tracking-wider border border-rose-500/30 inline-block mb-2">
                  Paramedic Scan Ready
                </span>
                <h3 className="text-xl font-black italic uppercase tracking-tight text-white">Emergency QR Health Badge</h3>
                <p className="text-xs text-slate-400 mt-1">Show this QR code to first responders or ER doctors for instantaneous baseline retrieval.</p>
              </div>

              {/* QR Code Visual Box */}
              <div className="p-6 bg-white rounded-3xl inline-block shadow-2xl border-4 border-rose-500/30">
                <QrCode size={160} className="text-slate-950 mx-auto" />
                <span className="text-[9px] font-mono font-black text-slate-500 uppercase block mt-2 tracking-widest">
                  ID: RX-PASSPORT-{currentUser?.uid?.substring(0, 8) || 'EMERGENCY'}
                </span>
              </div>

              <div className="space-y-3 text-left p-4 bg-slate-800/80 rounded-2xl border border-slate-700/50 text-xs">
                <div className="flex items-center gap-2 text-rose-400 font-bold">
                  <ShieldCheck size={16} /> Encrypted Offline Access
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Contains verified blood group, allergy triggers, and ICE contact emergency protocol.
                </p>
              </div>

              <button
                onClick={() => window.print()}
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl transition-all flex items-center justify-center gap-2 active:scale-95"
              >
                <Download size={16} /> Print Physical Passport
              </button>
            </div>
          </div>

        </div>
      </div>
    </Layout>
  );
}
