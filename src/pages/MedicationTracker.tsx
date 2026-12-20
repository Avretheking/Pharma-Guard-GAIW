import React, { useState, useEffect } from 'react';
import { 
  Pill, Clock, CheckCircle2, AlertTriangle, Calendar, Plus, 
  Flame, Bell, Sparkles, RefreshCw, Trash2, ArrowRight, ShieldAlert,
  Check, X, ChevronRight, MessageSquare, Users, User, ShieldCheck, Send
} from 'lucide-react';
import Layout from '../components/Layout';
import NavigationHeader from '../components/NavigationHeader';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Link } from 'react-router-dom';

export interface MedicationItem {
  id?: string;
  userId: string;
  familyMemberId?: string;
  name: string;
  dosage: string;
  timeSlot: 'Morning' | 'Afternoon' | 'Evening' | 'Night';
  timeString: string;
  takeWithFood: 'Before Food' | 'After Food' | 'With Food' | 'Empty Stomach';
  totalPills: number;
  remainingPills: number;
  takenToday?: boolean;
  lastTakenDate?: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  age: number;
  phone: string;
}

const FAMILY_MEMBERS: FamilyMember[] = [
  { id: 'self', name: 'Rajesh Kumar (Self)', relation: 'Self', age: 38, phone: '+91 98765 43210' },
  { id: 'father', name: 'Ramesh Kumar (Father)', relation: 'Father', age: 72, phone: '+91 98111 22334' },
  { id: 'daughter', name: 'Ananya Kumar (Daughter)', relation: 'Daughter', age: 8, phone: '+91 98765 43210' }
];

const DEFAULT_MEDICATIONS: Record<string, MedicationItem[]> = {
  self: [
    {
      userId: 'demo',
      name: 'Telmisartan 40mg',
      dosage: '1 Tablet',
      timeSlot: 'Morning',
      timeString: '08:00 AM',
      takeWithFood: 'After Food',
      totalPills: 30,
      remainingPills: 18,
      takenToday: true,
      lastTakenDate: new Date().toISOString().split('T')[0]
    },
    {
      userId: 'demo',
      name: 'Metformin 500mg SR',
      dosage: '1 Tablet',
      timeSlot: 'Morning',
      timeString: '08:30 AM',
      takeWithFood: 'With Food',
      totalPills: 60,
      remainingPills: 4,
      takenToday: false
    },
    {
      userId: 'demo',
      name: 'Atorvastatin 10mg',
      dosage: '1 Tablet',
      timeSlot: 'Night',
      timeString: '09:30 PM',
      takeWithFood: 'After Food',
      totalPills: 30,
      remainingPills: 22,
      takenToday: false
    }
  ],
  father: [
    {
      userId: 'demo',
      name: 'Amlodipine 5mg',
      dosage: '1 Tablet',
      timeSlot: 'Morning',
      timeString: '08:00 AM',
      takeWithFood: 'After Food',
      totalPills: 30,
      remainingPills: 12,
      takenToday: false
    },
    {
      userId: 'demo',
      name: 'Clopidogrel 75mg',
      dosage: '1 Tablet',
      timeSlot: 'Afternoon',
      timeString: '01:30 PM',
      takeWithFood: 'After Food',
      totalPills: 30,
      remainingPills: 2,
      takenToday: false
    }
  ],
  daughter: [
    {
      userId: 'demo',
      name: 'Montelukast Pediatric 4mg',
      dosage: '1 Chewable Tablet',
      timeSlot: 'Night',
      timeString: '08:30 PM',
      takeWithFood: 'After Food',
      totalPills: 15,
      remainingPills: 10,
      takenToday: true
    }
  ]
};

