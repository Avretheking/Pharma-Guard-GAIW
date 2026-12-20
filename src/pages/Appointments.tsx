import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, addDoc, serverTimestamp, orderBy, onSnapshot, doc, deleteDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, Clock, User, Plus, X, Search, CheckCircle2, AlertCircle, ChevronRight, ArrowLeft, Pill, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import NavigationHeader from '../components/NavigationHeader';

interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  date: string;
  time: string;
  type: string;
  status: string;
  createdAt: any;
}

interface Doctor {
  id: string;
  displayName: string;
  email: string;
  role: string;
}

interface FeeConfig {
  consultationFee: number;
  currency: string;
  platformCommissionPct: number;
  doctorEarnings: number;
  platformEarnings: number;
}

export default function Appointments() {
  const { currentUser, userProfile, isDemoSession } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isBooking, setIsBooking] = useState(false);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [type, setType] = useState('General Consultation');
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'completed'>('all');

  // Payment states
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [consultationFee, setConsultationFee] = useState<FeeConfig | null>(null);
  const [razorpayOrder, setRazorpayOrder] = useState<any>(null);
  const [paymentError, setPaymentError] = useState('');
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);

  // Fetch consultation fee config on mount
  useEffect(() => {
    const fetchFeeConfig = async () => {
      try {
        const res = await fetch('/api/consultation/fee-config');
        if (res.ok) {
          const data = await res.json();
          setConsultationFee(data);
        }
      } catch (e) {
        console.error('Fee config fetch failed:', e);
        setConsultationFee({
          consultationFee: 199,
          currency: 'INR',
          platformCommissionPct: 10,
          doctorEarnings: 179,
          platformEarnings: 20
        });
      }
    };
    fetchFeeConfig();
  }, []);

  // Open Razorpay Checkout for consultation payment
  const openRazorpayCheckout = async () => {
    if (!razorpayOrder) return;
    try {
      const options = {
        razorpayKey: (import.meta.env?.VITE_RAZORPAY_KEY_ID as string) || (typeof process !== 'undefined' ? (process.env?.VITE_RAZORPAY_KEY_ID || process.env?.RAZORPAY_KEY_ID) : '') || '',
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        name: 'PharmaSarr',
        description: `Consultation with Dr. ${selectedDoctor?.displayName}`,
        order_id: razorpayOrder.orderId,
        handler: async (response: any) => {
          await verifyAndConfirmBooking(response.razorpay_payment_id, response.razorpay_signature);
        },
        prefill: {
          name: userProfile?.displayName || 'Patient',
          email: userProfile?.email || '',
          contact: ''
        },
        theme: { color: '#4f46e5' },
        modal: {
          ondismiss: () => {
            setPaymentError('Payment was cancelled. Booking remains pending.');
            setPaymentModalOpen(false);
          }
        }
      };
      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (e: any) {
      setPaymentError(e.message || 'Failed to open payment gateway');
    }
  };

  const defaultDoctors: Doctor[] = [
    { id: 'doc-sarah-jenkins', displayName: 'Sarah Jenkins (Cardiology)', email: 's.jenkins@medflow.org', role: 'doctor' },
    { id: 'doc-marcus-vance', displayName: 'Marcus Vance (Neurology)', email: 'm.vance@medflow.org', role: 'doctor' },
    { id: 'doc-elena-rostova', displayName: 'Elena Rostova (Pediatrics)', email: 'e.rostova@medflow.org', role: 'doctor' },
    { id: 'doc-david-kim', displayName: 'David Kim (General Practice)', email: 'd.kim@medflow.org', role: 'doctor' }
  ];

  const handleSeedAppointments = async () => {
    if (!currentUser?.uid) return;
    try {
      const samples = [
        {
          patientId: currentUser.uid,
          patientName: userProfile?.displayName || 'Patient',
          doctorId: 'doc-sarah-jenkins',
          doctorName: 'Sarah Jenkins (Cardiology)',
          date: '2026-07-28',
          time: '10:30 AM',
          type: 'Specialist Follow-up',
          status: 'scheduled',
          createdAt: serverTimestamp()
        },
        {
          patientId: currentUser.uid,
          patientName: userProfile?.displayName || 'Patient',
          doctorId: 'doc-david-kim',
          doctorName: 'David Kim (General Practice)',
          date: '2026-07-20',
          time: '02:00 PM',
          type: 'General Consultation',
          status: 'completed',
          createdAt: serverTimestamp()
        }
      ];

      for (const s of samples) {
        await addDoc(collection(db, 'appointments'), s);
      }
    } catch (err) {
      console.error("Error seeding appointments:", err);
    }
  };

  useEffect(() => {
    if (!currentUser?.uid) return;
    
    if (isDemoSession || !auth.currentUser) {
      setAppointments([
        {
          id: 'apt-demo-1',
          patientId: currentUser.uid,
          patientName: userProfile?.displayName || 'Patient',
          doctorId: 'doc-sarah-jenkins',
          doctorName: 'Sarah Jenkins (Cardiology)',
          date: '2026-11-08',
          time: '10:30 AM',
          type: 'Cardiology Review',
          status: 'confirmed',
          paymentStatus: 'paid',
          consultationFee: 199,
          createdAt: new Date().toISOString()
        }
      ]);
      setLoading(false);
      return;
    }

    // Multi-role query: patient sees their IDs, doctor sees theirs
    const field = userProfile?.role === 'doctor' ? 'doctorId' : 'patientId';
    const q = query(
      collection(db, 'appointments'),
      where(field, '==', currentUser.uid),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setAppointments(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)));
      setLoading(false);
    }, (error) => {
      console.warn("Appointments listener notice:", error.message);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser?.uid, userProfile?.role, isDemoSession]);

  useEffect(() => {
    if (searchQuery.length > 0) {
      const fetchDoctors = async () => {
        try {
          const q = query(collection(db, 'users'), where('role', '==', 'doctor'));
          const snap = await getDocs(q);
          const fetched = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));
          const combined = [...fetched, ...defaultDoctors];
          
          const filtered = combined.filter((d, index, self) =>
            self.findIndex(t => t.id === d.id) === index &&
            (d.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) || d.email?.toLowerCase().includes(searchQuery.toLowerCase()))
          );
          setDoctors(filtered);
        } catch (e) {
          console.error("Error fetching doctors:", e);
          const filtered = defaultDoctors.filter(d =>
            d.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) || d.email?.toLowerCase().includes(searchQuery.toLowerCase())
          );
          setDoctors(filtered);
        }
      };
      fetchDoctors();
    } else {
      setDoctors(defaultDoctors);
    }
  }, [searchQuery]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor || !date || !time) return;

    setSubmitting(true);
    setPaymentError('');
    try {
      // Step 1: Create consultation booking + Razorpay order on server
      const res = await fetch('/api/consultation/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: currentUser?.uid,
          patientName: userProfile?.displayName || 'Unknown Patient',
          doctorId: selectedDoctor.id,
          doctorName: selectedDoctor.displayName,
          date,
          time,
          type
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create consultation order');

      setRazorpayOrder({
        orderId: data.orderId,
        amount: data.amount,
        currency: data.currency,
        bookingId: data.bookingId,
        consultationFee: data.consultationFee,
        doctorEarnings: data.doctorEarnings,
        platformEarnings: data.platformEarnings
      });

      // Step 2: Open Razorpay Checkout
      setPaymentModalOpen(true);
    } catch (e: any) {
      setPaymentError(e.message || 'Failed to initiate consultation booking');
    } finally {
      setSubmitting(false);
    }
  };

  const verifyAndConfirmBooking = async (razorpayPaymentId: string, razorpaySignature: string) => {
    if (!razorpayOrder) return;
    setIsVerifyingPayment(true);
    setPaymentError('');
    try {
      const res = await fetch('/api/consultation/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_order_id: razorpayOrder.orderId,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_signature: razorpaySignature,
          bookingId: razorpayOrder.bookingId
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Payment verification failed');

      // Step 3: Create appointment record in Firestore (only after payment verified)
      await addDoc(collection(db, 'appointments'), {
        patientId: currentUser?.uid,
        patientName: userProfile?.displayName || 'Unknown Patient',
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.displayName,
        date,
        time,
        type,
        status: 'confirmed',
        paymentStatus: 'paid',
        consultationBookingId: razorpayOrder.bookingId,
        razorpayPaymentId: razorpayPaymentId,
        consultationFee: razorpayOrder.consultationFee,
        createdAt: serverTimestamp()
      });

      setPaymentModalOpen(false);
      setRazorpayOrder(null);
      setIsBooking(false);
      setSelectedDoctor(null);
      setDate('');
      setTime('');
      setIsVerifyingPayment(false);
    } catch (e: any) {
      setPaymentError(e.message || 'Payment verification failed');
      setIsVerifyingPayment(false);
    }
  };

  const cancelAppointment = async (id: string) => {
    if (!confirm("Are you sure you want to cancel this session?")) return;
    try {
      await deleteDoc(doc(db, 'appointments', id));
    } catch (e) {
      console.error("Error cancelling:", e);
    }
  };

  return (
    <Layout>
      <div className="w-full relative z-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
          <div className="w-full">
            <NavigationHeader />
            <h1 className="text-4xl font-black text-slate-800 tracking-tighter uppercase italic leading-none">Clinical Appointments</h1>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-2 italic">Unified Professional Scheduling & History</p>
          </div>
          
          {!isBooking && (
            <button 
              onClick={() => setIsBooking(true)}
              className="flex items-center gap-2 px-8 py-5 bg-indigo-600 text-white rounded-3xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-900 transition-all shadow-xl shadow-indigo-200 active:scale-95"
            >
              <Plus size={18} /> Request New Session
            </button>
          )}
        </div>

        {isBooking ? (
          <div className="max-w-2xl mx-auto bg-white rounded-[3rem] border border-slate-100 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-500">
            <div className="px-10 py-8 bg-slate-950 text-white flex justify-between items-center bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-indigo-900/50 to-transparent">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/10 rounded-2xl">
                  <Calendar size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tighter italic">Schedule Request</h2>
                  <p className="text-[10px] text-white/40 font-black uppercase tracking-widest">Secure Transmission Node</p>
                </div>
              </div>
              <button onClick={() => setIsBooking(false)} className="p-2 hover:bg-white/10 rounded-2xl transition-colors">
                <X size={28} />
              </button>
            </div>

            <form onSubmit={handleBook} className="p-10 space-y-8">
              <div className="space-y-4">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">01/ Select Medical Professional</label>
                {selectedDoctor ? (
                  <div className="flex items-center justify-between p-6 bg-indigo-50/50 border border-indigo-100 rounded-3xl group">
                    <div className="flex items-center gap-5">
                      <div className="w-14 h-14 bg-white shadow-xl border border-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center font-black text-xl uppercase italic">
                        {selectedDoctor.displayName?.charAt(0)}
                      </div>
                      <div>
                        <p className="font-black text-slate-800 text-lg tracking-tight leading-none mb-1">DR. {selectedDoctor.displayName}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{selectedDoctor.email}</p>
                      </div>
                    </div>
                    <button 
                      type="button" 
                      onClick={() => setSelectedDoctor(null)}
                      className="p-3 text-rose-500 hover:bg-white rounded-2xl transition-all shadow-sm"
                    >
                      <X size={24} />
                    </button>
                  </div>
                ) : (
                  <div className="relative group">
                    <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-indigo-500 transition-colors" size={24} />
                    <input 
                      type="text" 
                      placeholder="Search DR. Name or Sector..." 
                      className="w-full pl-16 pr-6 py-6 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-3xl transition-all outline-none font-bold text-slate-800 text-lg shadow-inner"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {doctors.length > 0 && (
                      <div className="absolute top-full mt-3 left-0 w-full bg-white border border-slate-100 rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.1)] z-20 overflow-hidden ring-4 ring-slate-900/5 max-h-60 overflow-y-auto">
                        {doctors.map(d => (
                          <button 
                            key={d.id}
                            type="button"
                            onClick={() => setSelectedDoctor(d)}
                            className="w-full px-8 py-5 text-left hover:bg-slate-50 border-b border-slate-50 last:border-none flex items-center justify-between group/item transition-colors"
                          >
                            <div className="flex items-center gap-5">
                               <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center font-black text-slate-500 border border-slate-200">
                                 {d.displayName?.charAt(0)}
                               </div>
                               <div>
                                 <p className="text-base font-black text-slate-800 tracking-tight uppercase leading-none mb-1">DR. {d.displayName}</p>
                                 <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{d.email}</p>
                               </div>
                            </div>
                            <ChevronRight size={20} className="text-slate-200 group-hover/item:text-indigo-500 transform group-hover/item:translate-x-1 transition-all" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                   <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">02/ Date Vector</label>
                   <input 
                     type="date" 
                     required
                     className="w-full px-6 py-5 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-3xl transition-all outline-none font-bold text-slate-800 shadow-inner"
                     value={date}
                     onChange={(e) => setDate(e.target.value)}
                   />
                </div>
                <div className="space-y-4">
                   <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">03/ Temporal Slot</label>
                   <input 
                     type="time" 
                     required
                     className="w-full px-6 py-5 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-3xl transition-all outline-none font-bold text-slate-800 shadow-inner"
                     value={time}
                     onChange={(e) => setTime(e.target.value)}
                   />
                </div>
              </div>

              <div className="space-y-4">
                 <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">04/ Consultation Protocol</label>
                 <select 
                   className="w-full px-6 py-5 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-3xl transition-all outline-none font-bold text-slate-800 appearance-none shadow-inner"
                   value={type}
                   onChange={(e) => setType(e.target.value)}
                 >
                   <option value="General Consultation">General Consultation</option>
                   <option value="Specialist Follow-up">Specialist Follow-up</option>
                   <option value="Emergency Evaluation">Emergency Evaluation</option>
                   <option value="Pediatric Assessment">Pediatric Assessment</option>
                 </select>
              </div>

              <div className="bg-indigo-50/50 rounded-[2rem] p-8 border border-indigo-100/50 flex gap-5">
                <AlertCircle className="text-indigo-400 shrink-0" size={28} />
                <p className="text-[11px] text-slate-600 font-bold uppercase tracking-widest leading-relaxed italic">
                  Transmission request will be evaluated by the clinical team. Notification will trigger upon validation. Ensure all medical documentation is finalized.
                </p>
              </div>

              <button 
                type="submit" 
                disabled={submitting || !selectedDoctor}
                className="w-full bg-slate-950 text-white font-black py-6 rounded-3xl shadow-2xl shadow-indigo-900/20 transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 uppercase tracking-[0.3em] text-sm flex items-center justify-center gap-3"
              >
                {submitting ? 'Initializing Transmission...' : 'Transmit Request'}
              </button>
            </form>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            <div className="lg:col-span-1 space-y-6">
              <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 shadow-xl">
                 <h2 className="text-lg font-black text-slate-800 uppercase tracking-widest italic mb-6">Status Terminal</h2>
                 <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                       <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Slots</span>
                       <span className="text-xl font-black text-indigo-600 italic tracking-tighter">{appointments.filter(a => a.status === 'scheduled').length}</span>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                       <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Completed</span>
                       <span className="text-xl font-black text-slate-400 italic tracking-tighter">{appointments.filter(a => a.status === 'completed').length}</span>
                    </div>
                 </div>
              </div>
              
              <div className="bg-slate-900 text-white rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden group">
                 <div className="absolute right-[-10%] bottom-[-10%] opacity-10 pointer-events-none group-hover:scale-110 transition-transform duration-700">
                    <Calendar size={150} />
                 </div>
                 <div className="relative z-10">
                    <p className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em] mb-4 italic">Next Session In:</p>
                    {appointments.find(a => a.status === 'scheduled') ? (
                      <div>
                        <p className="text-3xl font-black italic tracking-tighter mb-2">{appointments.find(a => a.status === 'scheduled')?.time}</p>
                        <p className="text-[10px] font-bold text-white/60 uppercase tracking-widest">{appointments.find(a => a.status === 'scheduled')?.date}</p>
                      </div>
                    ) : (
                      <p className="text-xs font-black text-white/40 uppercase tracking-widest italic">Node Inactive</p>
                    )}
                 </div>
              </div>
            </div>

            <div className="lg:col-span-3">
              {/* Filter Bar & Seeder */}
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6 bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setStatusFilter('all')}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                      statusFilter === 'all' ? 'bg-slate-900 text-white shadow' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    All ({appointments.length})
                  </button>
                  <button
                    onClick={() => setStatusFilter('scheduled')}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                      statusFilter === 'scheduled' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:text-indigo-600'
                    }`}
                  >
                    Scheduled ({appointments.filter(a => a.status === 'scheduled').length})
                  </button>
                  <button
                    onClick={() => setStatusFilter('completed')}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                      statusFilter === 'completed' ? 'bg-emerald-600 text-white shadow' : 'text-slate-500 hover:text-emerald-600'
                    }`}
                  >
                    Completed ({appointments.filter(a => a.status === 'completed').length})
                  </button>
                </div>

                {appointments.length === 0 && (
                  <button
                    onClick={handleSeedAppointments}
                    className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-black uppercase tracking-wider border border-indigo-200 transition-all"
                  >
                    Seed Sample Sessions
                  </button>
                )}
              </div>

              {loading ? (
                <div className="flex flex-col items-center justify-center py-32 space-y-4 animate-pulse">
                   <div className="w-12 h-12 bg-slate-100 rounded-2xl border border-slate-200"></div>
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest italic">Syncing Temporal Matrix...</p>
                </div>
              ) : appointments.filter(a => statusFilter === 'all' || a.status === statusFilter).length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {appointments.filter(a => statusFilter === 'all' || a.status === statusFilter).map((apt) => (
                    <div key={apt.id} className={`bg-white rounded-[2rem] border-2 p-8 shadow-lg hover:shadow-2xl transition-all group relative overflow-hidden ${apt.status === 'scheduled' ? 'border-indigo-100' : 'border-slate-50 opacity-70'}`}>
                      {apt.status === 'scheduled' && (
                        <div className="absolute top-0 right-0 p-4">
                           <div className="w-3 h-3 bg-indigo-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(99,102,241,0.5)]"></div>
                        </div>
                      )}
                      
                      <div className="flex justify-between items-start mb-6">
                        <div className="flex items-center gap-3">
                           <div className={`p-2.5 rounded-xl ${apt.status === 'scheduled' ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-400'}`}>
                              <Calendar size={20} />
                           </div>
                           <div>
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Session UID</p>
                              <p className="text-[10px] font-mono font-bold text-slate-800">#{apt.id.slice(0, 8)}</p>
                           </div>
                        </div>
                        <span className={`px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${apt.status === 'scheduled' ? 'bg-indigo-50 text-indigo-600 border border-indigo-100' : 'bg-slate-50 text-slate-400 border border-slate-100'}`}>
                          {apt.status}
                        </span>
                      </div>

                      <div className="space-y-4 mb-8">
                         <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-2">
                               <User size={12} className="text-slate-300" /> Presiding Professional
                            </p>
                            <p className="text-xl font-black text-slate-800 tracking-tighter uppercase italic group-hover:text-indigo-600 transition-colors">DR. {apt.doctorName}</p>
                         </div>
                         <div className="flex items-center gap-10">
                            <div>
                               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-2">
                                  <Clock size={12} className="text-slate-300" /> Slot
                               </p>
                               <p className="text-lg font-black text-slate-700 font-mono italic">{apt.time}</p>
                            </div>
                            <div>
                               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-2">
                                  <Calendar size={12} className="text-slate-300" /> Date
                               </p>
                               <p className="text-lg font-black text-slate-700 italic">{apt.date}</p>
                            </div>
                         </div>
                         <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Protocol Type</p>
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-tight">{apt.type}</p>
                         </div>
                      </div>

                      <div className="pt-6 border-t border-slate-50 flex items-center gap-3">
                         {apt.status === 'scheduled' && (
                           <>
                             <Link 
                               to="/telemedicine" 
                               className="flex-1 bg-indigo-600 text-white font-black py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-900 transition-all text-center shadow-lg shadow-indigo-100 active:scale-95"
                             >
                               Join Node
                             </Link>
                             <button 
                               onClick={() => cancelAppointment(apt.id)}
                               className="px-4 py-4 bg-slate-50 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-2xl transition-all shadow-sm active:scale-90"
                               title="Cancel Protocol"
                             >
                               <X size={20} />
                             </button>
                           </>
                         )}
                         {apt.status === 'completed' && (
                           <div className="w-full flex items-center justify-center gap-2 text-green-600 bg-green-50/50 py-4 rounded-2xl border border-green-100">
                              <CheckCircle2 size={16} />
                              <span className="text-[10px] font-black uppercase tracking-widest">Protocol Finalized</span>
                           </div>
                         )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-32 bg-white rounded-[3rem] border-2 border-dashed border-slate-100 animate-in fade-in zoom-in duration-700">
                   <div className="w-20 h-20 bg-slate-50 text-slate-200 rounded-[2rem] flex items-center justify-center mb-8">
                      <Calendar size={40} />
                   </div>
                   <h2 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic mb-3">No Scheduled Events</h2>
                   <p className="text-slate-400 max-w-sm mx-auto text-xs font-bold uppercase tracking-widest italic mb-10 leading-loose">
                      Your clinical timeline is currently empty. Initialize a new session request to connect with a medical professional.
                   </p>
                   <button 
                    onClick={() => setIsBooking(true)}
                    className="flex items-center gap-3 px-10 py-5 bg-slate-900 text-white rounded-[1.5rem] text-[10px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-2xl shadow-slate-900/20"
                   >
                     <Plus size={18} /> Initialize Session Node
                   </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Consultation Payment Modal */}
        {paymentModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-[3rem] shadow-2xl overflow-hidden w-full max-w-md border border-slate-100">
              <div className="px-8 py-6 bg-indigo-600 text-white flex justify-between items-center relative overflow-hidden">
                <div className="absolute top-[-50%] right-[-10%] opacity-20 pointer-events-none">
                  <Pill size={200} />
                </div>
                <div className="flex items-center gap-3 relative z-10">
                  <div className="p-2.5 bg-white/20 rounded-xl backdrop-blur-xl border border-white/20">
                    <Pill size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-black tracking-tighter uppercase italic leading-none">Consultation Fee</h2>
                    <p className="text-[10px] text-indigo-100 font-bold uppercase tracking-widest mt-1">Secure Payment Gateway</p>
                  </div>
                </div>
                <button onClick={() => setPaymentModalOpen(false)} className="p-2 hover:bg-white/20 rounded-2xl transition-colors relative z-10">
                  <X size={24} />
                </button>
              </div>

              <div className="p-8 space-y-6">
                {paymentError && (
                  <div className="rounded-xl p-4 bg-rose-50 border border-rose-100 text-rose-700 text-sm font-medium">
                    <AlertCircle size={16} className="mr-2" /> {paymentError}
                  </div>
                )}

                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-indigo-50 border border-indigo-100 rounded-2xl">
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Consultation Fee</p>
                      <p className="text-lg font-bold text-slate-800">₹{consultationFee?.consultationFee}</p>
                    </div>
                    <span className="text-[10px] font-black text-indigo-600 bg-indigo-100 px-3 py-1 rounded-full uppercase tracking-widest">INR</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="space-y-2">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Platform Fee</p>
                      <p className="text-sm font-bold text-slate-600">₹{consultationFee?.platformEarnings}</p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Doctor Earnings</p>
                      <p className="text-sm font-bold text-emerald-600">₹{consultationFee?.doctorEarnings}</p>
                    </div>
                  </div>

                  {razorpayOrder && (
                    <div className="pt-4">
                      <button
                        onClick={openRazorpayCheckout}
                        disabled={isVerifyingPayment || !razorpayOrder}
                        className={`w-full py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-lg shadow-indigo-200 transition-all active:scale-95 flex items-center justify-center gap-3 ${isVerifyingPayment || !razorpayOrder ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-slate-900'}`}
                      >
                        {isVerifyingPayment ? (
                          <span className="flex items-center gap-2">
                            <Loader2 size={20} className="animate-spin" /> Verifying Payment…
                          </span>
                        ) : (
                          <>
                            <Pill size={20} className="text-white" />
                            Pay ₹{consultationFee?.consultationFee} & Confirm
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
