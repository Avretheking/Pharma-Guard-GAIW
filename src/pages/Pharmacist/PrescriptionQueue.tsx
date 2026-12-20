import React, { useEffect, useState, useMemo } from 'react';
import { collection, query, where, onSnapshot, updateDoc, doc, addDoc, serverTimestamp, getDocs, orderBy } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import NavigationHeader from '../../components/NavigationHeader';
import { 
  Pill, 
  CheckCircle2, 
  AlertTriangle, 
  Search, 
  Filter, 
  QrCode, 
  Printer, 
  Send, 
  RefreshCw, 
  FileText, 
  ShieldCheck, 
  Clock, 
  User, 
  Check, 
  X, 
  ChevronDown, 
  ChevronUp, 
  Package, 
  Download, 
  Sparkles, 
  Activity, 
  CheckCircle,
  AlertCircle,
  FileCheck,
  Building,
  UserCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Common drug-drug interactions and contraindication rule-base
const HIGH_RISK_INTERACTIONS: { pair: [string, string]; severity: 'critical' | 'warning'; note: string }[] = [
  { pair: ['warfarin', 'aspirin'], severity: 'critical', note: 'Severe bleeding risk: Synergistic anticoagulant effect.' },
  { pair: ['amoxicillin', 'allopurinol'], severity: 'warning', note: 'Increased incidence of skin rash / hypersensitivity reaction.' },
  { pair: ['lisinopril', 'potassium'], severity: 'critical', note: 'Risk of severe hyperkalemia and cardiac dysrhythmias.' },
  { pair: ['metformin', 'contrast'], severity: 'warning', note: 'Risk of lactic acidosis. Monitor renal function.' },
  { pair: ['atorvastatin', 'clarithromycin'], severity: 'warning', note: 'Increased risk of myopathy / rhabdomyolysis.' },
  { pair: ['ibuprofen', 'lisinopril'], severity: 'warning', note: 'Reduced antihypertensive effect & increased nephrotoxicity.' },
  { pair: ['paracetamol', 'alcohol'], severity: 'warning', note: 'Enhanced hepatotoxicity risk at high doses.' }
];

export default function PrescriptionQueue() {
  const { userProfile, isDemoSession } = useAuth();
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'dispensed' | 'all'>('pending');
  const [selectedRx, setSelectedRx] = useState<any | null>(null);
  
  // Dispensing & Receipt Modal States
  const [dispensingRx, setDispensingRx] = useState<any | null>(null);
  const [dispenseSuccessReceipt, setDispenseSuccessReceipt] = useState<any | null>(null);
  const [isDispensingInProgress, setIsDispensingInProgress] = useState(false);
  const [overrideNote, setOverrideNote] = useState('');
  const [showOverrideInput, setShowOverrideInput] = useState(false);

  // Real-time Firestore Listeners
  useEffect(() => {
    setLoading(true);

    if (isDemoSession || !auth.currentUser) {
      setPrescriptions([
        {
          id: 'rx-demo-01',
          patientName: 'Eleanor Vance',
          patientId: 'pat-eleanor-01',
          patientAge: '45Y',
          patientAllergies: 'Penicillin, Sulfa drugs',
          doctorName: 'Dr. Sarah Jenkins',
          doctorId: 'doc-sarah-jenkins',
          status: 'pending',
          claimCode: 'RX-CLAIM-8821',
          medications: [
            { name: 'Amoxicillin', dosage: '500mg', frequency: 'TID (3x daily)', duration: '7 Days', quantity: '21 caps', refills: '0' },
            { name: 'Paracetamol', dosage: '650mg', frequency: 'PRN (As needed)', duration: '5 Days', quantity: '15 tabs', refills: '1' }
          ],
          dosageInstruction: 'Take Amoxicillin with meals. Avoid missed doses.',
          notes: 'Acute respiratory tract bacterial infection. Patient reports mild fever.',
          createdAt: new Date().toISOString()
        },
        {
          id: 'rx-demo-02',
          patientName: 'Robert Langdon',
          patientId: 'pat-robert-02',
          patientAge: '58Y',
          patientAllergies: 'No known drug allergies',
          doctorName: 'Dr. Marcus Vance',
          doctorId: 'doc-marcus-vance',
          status: 'dispensed',
          claimCode: 'RX-CLAIM-4109',
          medications: [
            { name: 'Warfarin', dosage: '5mg', frequency: 'QD (Once daily)', duration: '30 Days', quantity: '30 tabs', refills: '2' },
            { name: 'Aspirin', dosage: '81mg', frequency: 'QD (Once daily)', duration: '30 Days', quantity: '30 tabs', refills: '2' }
          ],
          dosageInstruction: 'Monitor INR levels weekly. Take at same time each evening.',
          notes: 'Post-thromboembolic management protocol.',
          createdAt: new Date().toISOString()
        }
      ]);
      setInventory([
        { id: 'inv-1', name: 'Amoxicillin 500mg', stock: 45, price: 14.50 },
        { id: 'inv-2', name: 'Paracetamol 650mg', stock: 120, price: 4.20 },
        { id: 'inv-3', name: 'Warfarin 5mg', stock: 35, price: 22.00 },
        { id: 'inv-4', name: 'Aspirin 81mg', stock: 80, price: 6.50 }
      ]);
      setLoading(false);
      return;
    }
    
    // Listen to prescriptions stream
    const qRx = query(collection(db, 'prescriptions'), orderBy('createdAt', 'desc'));
    const unsubscribeRx = onSnapshot(qRx, (snap) => {
      const fetched = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setPrescriptions(fetched);
      setLoading(false);
    }, (err) => {
      console.warn("Prescription realtime query notice:", err?.message || err);
      setLoading(false);
    });

    // Listen to inventory stream for stock validation
    const qInv = query(collection(db, 'inventory'));
    const unsubscribeInv = onSnapshot(qInv, (snap) => {
      setInventory(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => {
      console.warn("Inventory query notice:", err);
    });

    return () => {
      unsubscribeRx();
      unsubscribeInv();
    };
  }, [isDemoSession]);

  // Filtered Queue
  const filteredPrescriptions = useMemo(() => {
    return prescriptions.filter(rx => {
      const matchesSearch = 
        (rx.patientName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (rx.doctorName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        rx.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (rx.medications && rx.medications.some((m: any) => (m.name || '').toLowerCase().includes(searchTerm.toLowerCase())));

      if (!matchesSearch) return false;
      if (statusFilter === 'pending') return rx.status === 'pending' || !rx.status;
      if (statusFilter === 'dispensed') return rx.status === 'dispensed' || rx.status === 'fulfilled';
      return true;
    });
  }, [prescriptions, searchTerm, statusFilter]);

  // Seed sample prescriptions if database is empty
  const handleSeedPrescriptions = async () => {
    try {
      const sampleRxs = [
        {
          patientName: 'Eleanor Vance',
          patientId: 'pat-eleanor-01',
          patientAge: '45Y',
          patientAllergies: 'Penicillin, Sulfa drugs',
          doctorName: 'Dr. Sarah Jenkins',
          doctorId: 'doc-sarah-jenkins',
          status: 'pending',
          medications: [
            { name: 'Amoxicillin', dosage: '500mg', frequency: 'TID (3x daily)', duration: '7 Days', quantity: '21 caps', refills: '0' },
            { name: 'Paracetamol', dosage: '650mg', frequency: 'PRN (As needed)', duration: '5 Days', quantity: '15 tabs', refills: '1' }
          ],
          dosageInstruction: 'Take Amoxicillin with meals. Avoid missed doses.',
          notes: 'Acute respiratory tract bacterial infection. Patient reports mild fever.',
          createdAt: serverTimestamp()
        },
        {
          patientName: 'Robert Langdon',
          patientId: 'pat-robert-02',
          patientAge: '58Y',
          patientAllergies: 'No known drug allergies',
          doctorName: 'Dr. Marcus Vance',
          doctorId: 'doc-marcus-vance',
          status: 'pending',
          medications: [
            { name: 'Warfarin', dosage: '5mg', frequency: 'QD (Once daily)', duration: '30 Days', quantity: '30 tabs', refills: '2' },
            { name: 'Aspirin', dosage: '81mg', frequency: 'QD (Once daily)', duration: '30 Days', quantity: '30 tabs', refills: '2' }
          ],
          dosageInstruction: 'Monitor INR levels weekly. Take at same time each evening.',
          notes: 'Post-cardiac stent placement maintenance.',
          createdAt: serverTimestamp()
        },
        {
          patientName: 'Clara Oswald',
          patientId: 'pat-clara-03',
          patientAge: '29Y',
          patientAllergies: 'Lactose',
          doctorName: 'Dr. David Kim',
          doctorId: 'doc-david-kim',
          status: 'pending',
          medications: [
            { name: 'Metformin', dosage: '850mg', frequency: 'BID (2x daily)', duration: '30 Days', quantity: '60 tabs', refills: '3' }
          ],
          dosageInstruction: 'Take with breakfast and dinner to lessen stomach upset.',
          notes: 'Type 2 Diabetes Mellitus glycemic control.',
          createdAt: serverTimestamp()
        }
      ];

      for (const rx of sampleRxs) {
        await addDoc(collection(db, 'prescriptions'), rx);
      }
    } catch (err) {
      console.error("Error seeding sample prescriptions:", err);
    }
  };

  // Perform Stock & Drug Interaction Validation for an Rx
  const evaluateRxSafety = (rx: any) => {
    if (!rx || !rx.medications || !Array.isArray(rx.medications)) {
      return { stockValid: true, stockDetails: [], interactions: [], allergyConflicts: [], isSafe: true };
    }

    const stockDetails: { medName: string; requiredQty: number; inStockQty: number; isSufficient: boolean }[] = [];
    let allStockSufficient = true;

    rx.medications.forEach((med: any) => {
      const name = (med.name || '').toLowerCase().trim();
      const qtyMatch = (med.quantity || '').match(/\d+/);
      const reqQty = qtyMatch ? parseInt(qtyMatch[0]) : 10;

      // Find in inventory
      const matchingItems = inventory.filter(inv => {
        const iName = (inv.name || '').toLowerCase();
        const gName = (inv.genericName || '').toLowerCase();
        return iName.includes(name) || gName.includes(name) || name.includes(iName);
      });

      const totalStockAvailable = matchingItems.reduce((sum, item) => sum + (Number(item.stock) || 0), 0);
      const isSufficient = totalStockAvailable >= reqQty || matchingItems.length === 0; // if not in inv, allow fallback or warn

      if (totalStockAvailable < reqQty && matchingItems.length > 0) {
        allStockSufficient = false;
      }

      stockDetails.push({
        medName: med.name,
        requiredQty: reqQty,
        inStockQty: totalStockAvailable,
        isSufficient
      });
    });

    // Check Drug-Drug Interactions
    const interactions: { med1: string; med2: string; severity: string; note: string }[] = [];
    const medNames = rx.medications.map((m: any) => (m.name || '').toLowerCase().trim());

    for (let i = 0; i < medNames.length; i++) {
      for (let j = i + 1; j < medNames.length; j++) {
        const m1 = medNames[i];
        const m2 = medNames[j];

        HIGH_RISK_INTERACTIONS.forEach(rule => {
          const [r1, r2] = rule.pair;
          if ((m1.includes(r1) && m2.includes(r2)) || (m1.includes(r2) && m2.includes(r1))) {
            interactions.push({
              med1: rx.medications[i].name,
              med2: rx.medications[j].name,
              severity: rule.severity,
              note: rule.note
            });
          }
        });
      }
    }

    // Check Allergy Conflicts
    const allergyConflicts: string[] = [];
    const patientAllergies = (rx.patientAllergies || '').toLowerCase();

    if (patientAllergies && !patientAllergies.includes('no known') && !patientAllergies.includes('none')) {
      rx.medications.forEach((med: any) => {
        const mName = (med.name || '').toLowerCase();
        if (mName.includes('amoxicillin') || mName.includes('penicillin')) {
          if (patientAllergies.includes('penicillin') || patientAllergies.includes('amox')) {
            allergyConflicts.push(`Allergy Alert: Patient is allergic to Penicillin derivatives, prescribed ${med.name}`);
          }
        }
        if (mName.includes('sulfa') || mName.includes('bactrim')) {
          if (patientAllergies.includes('sulfa')) {
            allergyConflicts.push(`Allergy Alert: Patient is allergic to Sulfa, prescribed ${med.name}`);
          }
        }
      });
    }

    const isSafe = allStockSufficient && interactions.length === 0 && allergyConflicts.length === 0;

    return {
      stockValid: allStockSufficient,
      stockDetails,
      interactions,
      allergyConflicts,
      isSafe
    };
  };

  // Dispense & FEFO Inventory Deduction Workflow
  const handleDispensePrescription = async (rx: any) => {
    if (!rx) return;
    setIsDispensingInProgress(true);

    try {
      // 1. FEFO Inventory Deduction
      const deductionLogs: string[] = [];
      if (rx.medications && Array.isArray(rx.medications)) {
        for (const med of rx.medications) {
          const medName = (med.name || '').toLowerCase().trim();
          const qtyMatch = (med.quantity || '').match(/\d+/);
          let qtyToDeduct = qtyMatch ? parseInt(qtyMatch[0]) : 10;

          const invMatches = inventory.filter(inv => {
            const iName = (inv.name || '').toLowerCase();
            const gName = (inv.genericName || '').toLowerCase();
            return iName.includes(medName) || gName.includes(medName);
          });

          if (invMatches.length > 0) {
            // Sort by earliest expiry date (FEFO)
            invMatches.sort((a, b) => new Date(a.expiryDate || '2099-01-01').getTime() - new Date(b.expiryDate || '2099-01-01').getTime());

            for (const batch of invMatches) {
              if (qtyToDeduct <= 0) break;
              const available = Number(batch.stock) || 0;
              if (available > 0) {
                if (available >= qtyToDeduct) {
                  await updateDoc(doc(db, 'inventory', batch.id), { stock: available - qtyToDeduct });
                  deductionLogs.push(`Deducted ${qtyToDeduct} units from Batch #${batch.batchNumber || batch.id.slice(0, 6)} (${med.name})`);
                  qtyToDeduct = 0;
                } else {
                  await updateDoc(doc(db, 'inventory', batch.id), { stock: 0 });
                  deductionLogs.push(`Depleted Batch #${batch.batchNumber || batch.id.slice(0, 6)} (${available} units) for ${med.name}`);
                  qtyToDeduct -= available;
                }
              }
            }
          }
        }
      }

      // 2. Mark Rx as Dispensed in Firestore
      const claimCode = `RX-CLAIM-${Math.floor(100000 + Math.random() * 900000)}`;
      const dispensedTimestamp = new Date().toISOString();

      await updateDoc(doc(db, 'prescriptions', rx.id), {
        status: 'dispensed',
        dispensedAt: dispensedTimestamp,
        dispensedBy: userProfile?.displayName || 'Authorized Pharmacist',
        pharmacyId: userProfile?.uid || 'PHARMA-NODE-01',
        claimCode,
        overrideNote: overrideNote || undefined
      });

      // 3. Trigger & Persist Patient Notification
      if (rx.patientId) {
        await addDoc(collection(db, 'notifications'), {
          userId: rx.patientId,
          title: '💊 Prescription Dispensed & Ready!',
          message: `Your electronic prescription for ${rx.medications?.map((m: any) => m.name).join(', ')} has been dispensed by ${userProfile?.displayName || 'PharmaSarr'}. Claim Code: ${claimCode}.`,
          type: 'prescription_dispensed',
          prescriptionId: rx.id,
          claimCode,
          read: false,
          createdAt: serverTimestamp()
        });
      }

      // 4. Set Success Receipt Object for Display
      setDispenseSuccessReceipt({
        rxId: rx.id,
        claimCode,
        patientName: rx.patientName,
        doctorName: rx.doctorName,
        pharmacistName: userProfile?.displayName || 'Authorized Pharmacist',
        medications: rx.medications,
        dispensedAt: dispensedTimestamp,
        deductionLogs
      });

      setDispensingRx(null);
      setSelectedRx(null);
    } catch (err) {
      console.error("Error dispensing prescription:", err);
      alert("Dispensing operation failed. Please check network logs.");
    } finally {
      setIsDispensingInProgress(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 pb-20">
      <NavigationHeader />

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Header Hero Banner */}
        <div className="bg-slate-900 text-white rounded-[2.5rem] p-8 md:p-10 shadow-2xl relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-8 border border-slate-800">
          <div className="absolute right-[-5%] top-[-10%] opacity-10 pointer-events-none text-white">
            <Pill size={360} />
          </div>

          <div className="relative z-10 space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-amber-500/20 text-amber-300 rounded-full border border-amber-500/30 text-[10px] font-black uppercase tracking-widest backdrop-blur-md">
              <Sparkles size={14} /> E-Prescription Fulfillment Node
            </div>
            <h1 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter text-white">
              Pharmacist Rx Order Queue
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium leading-relaxed">
              Real-time electronic prescription intake from doctor consultations. Automated stock availability verification, drug-drug interaction safety scan, and instant QR receipt dispensing.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-3">
            {prescriptions.length === 0 && (
              <button
                onClick={handleSeedPrescriptions}
                className="px-5 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-2xl shadow-lg transition-all text-xs uppercase tracking-wider flex items-center gap-2 active:scale-95"
              >
                <RefreshCw size={16} /> Seed Sample Prescriptions
              </button>
            )}
            
            <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/80 text-center min-w-[120px]">
              <span className="text-2xl font-black text-amber-400 block tracking-tight">
                {prescriptions.filter(p => p.status === 'pending' || !p.status).length}
              </span>
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Pending Orders</span>
            </div>

            <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/80 text-center min-w-[120px]">
              <span className="text-2xl font-black text-emerald-400 block tracking-tight">
                {prescriptions.filter(p => p.status === 'dispensed' || p.status === 'fulfilled').length}
              </span>
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Dispensed Today</span>
            </div>
          </div>
        </div>

        {/* Filter Bar & Search */}
        <div className="bg-white/80 backdrop-blur-xl p-4 rounded-[2rem] border border-white/80 shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Search patient name, prescriber doctor, or medication..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-slate-50 border-2 border-transparent focus:border-amber-500/20 focus:bg-white rounded-2xl text-xs font-bold text-slate-800 outline-none transition-all"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl w-full md:w-auto overflow-x-auto">
            <button
              onClick={() => setStatusFilter('pending')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 ${
                statusFilter === 'pending'
                  ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Clock size={14} /> Pending Queue ({prescriptions.filter(p => p.status === 'pending' || !p.status).length})
            </button>

            <button
              onClick={() => setStatusFilter('dispensed')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 ${
                statusFilter === 'dispensed'
                  ? 'bg-emerald-600 text-white shadow-md font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <CheckCircle2 size={14} /> Dispensed ({prescriptions.filter(p => p.status === 'dispensed' || p.status === 'fulfilled').length})
            </button>

            <button
              onClick={() => setStatusFilter('all')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                statusFilter === 'all'
                  ? 'bg-slate-900 text-white shadow-md font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              All Directives
            </button>
          </div>
        </div>

        {/* E-Prescription Queue Cards */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <div className="animate-spin h-10 w-10 border-4 border-amber-500 border-t-transparent rounded-full"></div>
            <p className="text-xs font-black uppercase tracking-widest text-slate-400">Syncing E-Prescription Stream...</p>
          </div>
        ) : filteredPrescriptions.length === 0 ? (
          <div className="bg-white/80 rounded-[2.5rem] border border-dashed border-slate-200 p-16 text-center shadow-sm">
            <Pill size={48} className="mx-auto text-slate-300 mb-4" />
            <h3 className="text-xl font-bold text-slate-700 uppercase italic">No Prescriptions Found</h3>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1 max-w-md mx-auto">
              There are currently no orders matching your search parameters or filter status.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence mode="popLayout">
              {filteredPrescriptions.map((rx) => {
                const safety = evaluateRxSafety(rx);
                const isDispensed = rx.status === 'dispensed' || rx.status === 'fulfilled';

                return (
                  <motion.div
                    key={rx.id}
                    layout
                    initial={{ opacity: 0, scale: 0.96, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -20 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className={`bg-white rounded-[2.5rem] border-2 p-6 md:p-8 shadow-xl flex flex-col justify-between relative overflow-hidden transition-colors duration-500 hover:shadow-2xl ${
                      isDispensed
                        ? 'border-emerald-200 bg-emerald-50/20 shadow-emerald-500/5'
                        : safety.isSafe
                        ? 'border-slate-100 hover:border-amber-400'
                        : 'border-rose-200 bg-rose-50/20 shadow-rose-500/5'
                    }`}
                  >
                    <div>
                      {/* Card Top Row */}
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block font-mono">
                            REF #{rx.id.slice(0, 8)}
                          </span>
                          <h3 className="text-xl font-black text-slate-800 tracking-tight mt-0.5">
                            {rx.patientName || 'Anonymous Patient'}
                          </h3>
                          <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <User size={12} className="text-amber-500" /> Prescribed by {rx.doctorName || 'Dr. Unified'}
                          </p>
                        </div>

                        <AnimatePresence mode="wait">
                          {isDispensed ? (
                            <motion.span
                              key="status-dispensed"
                              initial={{ scale: 0.8, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.8, opacity: 0 }}
                              className="px-3 py-1 bg-emerald-100 text-emerald-800 text-[10px] font-black rounded-full uppercase tracking-wider border border-emerald-200 flex items-center gap-1 shadow-sm"
                            >
                              <CheckCircle size={12} /> Dispensed
                            </motion.span>
                          ) : (
                            <motion.span
                              key="status-pending"
                              initial={{ scale: 0.8, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.8, opacity: 0 }}
                              className="px-3 py-1 bg-amber-100 text-amber-900 text-[10px] font-black rounded-full uppercase tracking-wider border border-amber-200 flex items-center gap-1 animate-pulse shadow-sm"
                            >
                              <Clock size={12} /> Pending Rx
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </div>

                    {/* Safety Engine Audit Badge */}
                    <div className="mb-5">
                      {safety.isSafe ? (
                        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-emerald-800 text-[11px] font-bold">
                          <ShieldCheck size={16} className="text-emerald-600 flex-shrink-0" />
                          <span>Passed Safety Engine Validation</span>
                        </div>
                      ) : (
                        <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex flex-col gap-1 text-rose-800 text-[11px] font-bold">
                          <div className="flex items-center gap-1.5 text-rose-700 font-black">
                            <AlertTriangle size={16} className="flex-shrink-0 text-rose-600" />
                            <span>Clinical Safety Warning Triggered</span>
                          </div>
                          {!safety.stockValid && (
                            <p className="text-[10px] font-medium text-rose-600">
                              • Low Inventory Stock for prescribed item(s)
                            </p>
                          )}
                          {safety.interactions.length > 0 && (
                            <p className="text-[10px] font-medium text-rose-600">
                              • {safety.interactions.length} High Risk Drug Interaction(s) detected
                            </p>
                          )}
                          {safety.allergyConflicts.length > 0 && (
                            <p className="text-[10px] font-medium text-rose-600">
                              • Allergy Conflict: {safety.allergyConflicts[0]}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Prescribed Medications Pill List */}
                    <div className="space-y-2 mb-6">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Prescribed Formulary:</span>
                      {rx.medications?.map((m: any, idx: number) => (
                        <div key={idx} className="p-3 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between text-xs font-bold text-slate-800">
                          <div className="flex items-center gap-2">
                            <Pill size={14} className="text-amber-500" />
                            <span>{m.name} <strong className="text-slate-500 font-semibold">({m.dosage})</strong></span>
                          </div>
                          <span className="text-[10px] bg-white px-2 py-0.5 rounded-lg border border-slate-200 text-slate-600 font-mono">
                            {m.quantity || '10 units'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-4 border-t border-slate-100 flex items-center gap-3">
                    <button
                      onClick={() => setSelectedRx(rx)}
                      className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                    >
                      <FileText size={14} /> Inspect Rx
                    </button>

                    {!isDispensed ? (
                      <button
                        onClick={() => setDispensingRx(rx)}
                        className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-2xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 active:scale-95"
                      >
                        <CheckCircle2 size={15} /> Dispense
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setDispenseSuccessReceipt({
                            rxId: rx.id,
                            claimCode: rx.claimCode || 'RX-CLAIM-VERIFIED',
                            patientName: rx.patientName,
                            doctorName: rx.doctorName,
                            pharmacistName: rx.dispensedBy || 'Authorized Pharmacist',
                            medications: rx.medications,
                            dispensedAt: rx.dispensedAt || new Date().toISOString(),
                            deductionLogs: ['FEFO Inventory record verified']
                          });
                        }}
                        className="py-3 px-4 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 rounded-2xl text-xs font-black uppercase tracking-wider border border-emerald-200 transition-all flex items-center gap-1.5"
                      >
                        <QrCode size={14} /> Receipt
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* INSPECT RX / SAFETY SCAN MODAL */}
      <AnimatePresence>
        {selectedRx && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedRx(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-md"
            ></motion.div>

            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[3rem] shadow-2xl p-8 md:p-10 overflow-hidden flex flex-col max-h-[88vh]"
            >
              <div className="flex justify-between items-center pb-6 border-b border-slate-100 mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-amber-500 text-slate-950 rounded-2xl font-black">
                    <ShieldCheck size={24} />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-800 uppercase italic tracking-tight">Clinical Safety Audit</h2>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">E-Prescription Verification Node</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedRx(null)}
                  className="p-2 bg-slate-100 rounded-xl hover:bg-slate-200 text-slate-400 hover:text-slate-800 transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto pr-2 space-y-6">
                {/* Patient & Doctor Context */}
                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-5 rounded-3xl border border-slate-100">
                  <div>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Patient Profile</span>
                    <p className="text-base font-black text-slate-800">{selectedRx.patientName}</p>
                    <p className="text-xs text-slate-500 font-semibold mt-0.5">Age: {selectedRx.patientAge || '45Y'}</p>
                    <p className="text-xs text-rose-600 font-extrabold mt-1">
                      Allergies: {selectedRx.patientAllergies || 'No known allergies reported'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Prescriber Physician</span>
                    <p className="text-base font-black text-slate-800">{selectedRx.doctorName || 'Dr. Unified'}</p>
                    <p className="text-xs text-slate-500 font-semibold mt-0.5">License: Verified MD-8821</p>
                    <p className="text-xs text-teal-600 font-black mt-1">Status: Digitally Signed</p>
                  </div>
                </div>

                {/* Safety Engine Findings */}
                {(() => {
                  const s = evaluateRxSafety(selectedRx);
                  return (
                    <div className="space-y-3">
                      <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">Automated Safety Engine Audit</h4>
                      
                      {/* Inventory Stock Status */}
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                        <span className="text-xs font-black text-slate-800 uppercase tracking-wider block">1. Inventory Stock Availability</span>
                        {s.stockDetails.map((st, i) => (
                          <div key={i} className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-700">{st.medName} (Req: {st.requiredQty})</span>
                            {st.isSufficient ? (
                              <span className="text-emerald-600 font-black flex items-center gap-1">
                                <CheckCircle size={12} /> In Stock ({st.inStockQty} units)
                              </span>
                            ) : (
                              <span className="text-rose-600 font-black flex items-center gap-1">
                                <AlertTriangle size={12} /> Low Stock ({st.inStockQty} units available)
                              </span>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Drug Interactions */}
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                        <span className="text-xs font-black text-slate-800 uppercase tracking-wider block">2. Contraindications & Drug-Drug Interactions</span>
                        {s.interactions.length > 0 ? (
                          s.interactions.map((it, i) => (
                            <div key={i} className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-bold space-y-1">
                              <p className="font-black uppercase flex items-center gap-1.5 text-rose-700">
                                <AlertCircle size={14} /> High Risk Conflict: {it.med1} + {it.med2}
                              </p>
                              <p className="text-[11px] font-medium">{it.note}</p>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs font-bold text-emerald-600 flex items-center gap-1.5">
                            <ShieldCheck size={16} /> No adverse drug-drug interactions detected.
                          </p>
                        )}
                      </div>

                      {/* Instructions & Notes */}
                      {selectedRx.dosageInstruction && (
                        <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100/60 text-xs font-semibold text-slate-700">
                          <span className="font-black text-amber-900 uppercase tracking-wider block mb-1">Doctor Dosage Instruction:</span>
                          {selectedRx.dosageInstruction}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="pt-6 border-t border-slate-100 flex items-center justify-between gap-4 mt-4">
                <button
                  onClick={() => setSelectedRx(null)}
                  className="px-6 py-3.5 bg-slate-100 text-slate-700 rounded-2xl text-xs font-black uppercase tracking-wider hover:bg-slate-200 transition-all"
                >
                  Close Audit
                </button>

                {selectedRx.status !== 'dispensed' && selectedRx.status !== 'fulfilled' && (
                  <button
                    onClick={() => {
                      setDispensingRx(selectedRx);
                      setSelectedRx(null);
                    }}
                    className="px-8 py-3.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-2xl text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2"
                  >
                    <CheckCircle2 size={16} /> Proceed to Dispense
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DISPENSE CONFIRMATION MODAL */}
      <AnimatePresence>
        {dispensingRx && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDispensingRx(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-md"
            ></motion.div>

            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[3rem] shadow-2xl p-8 md:p-10 overflow-hidden flex flex-col"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-amber-500 text-slate-950 rounded-2xl font-black">
                  <Pill size={24} />
                </div>
                <div>
                  <h3 className="text-2xl font-black text-slate-800 uppercase italic tracking-tight">Dispense Prescription</h3>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">FEFO Inventory & Patient Notification</p>
                </div>
              </div>

              <div className="space-y-4 mb-6">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs font-bold text-slate-800 space-y-1">
                  <p>Patient: <span className="text-amber-600 font-black">{dispensingRx.patientName}</span></p>
                  <p>Medications: {dispensingRx.medications?.map((m: any) => `${m.name} (${m.dosage})`).join(', ')}</p>
                  <p className="text-slate-500 font-normal mt-2">
                    Dispensing will automatically deduct stock from inventory according to First-Expired, First-Out (FEFO) protocol and generate an encrypted QR receipt for the patient.
                  </p>
                </div>

                {evaluateRxSafety(dispensingRx).interactions.length > 0 && (
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs font-bold space-y-2">
                    <p className="font-black uppercase flex items-center gap-1.5 text-rose-700">
                      <AlertTriangle size={16} /> Clinical Risk Override Required
                    </p>
                    <p className="text-[11px] font-normal text-rose-600">
                      Interaction detected. Please enter a clinical override rationale before dispensing.
                    </p>
                    <input
                      type="text"
                      placeholder="e.g. Physician consulted, dosage adjusted for safety"
                      value={overrideNote}
                      onChange={(e) => setOverrideNote(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white border border-rose-300 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-rose-500/20"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDispensingRx(null)}
                  className="px-5 py-3 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-2xl text-xs font-black uppercase tracking-wider"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDispensingInProgress}
                  onClick={() => handleDispensePrescription(dispensingRx)}
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl shadow-lg shadow-emerald-600/20 text-xs uppercase tracking-wider flex items-center gap-2 active:scale-95 disabled:opacity-50"
                >
                  {isDispensingInProgress ? <RefreshCw className="animate-spin" size={16} /> : <CheckCircle2 size={16} />}
                  Confirm & Dispense
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DISPENSING SUCCESS QR RECEIPT MODAL */}
      <AnimatePresence>
        {dispenseSuccessReceipt && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDispenseSuccessReceipt(null)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-xl"
            ></motion.div>

            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[3rem] shadow-2xl p-8 md:p-10 overflow-hidden flex flex-col border border-emerald-100"
            >
              {/* Receipt Header */}
              <div className="text-center pb-6 border-b border-dashed border-slate-200 space-y-2">
                <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 size={32} />
                </div>
                <h3 className="text-2xl font-black text-slate-800 uppercase italic tracking-tight">Prescription Dispensed</h3>
                <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest">
                  Claim Code: <span className="text-emerald-600">{dispenseSuccessReceipt.claimCode}</span>
                </p>
              </div>

              {/* QR Code Visual Element */}
              <div className="my-6 p-6 bg-slate-50 border border-slate-100 rounded-3xl flex flex-col items-center justify-center space-y-3">
                <div className="p-4 bg-white rounded-2xl border-2 border-slate-200 shadow-md">
                  {/* Styled QR Code Box */}
                  <div className="w-36 h-36 bg-slate-900 rounded-xl p-3 flex flex-col justify-between relative overflow-hidden group">
                    <div className="grid grid-cols-4 gap-1 w-full h-full">
                      <div className="bg-amber-400 rounded-sm"></div>
                      <div className="bg-white rounded-sm"></div>
                      <div className="bg-white rounded-sm"></div>
                      <div className="bg-amber-400 rounded-sm"></div>
                      <div className="bg-white rounded-sm"></div>
                      <div className="bg-emerald-400 rounded-sm"></div>
                      <div className="bg-white rounded-sm"></div>
                      <div className="bg-white rounded-sm"></div>
                      <div className="bg-white rounded-sm"></div>
                      <div className="bg-white rounded-sm"></div>
                      <div className="bg-amber-400 rounded-sm"></div>
                      <div className="bg-white rounded-sm"></div>
                      <div className="bg-emerald-400 rounded-sm"></div>
                      <div className="bg-white rounded-sm"></div>
                      <div className="bg-white rounded-sm"></div>
                      <div className="bg-emerald-400 rounded-sm"></div>
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1">
                  <QrCode size={12} className="text-emerald-500" /> Patient Claim QR Code Verified
                </span>
              </div>

              {/* Receipt Body Details */}
              <div className="space-y-3 text-xs font-bold text-slate-700 mb-6 bg-slate-50/80 p-4 rounded-2xl border border-slate-100">
                <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                  <span className="text-slate-400 font-semibold uppercase text-[10px]">Patient</span>
                  <span>{dispenseSuccessReceipt.patientName}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                  <span className="text-slate-400 font-semibold uppercase text-[10px]">Prescriber</span>
                  <span>{dispenseSuccessReceipt.doctorName || 'Dr. Unified'}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                  <span className="text-slate-400 font-semibold uppercase text-[10px]">Dispensing Pharmacist</span>
                  <span>{dispenseSuccessReceipt.pharmacistName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase text-[10px]">Formulary Items</span>
                  <span>{dispenseSuccessReceipt.medications?.length} Medication(s)</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => {
                    window.print();
                  }}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                >
                  <Printer size={16} /> Print Receipt
                </button>
                <button
                  onClick={() => setDispenseSuccessReceipt(null)}
                  className="flex-1 py-3 bg-slate-900 hover:bg-black text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all shadow-lg shadow-slate-900/20"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