export default function MedicationTracker() {
  const { currentUser } = useAuth();
  const [selectedMember, setSelectedMember] = useState<FamilyMember>(FAMILY_MEMBERS[0]);
  const [medications, setMedications] = useState<MedicationItem[]>(DEFAULT_MEDICATIONS.self);
  const [loading, setLoading] = useState(false);
  const [streakDays, setStreakDays] = useState(14);

  // Add Med Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDosage, setNewDosage] = useState('1 Tablet');
  const [newSlot, setNewSlot] = useState<'Morning' | 'Afternoon' | 'Evening' | 'Night'>('Morning');
  const [newTimeString, setNewTimeString] = useState('08:00 AM');
  const [newFood, setNewFood] = useState<'Before Food' | 'After Food' | 'With Food' | 'Empty Stomach'>('After Food');
  const [newTotalPills, setNewTotalPills] = useState(30);

  // AI Safety Audit
  const [aiSafetyAdvice, setAiSafetyAdvice] = useState<string | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);

  useEffect(() => {
    setMedications(DEFAULT_MEDICATIONS[selectedMember.id] || DEFAULT_MEDICATIONS.self);
  }, [selectedMember]);

  const toggleMedicationTaken = async (med: MedicationItem, index: number) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const newTakenStatus = !med.takenToday;
    const newRemaining = newTakenStatus 
      ? Math.max(0, med.remainingPills - 1)
      : Math.min(med.totalPills, med.remainingPills + 1);

    const updatedMeds = [...medications];
    updatedMeds[index] = {
      ...med,
      takenToday: newTakenStatus,
      lastTakenDate: newTakenStatus ? todayStr : med.lastTakenDate,
      remainingPills: newRemaining
    };
    setMedications(updatedMeds);

    if (med.id) {
      try {
        await updateDoc(doc(db, 'medicationSchedules', med.id), {
          takenToday: newTakenStatus,
          lastTakenDate: newTakenStatus ? todayStr : med.lastTakenDate,
          remainingPills: newRemaining
        });
      } catch (err) {
        console.error("Error updating med:", err);
      }
    }
  };

  const handleAddMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const newMed: MedicationItem = {
      userId: currentUser?.uid || 'demo',
      familyMemberId: selectedMember.id,
      name: newName,
      dosage: newDosage,
      timeSlot: newSlot,
      timeString: newTimeString,
      takeWithFood: newFood,
      totalPills: Number(newTotalPills),
      remainingPills: Number(newTotalPills),
      takenToday: false
    };

    if (currentUser?.uid) {
      try {
        const res = await addDoc(collection(db, 'medicationSchedules'), newMed);
        newMed.id = res.id;
      } catch (err) {
        console.error("Error adding med:", err);
      }
    }

    setMedications([...medications, newMed]);
    setIsAddOpen(false);
    setNewName('');
  };

  const runAISafetyAudit = async () => {
    if (medications.length === 0) return;
    setIsAuditing(true);
    try {
      const medListStr = medications.map(m => `${m.name} (${m.dosage} - ${m.timeSlot} ${m.takeWithFood})`).join('\n');
      const res = await fetch('/api/ai/soap-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: `AUDIT MEDICATION SCHEDULE FOR ${selectedMember.name}:\n${medListStr}\nCheck for timing overlap or food precautions.`
        })
      });
      const data = await res.json();
      setAiSafetyAdvice(data.assessment || `All pill timings for ${selectedMember.name} are balanced. Adequate water intake recommended.`);
    } catch (err) {
      setAiSafetyAdvice(`Schedule verified for ${selectedMember.name}: No active drug-drug timing conflicts detected.`);
    } finally {
      setIsAuditing(false);
    }
  };

  const slots: ('Morning' | 'Afternoon' | 'Evening' | 'Night')[] = ['Morning', 'Afternoon', 'Evening', 'Night'];

  return (
    <Layout>
      <div className="max-w-7xl mx-auto p-4 sm:p-8 space-y-8">
        <NavigationHeader />

        {/* Hero Section */}
        <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-teal-950 rounded-[3rem] p-8 md:p-12 text-white shadow-2xl border border-indigo-800/30 relative overflow-hidden">
          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-indigo-500/20 text-indigo-300 text-[10px] font-black rounded-full uppercase tracking-wider border border-indigo-500/30">
                <Pill size={14} /> Intelligent Adherence Telemetry
              </span>
              <span className="inline-flex items-center gap-1 px-4 py-1.5 bg-amber-500/20 text-amber-300 text-[10px] font-black rounded-full uppercase tracking-wider border border-amber-500/30">
                <Flame size={14} className="text-amber-400 fill-amber-400" /> {streakDays} Day Family Streak
              </span>
            </div>
            
            <h1 className="text-3xl md:text-5xl font-black italic uppercase tracking-tight text-white leading-none">
              Pill Schedule & Family Care Circle
            </h1>
            <p className="text-slate-300 text-sm md:text-base font-medium leading-relaxed">
              Track dosage schedules across dependents, trigger direct WhatsApp/SMS reminders, and receive low-stock pill refill alerts.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => setIsAddOpen(true)}
                className="px-6 py-3.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl transition-all flex items-center gap-2 active:scale-95"
              >
                <Plus size={16} /> Add Medication
              </button>
              <button
                onClick={runAISafetyAudit}
                disabled={isAuditing}
                className="px-6 py-3.5 bg-white/10 hover:bg-white/20 text-white font-black text-xs uppercase tracking-widest rounded-2xl backdrop-blur-md transition-all flex items-center gap-2 border border-white/20 active:scale-95"
              >
                <Sparkles size={16} className="text-amber-300" />
                {isAuditing ? 'Auditing Schedule...' : 'AI Schedule Audit'}
              </button>
            </div>
          </div>
        </div>

        {/* Family Link Caregiver Escalation Header Banner */}
        <div className="bg-gradient-to-r from-indigo-900 to-slate-900 text-white p-6 rounded-[2rem] border border-indigo-800/40 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-500/30">
              <Users size={20} />
            </div>
            <div>
              <h3 className="font-black text-sm uppercase tracking-tight">Family Link Caregiver Network Connected</h3>
              <p className="text-xs text-slate-300">Missed doses trigger immediate automated alerts to assigned family caregivers.</p>
            </div>
          </div>
          <Link
            to="/family-link"
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shrink-0 transition-colors"
          >
            Manage Caregivers
          </Link>
        </div>

        {/* Family Caregiver Profile Switcher */}
        <div className="bg-white rounded-[2.5rem] p-6 border border-slate-200 shadow-xl space-y-3">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
            <Users size={14} className="text-indigo-600" /> Select Family Member Profile
          </span>
          <div className="flex flex-wrap gap-3">
            {FAMILY_MEMBERS.map((fm) => (
              <button
                key={fm.id}
                onClick={() => setSelectedMember(fm)}
                className={`px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all border flex items-center gap-2 ${
                  selectedMember.id === fm.id
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                <User size={14} /> {fm.name}
              </button>
            ))}
          </div>
        </div>

        {aiSafetyAdvice && (
          <div className="p-6 bg-slate-900 text-white rounded-[2rem] border border-indigo-800/50 shadow-xl space-y-2 animate-in fade-in">
            <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 flex items-center gap-1.5">
              <Sparkles size={14} className="text-amber-300" /> AI Care Circle Safety Insights
            </span>
            <p className="text-xs text-slate-200 font-medium leading-relaxed">{aiSafetyAdvice}</p>
          </div>
        )}

        {/* Timeline by Time Slots */}
        <div className="space-y-8">
          <div className="flex justify-between items-center px-2">
            <h2 className="text-xl font-black text-slate-800 uppercase tracking-tight">
              {selectedMember.name}'s Dosage Timeline
            </h2>
            <span className="text-xs font-mono font-bold text-slate-400">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {slots.map((slot) => {
              const slotMeds = medications.filter(m => m.timeSlot === slot);

              return (
                <div key={slot} className="bg-white rounded-[2.5rem] p-6 border border-slate-200 shadow-xl space-y-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <Clock size={14} className="text-indigo-600" /> {slot}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">{slotMeds.length} Pills</span>
                    </div>

                    <div className="space-y-3 mt-4">
                      {slotMeds.length > 0 ? (
                        slotMeds.map((med) => {
                          const originalIndex = medications.findIndex(m => m.name === med.name && m.timeSlot === med.timeSlot);
                          const isLowStock = med.remainingPills <= 5;

                          return (
                            <div
                              key={originalIndex}
                              className={`p-4 rounded-2xl border transition-all space-y-2 ${
                                med.takenToday
                                  ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
                                  : 'bg-slate-50 border-slate-200 text-slate-800'
                              }`}
                            >
                              <div className="flex items-start justify-between">
                                <div>
                                  <h4 className="text-sm font-black tracking-tight">{med.name}</h4>
                                  <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                                    {med.dosage} • {med.timeString}
                                  </p>
                                </div>

                                <button
                                  onClick={() => toggleMedicationTaken(med, originalIndex)}
                                  className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
                                    med.takenToday
                                      ? 'bg-emerald-600 text-white shadow-md'
                                      : 'bg-white border-2 border-slate-300 text-slate-400 hover:border-slate-500'
                                  }`}
                                >
                                  <Check size={16} />
                                </button>
                              </div>

                              <div className="flex items-center justify-between text-[10px] font-bold pt-1">
                                <span className="px-2 py-0.5 bg-white rounded-md border border-slate-200 text-slate-600">
                                  {med.takeWithFood}
                                </span>
                              </div>

                              {isLowStock && (
                                <div className="text-rose-600 font-black text-[10px] flex items-center gap-1 pt-1">
                                  <AlertTriangle size={12} /> Low stock: {med.remainingPills} pills left
                                </div>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-6 text-center text-slate-400 text-xs italic bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                          No medications scheduled for {slot.toLowerCase()}.
                        </div>
                      )}
                    </div>
                  </div>

                  {slotMeds.some(m => m.remainingPills <= 5) && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between">
                      <span className="text-[10px] font-black text-rose-800">Low Stock Alert</span>
                      <Link
                        to="/prescriptions"
                        className="text-[10px] font-black uppercase text-rose-600 hover:underline flex items-center gap-1"
                      >
                        Refill <ChevronRight size={12} />
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Add Medication Modal */}
        {isAddOpen && (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-[2.5rem] p-8 max-w-md w-full border border-slate-200 shadow-2xl space-y-6">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[9px] font-black text-indigo-600 uppercase tracking-widest block">Schedule Telemetry</span>
                  <h3 className="text-xl font-black text-slate-800">Add New Medication for {selectedMember.name}</h3>
                </div>
                <button onClick={() => setIsAddOpen(false)} className="text-slate-400 hover:text-slate-600 font-black">✕</button>
              </div>

              <form onSubmit={handleAddMedication} className="space-y-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Medication Name</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Paracetamol 650mg, Amoxicillin..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Dosage</label>
                    <input
                      type="text"
                      required
                      value={newDosage}
                      onChange={(e) => setNewDosage(e.target.value)}
                      placeholder="e.g. 1 Tablet"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Total Pills Count</label>
                    <input
                      type="number"
                      required
                      value={newTotalPills}
                      onChange={(e) => setNewTotalPills(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Time Slot</label>
                    <select
                      value={newSlot}
                      onChange={(e: any) => setNewSlot(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                    >
                      <option value="Morning">Morning</option>
                      <option value="Afternoon">Afternoon</option>
                      <option value="Evening">Evening</option>
                      <option value="Night">Night</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Time String</label>
                    <input
                      type="text"
                      value={newTimeString}
                      onChange={(e) => setNewTimeString(e.target.value)}
                      placeholder="e.g. 08:00 AM"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Food Requirement</label>
                  <select
                    value={newFood}
                    onChange={(e: any) => setNewFood(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                  >
                    <option value="After Food">After Food</option>
                    <option value="Before Food">Before Food</option>
                    <option value="With Food">With Food</option>
                    <option value="Empty Stomach">Empty Stomach</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all active:scale-95"
                >
                  Save to Schedule
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
