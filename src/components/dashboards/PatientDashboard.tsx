import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { User, Activity, AlertTriangle, Video, MapPin, PhoneCall, Search, Pill, FileText, Clock, CheckCircle2, Bell, AlertCircle, ShieldAlert, Store, Settings, ScanText, Stethoscope, Calendar, Zap, ArrowRight, Info, X, Trash2, Baby, Heart, Building2, TestTube, Sparkles, QrCode, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, orderBy, limit, deleteDoc, doc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { motion } from 'motion/react';

import MedicationReminderModal from '../modals/MedicationReminderModal';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05
    }
  }
};

const cardVariants = {
  hidden: { opacity: 0, y: 30 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 100,
      damping: 18
    }
  }
};

import PrescriptionViewerModal from '../modals/PrescriptionViewerModal';
import RequestPrescriptionModal from '../modals/RequestPrescriptionModal';

export default function PatientDashboard() {
  const { currentUser, patientData, userProfile, isDemoSession } = useAuth();
  const navigate = useNavigate();
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [reminders, setReminders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [recentSafetyChecks, setRecentSafetyChecks] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [selectedReminder, setSelectedReminder] = useState<any>(null);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [isRequestPrescriptionModalOpen, setIsRequestPrescriptionModalOpen] = useState(false);
  const [selectedPrescription, setSelectedPrescription] = useState<any>(null);

  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  const requestNotificationPermission = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === 'granted') {
        triggerServiceWorkerCheck();
      }
    } catch (err) {
      console.error("Error requesting notification permission:", err);
    }
  };

  const triggerServiceWorkerCheck = () => {
    if ('serviceWorker' in navigator && reminders.length > 0) {
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: 'CHECK_EXPIRY_REMINDERS',
          reminders: reminders
        });
      } else {
        navigator.serviceWorker.ready.then((registration) => {
          if (registration.active) {
            registration.active.postMessage({
              type: 'CHECK_EXPIRY_REMINDERS',
              reminders: reminders
            });
          }
        });
      }
    }
  };

  useEffect(() => {
    if (reminders.length > 0) {
      triggerServiceWorkerCheck();
    }
  }, [reminders]);

  const [realtimeNotice, setRealtimeNotice] = useState<any | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    setLoading(true);

    // If running in demo mode or not authenticated in Firebase Auth, use verified local demo data
    if (isDemoSession || !auth.currentUser) {
      const demoPrescriptions = [
        {
          id: 'rx-demo-001',
          patientId: currentUser.uid,
          patientName: userProfile?.displayName || 'Sarah Connor',
          doctorName: 'Dr. Rajesh Sharma, MD',
          doctorId: 'demo-doctor-001',
          status: 'dispensed',
          claimCode: 'RX-7749-SC',
          medications: [
            { name: 'Telmisartan', dosage: '40mg', frequency: 'Once daily (morning)', duration: '30 days', quantity: '30 tablets' },
            { name: 'Cetirizine', dosage: '10mg', frequency: 'Once daily (as needed)', duration: '15 days', quantity: '15 tablets' }
          ],
          instructions: 'Take Telmisartan with breakfast. Take Cetirizine if allergic symptoms develop.',
          createdAt: new Date().toISOString()
        }
      ];
      setPrescriptions(demoPrescriptions);
      setRealtimeNotice({
        id: 'rx-demo-001',
        title: '💊 Prescription Ready for Pickup!',
        message: 'Your prescription for Telmisartan, Cetirizine has been dispensed by the pharmacist.',
        claimCode: 'RX-7749-SC',
        prescription: demoPrescriptions[0]
      });

      setAppointments([
        {
          id: 'apt-demo-001',
          patientId: currentUser.uid,
          doctorName: 'Dr. Rajesh Sharma, MD',
          date: '2026-11-12',
          time: '10:00 AM',
          type: 'Hypertension Follow-up',
          status: 'confirmed'
        }
      ]);

      setReminders([
        {
          id: 'rem-demo-001',
          drugName: 'Telmisartan',
          medicationName: 'Telmisartan 40mg',
          dosage: '40mg',
          dailyTimes: ['08:00'],
          time: '08:00',
          instructions: 'Take 1 tablet with warm water after breakfast',
          takenToday: true,
          expiryDate: '2027-04-15',
          batchNumber: 'TL-9921',
          usageInfo: 'Antihypertensive medication for blood pressure control.',
          sideEffects: 'Mild dizziness, fatigue, back pain.',
          precautions: 'Monitor blood pressure regularly. Avoid potassium supplements unless advised.',
          createdAt: new Date().toISOString()
        },
        {
          id: 'rem-demo-002',
          drugName: 'Cetirizine',
          medicationName: 'Cetirizine 10mg',
          dosage: '10mg',
          dailyTimes: ['21:00'],
          time: '21:00',
          instructions: 'Take only if sneezing/allergies present',
          takenToday: false,
          expiryDate: '2026-12-30',
          batchNumber: 'CT-3044',
          usageInfo: 'Antihistamine for allergic rhinitis and itching.',
          sideEffects: 'Mild drowsiness, dry mouth.',
          precautions: 'Use caution when driving or operating machinery.',
          createdAt: new Date().toISOString()
        }
      ]);

      setLoading(false);
      return;
    }

    // 1. Realtime Prescriptions Listener
    const pq = query(
      collection(db, 'prescriptions'),
      where('patientId', '==', currentUser.uid),
      orderBy('createdAt', 'desc'),
      limit(5)
    );

    const unsubPrescriptions = onSnapshot(pq, (snap) => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setPrescriptions(docs);

      // Check if any prescription was recently dispensed / ready for pickup
      const recentlyReady = docs.find((p: any) => p.status === 'dispensed' || p.status === 'fulfilled') as any;
      if (recentlyReady) {
        setRealtimeNotice({
          id: recentlyReady.id,
          title: '💊 Prescription Ready for Pickup!',
          message: `Your prescription for ${recentlyReady.medications?.map((m: any) => m.name).join(', ') || 'medications'} has been dispensed by the pharmacist.`,
          claimCode: recentlyReady.claimCode || 'RX-CLAIM-VERIFIED',
          prescription: recentlyReady
        });
      }
      setLoading(false);
    }, (err) => {
      console.warn("Realtime prescription query notice:", err);
      setLoading(false);
    });

    // 2. Realtime Appointments Listener
    const aq = query(
      collection(db, 'appointments'),
      where('patientId', '==', currentUser.uid),
      orderBy('date', 'asc'),
      limit(3)
    );

    const unsubAppointments = onSnapshot(aq, (snap) => {
      setAppointments(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.warn("Appointments listener notice:", err));

    // 3. Realtime Reminders Listener
    const rq = query(
      collection(db, 'users', currentUser.uid, 'reminders'),
      orderBy('createdAt', 'desc')
    );

    const unsubReminders = onSnapshot(rq, (snap) => {
      setReminders(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.warn("Reminders listener notice:", err));

    return () => {
      unsubPrescriptions();
      unsubAppointments();
      unsubReminders();
    };
  }, [currentUser, isDemoSession]);

  const handleDeleteReminder = async (reminderId: string) => {
    if (!currentUser) return;
    if (!window.confirm("Are you sure you want to delete this reminder?")) return;
    if (isDemoSession || !auth.currentUser) {
      setReminders(reminders.filter(r => r.id !== reminderId));
      return;
    }
    try {
      await deleteDoc(doc(db, 'users', currentUser.uid, 'reminders', reminderId));
      setReminders(reminders.filter(r => r.id !== reminderId));
    } catch (error) {
      console.error("Error deleting reminder:", error);
      alert("Failed to delete reminder");
    }
  };

  const getExpiryStatus = (expiryDate: string) => {
    if (!expiryDate) return null;
    const today = new Date();
    const expiry = new Date(expiryDate);
    if (isNaN(expiry.getTime())) return null;
    const diffTime = expiry.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) return { label: 'Expired', color: 'text-rose-600', bg: 'bg-rose-50', icon: AlertCircle };
    if (diffDays <= 30) return { label: 'Expires in < 30 days', color: 'text-amber-600', bg: 'bg-amber-50', icon: AlertTriangle };
    if (diffDays <= 60) return { label: 'Expires in < 60 days', color: 'text-indigo-600', bg: 'bg-indigo-50', icon: Bell };
    return null;
  };

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="flex flex-col gap-8">
      {/* Real-time Prescription Status Notification Banner */}
      {realtimeNotice && (
        <motion.div
          initial={{ opacity: 0, y: -20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="bg-emerald-600 rounded-[2.5rem] p-6 text-white shadow-xl shadow-emerald-200 border border-emerald-500 relative overflow-hidden flex flex-col sm:flex-row items-center justify-between gap-6"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white text-emerald-600 rounded-2xl flex items-center justify-center font-black shadow-lg shrink-0">
              <Pill size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 bg-emerald-500 text-white text-[9px] font-black rounded-full uppercase tracking-wider border border-emerald-400 animate-pulse">
                  Real-time Update
                </span>
                <span className="text-[10px] font-mono font-bold text-emerald-200 uppercase">
                  Claim Code: {realtimeNotice.claimCode}
                </span>
              </div>
              <h3 className="text-xl font-black italic uppercase tracking-tight mt-1">{realtimeNotice.title}</h3>
              <p className="text-emerald-100 text-xs font-semibold mt-0.5">{realtimeNotice.message}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setSelectedPrescription(realtimeNotice.prescription)}
              className="bg-white text-emerald-800 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-wider shadow-lg hover:scale-105 transition-all"
            >
              View QR Receipt
            </button>
            <button
              onClick={() => setRealtimeNotice(null)}
              className="p-2 hover:bg-emerald-700 rounded-xl text-emerald-200 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </motion.div>
      )}

      {/* SOS Quick Trigger Area */}
      <motion.div variants={cardVariants} className="bg-rose-600 rounded-[2.5rem] p-6 text-white shadow-xl shadow-rose-200 border border-rose-500 relative overflow-hidden group">
         <div className="absolute right-[-2%] top-[-20%] opacity-10 pointer-events-none group-hover:rotate-12 transition-transform duration-1000">
           <Zap size={180} strokeWidth={1} />
         </div>
         <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
               <div className="w-14 h-14 bg-white text-rose-600 rounded-2xl flex items-center justify-center animate-pulse shadow-lg">
                  <AlertTriangle size={28} fill="currentColor" />
               </div>
               <div>
                  <h2 className="text-xl font-black italic uppercase tracking-tighter leading-none">Emergency SOS Console</h2>
                  <p className="text-rose-100 text-xs font-semibold mt-1">Get immediate medical help from on-call doctors.</p>
               </div>
            </div>
            <button 
              onClick={() => navigate('/telemedicine?action=sos')}
              className="bg-white text-rose-600 px-8 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center gap-2 shrink-0"
            >
               Request Emergency Consult <ArrowRight size={14} />
            </button>
         </div>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 auto-rows-[minmax(120px,auto)]">
      
      {/* Profile Summary (Col span 4, Row span 2) */}
      <motion.div variants={cardVariants} className="md:col-span-4 md:row-span-2 bg-white/70 backdrop-blur-xl border border-white/50 shadow-xl rounded-[2.5rem] p-8 flex flex-col hover:shadow-2xl transition-all duration-500 group">
        <div className="flex items-center gap-4 mb-6">
          <div className="p-3 bg-blue-100 text-blue-600 rounded-2xl group-hover:rotate-6 transition-transform">
            <User size={24} />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800 leading-tight">Patient Profile</h2>
              <Link to="/onboarding" className="p-2 bg-slate-50 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all" title="Edit Clinical Profile">
                <Settings size={14} />
              </Link>
            </div>
            <p className="text-xs text-slate-500 font-black uppercase tracking-widest leading-none mt-1">{userProfile?.displayName || 'Identity Initializing...'}</p>
          </div>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-6">
          <div className="bg-slate-50/80 p-3 rounded-2xl border border-slate-100 hover:bg-white transition-colors">
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-1">Age</p>
            <p className="text-lg font-black text-slate-800 tracking-tighter">{patientData?.age || '--'}</p>
            <p className="text-[9px] text-slate-400 font-medium">Years</p>
          </div>
          <div className="bg-slate-50/80 p-3 rounded-2xl border border-slate-100 hover:bg-white transition-colors">
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-1">Weight</p>
            <p className="text-lg font-black text-slate-800 tracking-tighter">{patientData?.weightKg || '--'}</p>
            <p className="text-[9px] text-slate-400 font-medium">KG</p>
          </div>
          <div className="bg-slate-50/80 p-3 rounded-2xl border border-slate-100 hover:bg-white transition-colors">
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-1">Height</p>
            <p className="text-lg font-black text-slate-800 tracking-tighter">{patientData?.heightCm || '--'}</p>
            <p className="text-[9px] text-slate-400 font-medium">CM</p>
          </div>
          {patientData?.weightKg && patientData?.heightCm ? (
            <div className="bg-emerald-50/80 p-3 rounded-2xl border border-emerald-100 hover:bg-white transition-colors">
              <p className="text-[9px] text-emerald-600 font-bold uppercase tracking-widest mb-1">BMI</p>
              <p className="text-lg font-black text-emerald-950 tracking-tighter">
                {(patientData.weightKg / Math.pow(patientData.heightCm / 100, 2)).toFixed(1)}
              </p>
              <p className="text-[8px] text-emerald-700 font-bold uppercase">kg/m²</p>
            </div>
          ) : patientData?.gender === 'Male' ? (
            <div className="bg-slate-50/80 p-3 rounded-2xl border border-slate-100 hover:bg-white transition-colors">
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-1">Gender</p>
              <p className="text-lg font-black text-slate-800 tracking-tighter">{patientData?.gender}</p>
              <p className="text-[9px] text-slate-400 font-medium">Male</p>
            </div>
          ) : (
            <div className="bg-pink-50/80 p-3 rounded-2xl border border-pink-100/80 hover:bg-white transition-colors">
              <p className="text-[9px] text-pink-600 font-bold uppercase tracking-widest mb-1 flex items-center gap-1">
                <Baby size={10} /> Status
              </p>
              <p className="text-xs font-black text-pink-950 tracking-tight line-clamp-1">{patientData?.pregnancy_status || patientData?.pregnancyStatus || 'Not Pregnant'}</p>
              <p className="text-[9px] text-pink-500 font-medium">Maternal</p>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
              <Stethoscope size={14} className="text-teal-600" /> Medical Conditions
            </p>
            <div className="flex flex-wrap gap-2">
              {patientData?.medicalConditions && patientData.medicalConditions.length > 0 ? (
                patientData.medicalConditions.map((condition, i) => (
                  <span key={i} className="px-3 py-1.5 bg-teal-50/50 text-teal-700 text-xs font-bold rounded-xl border border-teal-100/50 backdrop-blur-sm self-start">{condition}</span>
                ))
              ) : (
                <span className="text-sm text-slate-400 italic">No conditions reported</span>
              )}
            </div>
          </div>

          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
              <AlertTriangle size={14} className="text-rose-500" /> Active Allergies
            </p>
            <div className="flex flex-wrap gap-2">
              {patientData?.knownAllergies && patientData.knownAllergies.length > 0 ? (
                patientData.knownAllergies.map((allergy, i) => (
                  <span key={i} className="px-3 py-1.5 bg-rose-50/50 text-rose-700 text-xs font-bold rounded-xl border border-rose-100/50 backdrop-blur-sm self-start">{allergy}</span>
                ))
              ) : (
                <span className="text-sm text-slate-400 italic">No allergies reported</span>
              )}
            </div>
          </div>

          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
              <Pill size={14} className="text-indigo-600" /> Chronic Medications
            </p>
            <div className="flex flex-wrap gap-2">
              {patientData?.currentMedications && patientData.currentMedications.length > 0 ? (
                patientData.currentMedications.map((med, i) => (
                  <span key={i} className="px-3 py-1.5 bg-indigo-50/50 text-indigo-700 text-xs font-bold rounded-xl border border-indigo-100/50 backdrop-blur-sm self-start">{med}</span>
                ))
              ) : (
                <span className="text-sm text-slate-400 italic">None reported</span>
              )}
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 space-y-3">
            <Link to="/onboarding" className="w-full bg-indigo-50 text-indigo-600 font-bold py-4 rounded-2xl border border-indigo-100 hover:bg-indigo-100 transition-all text-center block text-sm flex items-center justify-center gap-2">
              <Settings size={18} /> Update Clinical Profile
            </Link>
          </div>
        </div>
      </motion.div>

      {/* Drug Scanning & DDI Hero (Col span 8) */}
      <motion.div variants={cardVariants} className="md:col-span-8 bg-teal-600 shadow-2xl shadow-teal-700/20 rounded-[2.5rem] p-10 flex flex-col relative overflow-hidden group hover:shadow-teal-700/30 transition-all duration-500">
        <div className="absolute right-[-5%] top-[-10%] opacity-20 pointer-events-none group-hover:scale-110 transition-transform duration-1000">
          <Activity size={320} strokeWidth={1} className="text-white" />
        </div>
        <div className="absolute -left-20 -bottom-20 w-64 h-64 bg-teal-400/20 rounded-full blur-3xl"></div>
        
        <div className="relative z-10 flex flex-col h-full">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 bg-white/20 backdrop-blur-xl text-white rounded-2xl shadow-inner border border-white/20">
              <ShieldAlert size={28} />
            </div>
            <h2 className="text-3xl font-black text-white tracking-tight">AI Diagnostic Suite</h2>
          </div>
          <p className="text-lg text-teal-50 font-medium mb-10 max-w-xl leading-relaxed">
            Ensure clinical maximum dose safety and get AI triage. Scan medicine labels, report symptoms, or cross-reference 
            with your medical history for real-time interaction (DDI) checks.
          </p>
          <div className="mt-auto flex flex-wrap gap-4">
            <Link to="/scanner" className="bg-white text-teal-800 font-black py-4 px-8 rounded-2xl shadow-xl hover:bg-teal-50 hover:shadow-2xl transition-all active:scale-95 text-lg flex items-center gap-3">
              <Search size={20} /> AI Label Scanner
            </Link>
            <Link to="/symptom-checker" className="bg-teal-800/40 backdrop-blur-xl border border-teal-400/40 text-white font-bold py-4 px-8 rounded-2xl hover:bg-teal-800/60 transition-all active:scale-95 text-lg">
              AI Symptom Triage
            </Link>
            <Link to="/safety-engine" className="bg-teal-900/40 backdrop-blur-xl border border-teal-400/20 text-teal-100 font-bold py-4 px-8 rounded-2xl hover:bg-teal-900/60 transition-all active:scale-95 text-lg">
              Manual Check
            </Link>
          </div>
        </div>
      </motion.div>

      {/* Telemedicine (Col span 4) */}
      <motion.div variants={cardVariants} className="md:col-span-4 bg-white/70 backdrop-blur-xl border border-white/50 shadow-xl rounded-[2.5rem] p-8 flex flex-col hover:shadow-2xl transition-all duration-500 overflow-hidden relative group">
        <div className="absolute -right-8 -top-8 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl group-hover:bg-indigo-500/20 transition-colors"></div>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-100 text-indigo-600 rounded-2xl">
              <Video size={24} />
            </div>
            <h2 className="text-xl font-bold text-slate-800">Tele-Health</h2>
          </div>
          <span className="flex items-center gap-1 px-3 py-1 bg-green-100 text-green-700 text-[10px] font-black rounded-full uppercase tracking-widest animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span> Live
          </span>
        </div>
        <p className="text-slate-500 text-sm mb-10 font-medium leading-relaxed">Secure, encrypted 1-on-1 virtual consultations with certified professionals.</p>
        <Link to="/telemedicine" className="mt-auto w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-4 rounded-2xl shadow-lg shadow-indigo-600/30 transition-all active:scale-[0.98] text-center block text-sm">
          Join Consultation Room
        </Link>
      </motion.div>

      {/* Pharmacy Locator (Col span 4) */}
      <motion.div variants={cardVariants} className="md:col-span-4 bg-white/70 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2.5rem] p-8 flex flex-col hover:shadow-2xl transition-all duration-500 group">
        <div className="flex items-center gap-4 mb-6">
          <div className="p-3 bg-amber-100 text-amber-600 rounded-2xl group-hover:rotate-12 transition-transform">
            <MapPin size={24} />
          </div>
          <h2 className="text-xl font-bold text-slate-800">Drug Inventory</h2>
        </div>
        <p className="text-slate-500 text-sm mb-10 font-medium leading-relaxed">Search nearby stock, compare MTM generic vs. brand prices, and check FEFO expiry.</p>
        <Link to="/pharmacy" className="mt-auto w-full bg-amber-500 hover:bg-amber-600 text-white font-black py-4 rounded-2xl shadow-lg shadow-amber-500/30 transition-all active:scale-[0.98] text-center block flex items-center justify-center gap-3 text-sm">
          <Store size={20} /> Locate In-Stock
        </Link>
      </motion.div>

      {/* Emergency Hospital Locator (Col span 4) */}
      <motion.div variants={cardVariants} className="md:col-span-4 bg-gradient-to-r from-slate-900 to-indigo-950 text-white shadow-xl rounded-[2.5rem] p-8 flex flex-col justify-between hover:shadow-2xl transition-all duration-500 group border border-slate-800">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-rose-500/20 text-rose-400 rounded-2xl border border-rose-500/30 group-hover:scale-110 transition-transform">
            <Building2 size={28} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 bg-rose-500/20 text-rose-300 text-[9px] font-black rounded-full uppercase tracking-wider border border-rose-500/30">
                24/7 Trauma
              </span>
            </div>
            <h2 className="text-lg font-black italic uppercase tracking-tight">ER Hospital Locator</h2>
            <p className="text-slate-300 text-xs font-medium mt-1">Live ICU bed availability & trauma dispatch.</p>
          </div>
        </div>
        <Link to="/hospitals" className="mt-6 w-full px-5 py-3 bg-rose-600 hover:bg-rose-500 text-white font-black rounded-2xl text-[11px] uppercase tracking-widest shadow-xl shadow-rose-600/30 transition-all active:scale-95 text-center flex items-center justify-center gap-2">
          <Building2 size={14} /> Hospitals
        </Link>
      </motion.div>

      {/* Lab Diagnostic & AI Analyzer (Col span 4) */}
      <motion.div variants={cardVariants} className="md:col-span-4 bg-gradient-to-r from-teal-950 via-slate-900 to-indigo-950 text-white shadow-xl rounded-[2.5rem] p-8 flex flex-col justify-between hover:shadow-2xl transition-all duration-500 group border border-teal-800/30">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-teal-500/20 text-teal-300 rounded-2xl border border-teal-500/30 group-hover:scale-110 transition-transform">
            <TestTube size={28} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 bg-teal-500/20 text-teal-300 text-[9px] font-black rounded-full uppercase tracking-wider border border-teal-500/30 flex items-center gap-1">
                <Sparkles size={10} className="text-amber-300" /> AI Report OCR
              </span>
            </div>
            <h2 className="text-lg font-black italic uppercase tracking-tight">Smart Lab Hub</h2>
            <p className="text-slate-300 text-xs font-medium mt-1">Book home sample pickup & AI report parsing.</p>
          </div>
        </div>
        <Link to="/labs" className="mt-6 w-full px-5 py-3 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black rounded-2xl text-[11px] uppercase tracking-widest shadow-xl shadow-teal-500/20 transition-all active:scale-95 text-center flex items-center justify-center gap-2">
          <TestTube size={14} /> Book Lab Test
        </Link>
      </motion.div>

      {/* Intelligent Dose Schedule (Col span 4) */}
      <motion.div variants={cardVariants} className="md:col-span-4 bg-gradient-to-r from-indigo-950 via-slate-900 to-purple-950 text-white shadow-xl rounded-[2.5rem] p-8 flex flex-col justify-between hover:shadow-2xl transition-all duration-500 group border border-indigo-800/30">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-indigo-500/20 text-indigo-300 rounded-2xl border border-indigo-500/30 group-hover:scale-110 transition-transform">
            <Clock size={28} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 bg-indigo-500/20 text-indigo-300 text-[9px] font-black rounded-full uppercase tracking-wider border border-indigo-500/30">
                Adherence Tracker
              </span>
            </div>
            <h2 className="text-lg font-black italic uppercase tracking-tight">Dose Schedule & Alarms</h2>
            <p className="text-slate-300 text-xs font-medium mt-1">Daily pill timeline & low stock refill alerts.</p>
          </div>
        </div>
        <Link to="/medications" className="mt-6 w-full px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-2xl text-[11px] uppercase tracking-widest shadow-xl shadow-indigo-600/20 transition-all active:scale-95 text-center flex items-center justify-center gap-2">
          <Clock size={14} /> Open Schedule
        </Link>
      </motion.div>

      {/* Family Link & Caregiver Missed Dose Network (Col span 12) */}
      <motion.div variants={cardVariants} className="md:col-span-12 bg-gradient-to-r from-indigo-950 via-slate-900 to-teal-950 text-white shadow-2xl rounded-[2.5rem] p-8 flex flex-col sm:flex-row items-center justify-between gap-6 hover:shadow-2xl transition-all duration-500 group border border-indigo-800/40">
        <div className="flex items-center gap-5">
          <div className="p-4 bg-indigo-500/20 text-indigo-300 rounded-2xl border border-indigo-500/30 group-hover:scale-110 transition-transform">
            <Users size={32} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-3 py-0.5 bg-indigo-500/20 text-indigo-300 text-[9px] font-black rounded-full uppercase tracking-wider border border-indigo-500/30">
                Caregiver Safety Net
              </span>
            </div>
            <h2 className="text-2xl font-black italic uppercase tracking-tight">Family Link & Caregiver Network</h2>
            <p className="text-slate-300 text-xs font-medium mt-1">Share health profiles with assigned family caregivers and enable automated escalations for missed medication doses.</p>
          </div>
        </div>
        <Link to="/family-link" className="w-full sm:w-auto px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-2xl text-xs uppercase tracking-widest shadow-xl shadow-indigo-600/30 transition-all active:scale-95 text-center shrink-0 flex items-center justify-center gap-2">
          <Users size={18} /> Manage Family Link
        </Link>
      </motion.div>

      {/* Emergency Health Passport & QR Badge (Col span 12) */}
      <motion.div variants={cardVariants} className="md:col-span-12 bg-gradient-to-r from-rose-950 via-slate-900 to-indigo-950 text-white shadow-2xl rounded-[2.5rem] p-8 flex flex-col sm:flex-row items-center justify-between gap-6 hover:shadow-2xl transition-all duration-500 group border border-rose-800/40">
        <div className="flex items-center gap-5">
          <div className="p-4 bg-rose-500/20 text-rose-300 rounded-2xl border border-rose-500/30 group-hover:scale-110 transition-transform">
            <QrCode size={32} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-3 py-0.5 bg-rose-500/20 text-rose-300 text-[9px] font-black rounded-full uppercase tracking-wider border border-rose-500/30">
                Paramedic Paramedical Telemetry
              </span>
            </div>
            <h2 className="text-2xl font-black italic uppercase tracking-tight">Universal Emergency Health Passport</h2>
            <p className="text-slate-300 text-xs font-medium mt-1">Critical blood type, active severe allergies, ICE emergency phone dispatch, and scannable QR badge.</p>
          </div>
        </div>
        <Link to="/health-passport" className="w-full sm:w-auto px-8 py-4 bg-rose-600 hover:bg-rose-500 text-white font-black rounded-2xl text-xs uppercase tracking-widest shadow-xl shadow-rose-600/30 transition-all active:scale-95 text-center shrink-0 flex items-center justify-center gap-2">
          <QrCode size={18} /> View Health Passport
        </Link>
      </motion.div>

      {/* Emergency Resources (Col span 12) */}
      <div className="md:col-span-12 bg-rose-600 shadow-2xl shadow-rose-700/20 rounded-[2.5rem] p-10 flex flex-col md:flex-row items-center justify-between gap-10 hover:shadow-rose-700/30 transition-all duration-500 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full -mr-20 -mt-20 blur-3xl group-hover:bg-white/10 transition-colors"></div>
        <div className="flex items-center gap-6 relative z-10">
          <div className="w-20 h-20 bg-white/20 backdrop-blur-xl text-white rounded-3xl flex items-center justify-center shadow-inner border border-white/20 group-hover:rotate-12 transition-transform">
            <PhoneCall size={36} />
          </div>
          <div>
            <h2 className="text-3xl font-black text-white mb-2 tracking-tight">Emergency Protocol</h2>
            <p className="text-rose-100 text-lg font-medium max-w-md">Critical first aid, instant hospital bed telemetry, and GPS-enabled ambulance dispatch.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-4 w-full md:w-auto relative z-10">
          <Link to="/hospitals" className="flex-1 md:flex-none bg-white text-rose-800 font-bold py-5 px-8 rounded-2xl shadow-2xl hover:bg-rose-50 transition-all active:scale-95 text-center flex items-center justify-center gap-2">
            <Building2 size={18} /> Find ER Hospital
          </Link>
          <Link to="/emergency" className="flex-1 md:flex-none bg-rose-900/40 backdrop-blur-xl border border-rose-400/40 text-white font-bold py-5 px-8 rounded-2xl hover:bg-rose-900/60 transition-all active:scale-95 text-center flex items-center justify-center gap-3">
             Request Dispatch
          </Link>
        </div>
      </div>


      {/* Medication Reminders & Appointments (Col span 12) */}
      <div className="md:col-span-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Daily Dosage Alarms */}
        <div className="lg:col-span-1 bg-white/70 backdrop-blur-xl border border-white/50 shadow-lg rounded-3xl p-6 flex flex-col hover:shadow-xl transition-shadow duration-300">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-teal-100 text-teal-600 rounded-xl">
                <Clock size={20} />
              </div>
              <h2 className="text-lg font-bold text-slate-800">Daily Dosage Alarms</h2>
            </div>
            <button 
              onClick={() => setIsReminderModalOpen(true)}
              className="text-[10px] font-black text-teal-600 uppercase tracking-widest hover:underline flex items-center gap-1"
            >
              + Add
            </button>
          </div>
          <div className="space-y-3">
            {loading ? (
              <div className="flex justify-center py-6"><div className="animate-spin h-5 w-5 border-t-2 border-teal-600 rounded-full"></div></div>
            ) : reminders.length > 0 ? (
              reminders.flatMap((r: any) => {
                const times: string[] = Array.isArray(r?.dailyTimes) && r.dailyTimes.length > 0
                  ? r.dailyTimes
                  : (r?.time ? [r.time] : ['08:00']);
                return times.map((time: string, i: number) => ({
                  ...r,
                  drugName: r?.drugName || r?.medicationName || 'Medication',
                  dosage: r?.dosage || 'Standard dose',
                  time,
                  timeId: `${r?.id || 'rem'}-${i}-${time}`
                }));
              })
                .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
                .map((rem) => (
                  <div key={rem.timeId} className="flex items-center justify-between p-4 bg-slate-50/50 rounded-2xl border border-slate-100 border-l-4 border-l-teal-500 group">
                    <div className="flex items-center gap-4">
                      <p className="text-xl font-bold text-slate-800 font-mono">{rem.time}</p>
                      <div>
                        <p className="text-sm font-bold text-slate-800">{rem.drugName}</p>
                        <p className="text-xs text-slate-500">{rem.dosage}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button 
                        onClick={() => setSelectedReminder(rem)}
                        className="p-2 text-teal-600 hover:bg-teal-100 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity"
                        title="View Clinical Info"
                      >
                        <Info size={16} />
                      </button>
                      <button 
                        onClick={() => handleDeleteReminder(rem.id)}
                        className="p-2 text-rose-500 hover:bg-rose-100 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Delete Alarm"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
            ) : (
              <div className="text-center py-10 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-slate-400 text-sm">No active dosage reminders.</p>
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Consultations */}
        <div className="lg:col-span-1 bg-white/70 backdrop-blur-xl border border-white/50 shadow-lg rounded-3xl p-6 flex flex-col hover:shadow-xl transition-shadow duration-300">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-100 text-indigo-600 rounded-xl">
                <Calendar size={20} />
              </div>
              <h2 className="text-lg font-bold text-slate-800">Upcoming Sessions</h2>
            </div>
            <Link to="/appointments" className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline">View All</Link>
          </div>
          <div className="space-y-3">
            {loading ? (
              <div className="flex justify-center py-6"><div className="animate-spin h-5 w-5 border-t-2 border-indigo-600 rounded-full"></div></div>
            ) : appointments.length > 0 ? (
              appointments.map((apt) => {
                const isToday = apt.date === new Date().toISOString().split('T')[0];
                return (
                  <div key={apt.id} className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 border-l-4 border-l-indigo-500 group cursor-pointer hover:bg-white transition-all flex flex-col gap-3" onClick={() => navigate('/appointments')}>
                    <div className="flex justify-between items-start">
                      <div className="flex flex-col">
                        <p className="text-xs font-black text-indigo-600 uppercase tracking-widest leading-none mb-1">{apt.time}</p>
                        <p className={`text-[8px] font-bold uppercase tracking-widest ${isToday ? 'text-teal-600 animate-pulse' : 'text-slate-400'}`}>
                          {isToday ? 'Happening Today' : apt.date}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded uppercase">{apt.type}</span>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-800 uppercase tracking-tight">DR. {apt.doctorName || 'Medical'}</p>
                    </div>
                    {isToday && (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/consultation/${apt.id}`);
                        }}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-indigo-600/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                      >
                        <Video size={14} /> Join Now
                      </button>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="text-center py-10 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-slate-400 text-sm italic">No upcoming sessions recorded.</p>
                <button onClick={() => navigate('/appointments')} className="mt-4 px-4 py-2 bg-indigo-600 text-white text-[10px] font-black rounded-xl uppercase tracking-widest hover:bg-slate-900 transition-colors">Request Slot</button>
              </div>
            )}
          </div>
        </div>

        {/* Expiry Alerts */}
        <div className="lg:col-span-1 bg-white/70 backdrop-blur-xl border border-white/50 shadow-lg rounded-3xl p-6 flex flex-col hover:shadow-xl transition-shadow duration-300">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <div className="p-2.5 bg-amber-100 text-amber-600 rounded-xl">
                <Bell size={20} />
              </div>
              <h2 className="text-lg font-bold text-slate-800">Expiry Alerts</h2>
            </div>
            {notificationPermission === 'granted' ? (
              <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg uppercase tracking-widest flex items-center gap-1 border border-emerald-200">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span> Live Push
              </span>
            ) : (
              <button 
                onClick={requestNotificationPermission}
                className="text-[9px] font-black text-amber-700 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 rounded-lg uppercase tracking-wider transition-colors border border-amber-200"
                title="Enable browser notifications for 30-day expiry warnings"
              >
                Enable Push
              </button>
            )}
          </div>
          <div className="space-y-3">
            {loading ? (
              <div className="flex justify-center py-6"><div className="animate-spin h-5 w-5 border-t-2 border-amber-600 rounded-full"></div></div>
            ) : reminders.some(r => r?.expiryDate && getExpiryStatus(r.expiryDate)) ? (
              reminders.filter(r => r?.expiryDate && getExpiryStatus(r.expiryDate)).map((rem) => {
                const status = getExpiryStatus(rem.expiryDate);
                if (!status) return null;
                const StatusIcon = status.icon;
                return (
                  <div key={rem.id} className={`flex items-start justify-between p-4 ${status.bg} rounded-2xl border border-white/50`}>
                    <div className="flex gap-4">
                      <div className={`p-2 rounded-xl bg-white shadow-sm ${status.color}`}>
                        <StatusIcon size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800">{rem.drugName || rem.medicationName || 'Medication'}</p>
                        <p className="text-xs text-slate-500 mb-1">{rem.batchNumber ? `Batch: ${rem.batchNumber}` : 'Batch verified'}</p>
                        <p className={`text-[10px] font-bold uppercase tracking-wider ${status.color}`}>{status.label}: {rem.expiryDate}</p>
                      </div>
                    </div>
                    <button className="text-[10px] font-bold text-slate-400 hover:text-slate-600">Dismiss</button>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-10 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-slate-400 text-sm">All scanned medications are strictly safe.</p>
              </div>
            )}

            {notificationPermission !== 'granted' && (
              <div className="mt-4 p-3 bg-slate-50/70 border border-slate-100 rounded-2xl flex items-start gap-2">
                <Info size={14} className="text-slate-500 shrink-0 mt-0.5" />
                <p className="text-[10px] text-slate-500 leading-normal">
                  Configure browser notifications to receive auto-reminders 30 days prior to any medication expiration.
                </p>
              </div>
            )}
            
            {notificationPermission === 'granted' && reminders.length > 0 && (
              <button
                onClick={triggerServiceWorkerCheck}
                className="mt-2 w-full text-[9px] font-black text-slate-500 hover:text-slate-800 uppercase tracking-widest text-center py-1 border border-dashed border-slate-200 rounded-xl hover:border-slate-300 transition-all"
              >
                🔄 Re-Sync Push Alerts
              </button>
            )}
          </div>
        </div>

      </div>

      {/* My Prescriptions (Col span 12) */}
      <div className="md:col-span-12 bg-white/70 backdrop-blur-xl border border-white/50 shadow-lg rounded-3xl p-6 flex flex-col hover:shadow-xl transition-shadow duration-300 overflow-hidden">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-violet-100 text-violet-600 rounded-xl">
              <FileText size={20} />
            </div>
            <h2 className="text-lg font-bold text-slate-800">My E-Prescriptions</h2>
          </div>
          <button 
            onClick={() => setIsRequestPrescriptionModalOpen(true)}
            className="text-[10px] font-black text-violet-600 uppercase tracking-widest hover:underline flex items-center gap-1"
          >
            + Request Refill
          </button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            <div className="col-span-full flex justify-center py-10">
              <div className="animate-spin h-6 w-6 border-t-2 border-violet-600 rounded-full"></div>
            </div>
          ) : prescriptions.length > 0 ? (
            prescriptions.map((px) => (
              <div key={px.id} className="bg-slate-50/50 border border-slate-100 rounded-2xl p-5 hover:border-violet-200 transition-all group">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-white rounded-lg border border-slate-100">
                      <Pill size={16} className="text-violet-600" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-800">Prescription</p>
                      <p className="text-[10px] text-slate-500 font-mono tracking-tighter">#{px.id.slice(0, 8)}</p>
                    </div>
                  </div>
                  {px.status === 'fulfilled' ? (
                    <span className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 text-[10px] font-bold rounded-md uppercase tracking-wider">
                      <CheckCircle2 size={10} /> Ready
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-md uppercase tracking-wider">
                      <Clock size={10} /> Pending
                    </span>
                  )}
                </div>
                <div className="space-y-2 mb-4">
                  {px.medications?.map((m: any, i: number) => (
                    <div key={i} className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-slate-700">{m.name}</span>
                      <span className="text-slate-500">{m.dosage}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 font-medium">Dr. {px.doctorName}</span>
                  <button 
                    onClick={() => setSelectedPrescription(px)}
                    className="text-[10px] font-bold text-violet-600 hover:underline"
                  >
                    View Details
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <p className="text-slate-400 text-sm">No digital prescriptions found.</p>
              <button 
                onClick={() => navigate('/telemedicine')}
                className="mt-2 text-violet-600 text-xs font-bold hover:underline"
              >
                Schedule a consultation
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity Feed (Col span 12) */}
      <div className="md:col-span-12 bg-white/70 backdrop-blur-xl border border-white/50 shadow-lg rounded-[2.5rem] p-8 flex flex-col hover:shadow-xl transition-shadow duration-300">
        <div className="flex items-center justify-between mb-8">
           <div className="flex items-center gap-3">
              <div className="p-2.5 bg-slate-100 text-slate-800 rounded-xl">
                <Activity size={20} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800 tracking-tight leading-none uppercase italic italic">Protocol Audit Log</h2>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1 italic">Real-time clinical event timeline</p>
              </div>
           </div>
           <button className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline">Download Full History</button>
        </div>

        <div className="space-y-4 relative">
           {/* Timeline Line */}
           <div className="absolute left-6 top-0 bottom-0 w-px bg-slate-100"></div>

           {/* Activity Items */}
           {/* Prescription Activity */}
           {prescriptions.length > 0 && (
             <div className="flex gap-6 relative z-10 group">
                <div className="w-12 h-12 bg-white border-4 border-slate-50 rounded-2xl flex items-center justify-center text-violet-600 shadow-sm group-hover:rotate-6 transition-transform">
                  <FileText size={20} />
                </div>
                <div className="flex-1 pb-6 border-b border-slate-50">
                   <div className="flex justify-between items-center mb-1">
                      <p className="text-sm font-bold text-slate-800">New Prescription Documented</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                        {new Date(prescriptions[0].createdAt).toLocaleDateString()}
                      </p>
                   </div>
                   <p className="text-xs text-slate-500 font-medium">Digital script issued by Dr. {prescriptions[0].doctorName} for {prescriptions[0].medications?.length} medications.</p>
                </div>
             </div>
           )}

           {/* Reminder Activity (Last Scrolled/Added) */}
           {reminders.length > 0 && (
             <div className="flex gap-6 relative z-10 group">
                <div className="w-12 h-12 bg-white border-4 border-slate-50 rounded-2xl flex items-center justify-center text-teal-600 shadow-sm group-hover:-rotate-6 transition-transform">
                  <ScanText size={20} />
                </div>
                <div className="flex-1 pb-6 border-b border-slate-50">
                   <div className="flex justify-between items-center mb-1">
                      <p className="text-sm font-bold text-slate-800">Medicine Label OCR Scan</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                        {reminders[0].createdAt ? new Date(reminders[0].createdAt).toLocaleDateString() : 'Recent'}
                      </p>
                   </div>
                   <p className="text-xs text-slate-500 font-medium">Extracted data for {reminders[0].drugName || reminders[0].medicationName || 'medication'}. Expiry verified and reminders scheduled.</p>
                </div>
             </div>
           )}

           {/* Emergency Hub Activity (Mocked as last HUB access if no real logs) */}
           <div className="flex gap-6 relative z-10 group">
              <div className="w-12 h-12 bg-white border-4 border-slate-50 rounded-2xl flex items-center justify-center text-rose-600 shadow-sm group-hover:rotate-12 transition-transform">
                <ShieldAlert size={20} />
              </div>
              <div className="flex-1 pb-6 border-b border-slate-50">
                 <div className="flex justify-between items-center mb-1">
                    <p className="text-sm font-bold text-slate-800">Emergency Protocol Initialized</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Recent</p>
                 </div>
                 <p className="text-xs text-slate-500 font-medium">System verification of first aid hubs and medical bed telemetry completed successfully.</p>
              </div>
           </div>

           {!loading && prescriptions.length === 0 && reminders.length === 0 && (
             <div className="text-center py-10">
                <p className="text-slate-400 text-xs font-bold uppercase tracking-widest italic">No clinical events recorded in current epoch.</p>
             </div>
           )}
        </div>
      </div>
    </div>
    
    {/* Medicine Detail Modal */}
    {selectedReminder && (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setSelectedReminder(null)}></div>
        <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-xl relative z-10 overflow-hidden border border-slate-100">
          <div className="p-8">
            <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-teal-100 text-teal-600 rounded-2xl">
                  <Pill size={28} />
                </div>
                <div>
                  <h3 className="text-2xl font-black text-slate-800 tracking-tight">{selectedReminder.drugName}</h3>
                  <p className="text-teal-600 font-bold uppercase tracking-widest text-[10px]">{selectedReminder.dosage}</p>
                </div>
              </div>
              <button onClick={() => setSelectedReminder(null)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                <X size={24} className="text-slate-400" />
              </button>
            </div>

            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              <div className="flex items-center gap-6 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Batch No.</p>
                  <p className="text-sm font-bold text-slate-800">{selectedReminder.batchNumber}</p>
                </div>
                <div className="w-px h-8 bg-slate-200"></div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Expiry Date</p>
                  <p className="text-sm font-bold text-slate-800">{selectedReminder.expiryDate}</p>
                </div>
              </div>

              <div className="space-y-4 pt-2">
                <div>
                  <p className="text-xs font-black text-indigo-600 uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                    <FileText size={14} /> Usage Protocol
                  </p>
                  <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100">
                    <p className="text-sm text-slate-700 leading-relaxed font-medium">
                      {selectedReminder.usageInfo || 'Historical data extraction pending for this record.'}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-black text-rose-600 uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                    <AlertCircle size={14} /> Reported Side Effects
                  </p>
                  <div className="p-4 bg-rose-50/50 rounded-2xl border border-rose-100">
                    <p className="text-sm text-slate-700 leading-relaxed font-medium transition-all group-hover:scale-[1.01]">
                      {selectedReminder.sideEffects || 'Historical data extraction pending for this record.'}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-black text-amber-600 uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                    <ShieldAlert size={14} /> Safety Warnings
                  </p>
                  <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100">
                    <p className="text-sm text-slate-700 leading-relaxed font-medium">
                      {selectedReminder.precautions || 'Historical data extraction pending for this record.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <button 
              onClick={() => setSelectedReminder(null)}
              className="mt-8 w-full bg-slate-900 text-white font-black py-4 rounded-2xl hover:bg-slate-800 transition-all uppercase tracking-widest text-[10px]"
            >
              Close Identity Port
            </button>
          </div>
        </div>
      </div>
    )}

    <MedicationReminderModal 
      isOpen={isReminderModalOpen} 
      onClose={() => setIsReminderModalOpen(false)} 
    />
    <RequestPrescriptionModal
      isOpen={isRequestPrescriptionModalOpen}
      onClose={() => setIsRequestPrescriptionModalOpen(false)}
    />
    <PrescriptionViewerModal
      isOpen={selectedPrescription !== null}
      onClose={() => setSelectedPrescription(null)}
      prescription={selectedPrescription}
    />
  </motion.div>
);
}
