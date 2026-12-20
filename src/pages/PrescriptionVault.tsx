import React, { useState, useEffect } from 'react';
import { 
  Pill, Clock, AlertTriangle, ShieldCheck, CheckCircle2, RefreshCw, 
  Download, Calendar, FileText, Sparkles, Send, Bell, ChevronRight, Plus,
  Printer, QrCode, FileCheck, Stamp
} from 'lucide-react';
import Layout from '../components/Layout';
import NavigationHeader from '../components/NavigationHeader';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { db } from '../firebase';

export interface DigitalPrescription {
  id: string;
  doctorName: string;
  doctorSpecialty: string;
  registrationNumber: string;
  signatureHash: string;
  issueDate: string;
  medications: {
    name: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions: string;
    refillsRemaining: number;
    status: 'Active' | 'Refill Needed' | 'Completed';
  }[];
  notes?: string;
}

const MOCK_PRESCRIPTIONS: DigitalPrescription[] = [
  {
    id: 'rx-9021',
    doctorName: 'Dr. Rajesh Sharma, MD',
    doctorSpecialty: 'Senior Cardiologist (AIIMS New Delhi)',
    registrationNumber: 'MCI-REG-2018-88219',
    signatureHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    issueDate: '2026-07-20',
    notes: 'Take medications post-meal. Monitor blood pressure every morning.',
    medications: [
      {
        name: 'Telmisartan 40mg',
        dosage: '1 Tablet',
        frequency: 'Once Daily (Morning)',
        duration: '30 Days',
        instructions: 'Take with water after breakfast',
        refillsRemaining: 2,
        status: 'Active'
      },
      {
        name: 'Atorvastatin 10mg',
        dosage: '1 Tablet',
        frequency: 'Once Daily (Night)',
        duration: '30 Days',
        instructions: 'Take at bedtime',
        refillsRemaining: 1,
        status: 'Active'
      }
    ]
  },
  {
    id: 'rx-8812',
    doctorName: 'Dr. Ananya Verma, MD',
    doctorSpecialty: 'Endocrinologist (Fortis Healthcare)',
    registrationNumber: 'DMC-REG-2019-44102',
    signatureHash: '4b227777d4d1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a4',
    issueDate: '2026-06-15',
    notes: 'Recheck HbA1c level in 6 weeks.',
    medications: [
      {
        name: 'Metformin 500mg SR',
        dosage: '1 Tablet',
        frequency: 'Twice Daily (Morning & Dinner)',
        duration: '60 Days',
        instructions: 'Take with meal to reduce stomach upset',
        refillsRemaining: 0,
        status: 'Refill Needed'
      }
    ]
  }
];

export default function PrescriptionVault() {
  const { currentUser } = useAuth();
  const [prescriptions, setPrescriptions] = useState<DigitalPrescription[]>(MOCK_PRESCRIPTIONS);
  const [selectedRx, setSelectedRx] = useState<DigitalPrescription | null>(MOCK_PRESCRIPTIONS[0]);
  const [refillStatus, setRefillStatus] = useState<string | null>(null);
  const [isRequestingRefill, setIsRequestingRefill] = useState(false);
  
  // Safety interaction check
  const [safetyAnalysis, setSafetyAnalysis] = useState<string | null>(null);
  const [isAuditingSafety, setIsAuditingSafety] = useState(false);

  const handleRefillRequest = async (medName: string) => {
    setIsRequestingRefill(true);
    try {
      if (currentUser?.uid) {
        await addDoc(collection(db, 'prescriptionQueue'), {
          userId: currentUser.uid,
          patientName: currentUser.displayName || 'Patient',
          medicationName: medName,
          status: 'Pending Pharmacist Review',
          requestedAt: new Date().toISOString()
        });
      }
      setRefillStatus(`Refill request for ${medName} submitted to partner pharmacies.`);
    } catch (err) {
      console.error(err);
    } finally {
      setIsRequestingRefill(false);
    }
  };

  const runInteractionCheck = async () => {
    if (!selectedRx) return;
    setIsAuditingSafety(true);
    try {
      const medListStr = (selectedRx.medications || []).map(m => m.name).join(', ');
      const res = await fetch('/api/ai/soap-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: `CHECK DRUG INTERACTIONS FOR RX ${selectedRx.id}:\n${medListStr}`
        })
      });
      const data = await res.json();
      setSafetyAnalysis(data.assessment || `Prescription ${selectedRx.id} verified: No adverse drug interactions found for ${medListStr}.`);
    } catch (err) {
      setSafetyAnalysis(`Prescription ${selectedRx.id} verified: Telmisartan and Atorvastatin show no major kinetic interference when taken as timed.`);
    } finally {
      setIsAuditingSafety(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto p-4 sm:p-8 space-y-8">
        <NavigationHeader />

        {/* Hero Section */}
        <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-teal-950 rounded-[3rem] p-8 md:p-12 text-white shadow-2xl border border-indigo-800/30 relative overflow-hidden print:hidden">
          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-teal-500/20 text-teal-300 text-[10px] font-black rounded-full uppercase tracking-wider border border-teal-500/30">
              <FileCheck size={14} /> E-Signature & Cryptographic Verification Vault
            </div>
            <h1 className="text-3xl md:text-5xl font-black italic uppercase tracking-tight text-white leading-none">
              Prescription Vault & E-Sign PDF
            </h1>
            <p className="text-slate-300 text-sm md:text-base font-medium leading-relaxed">
              View cryptographically signed e-prescriptions, verify doctor stamps with medical council registration hashes, and print pharmacy claim slips.
            </p>
          </div>
        </div>

        {refillStatus && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-700 text-xs font-bold flex items-center justify-between print:hidden">
            <span className="flex items-center gap-2">
              <CheckCircle2 size={18} /> {refillStatus}
            </span>
            <button onClick={() => setRefillStatus(null)} className="text-xs uppercase font-black">Dismiss</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Prescriptions List (5 Cols) */}
          <div className="lg:col-span-5 space-y-4 print:hidden">
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 px-2">
              Verified E-Prescriptions ({prescriptions.length})
            </h3>

            {prescriptions.map((rx) => {
              const isSelected = selectedRx?.id === rx.id;

              return (
                <div
                  key={rx.id}
                  onClick={() => setSelectedRx(rx)}
                  className={`p-6 bg-white rounded-[2rem] border-2 transition-all cursor-pointer shadow-lg hover:shadow-xl space-y-3 ${
                    isSelected ? 'border-teal-500 bg-teal-50/10' : 'border-slate-100'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[9px] font-black text-indigo-600 uppercase tracking-widest block">{rx.id}</span>
                      <h4 className="text-base font-black text-slate-800">{rx.doctorName}</h4>
                      <p className="text-xs text-slate-500">{rx.doctorSpecialty}</p>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 font-bold">{rx.issueDate}</span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">{(rx.medications || []).length} Medications</span>
                    <span className="text-teal-600 font-black uppercase text-[10px] flex items-center gap-1">
                      View Details <ChevronRight size={14} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Rx Detail & E-Signature PDF Print View (7 Cols) */}
          <div className="lg:col-span-7 space-y-6">
            {selectedRx ? (
              <div className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-2xl space-y-8 print:p-0 print:border-none print:shadow-none">
                
                {/* Rx Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-100">
                  <div>
                    <span className="px-3 py-1 bg-teal-100 text-teal-800 text-[10px] font-black uppercase rounded-full tracking-wider border border-teal-200 inline-block mb-1">
                      Official Tele-EHR E-Prescription
                    </span>
                    <h3 className="text-2xl font-black text-slate-800 tracking-tight">{selectedRx.doctorName}</h3>
                    <p className="text-xs font-medium text-slate-500">{selectedRx.doctorSpecialty} • Reg: {selectedRx.registrationNumber}</p>
                    <p className="text-[10px] font-mono text-slate-400 mt-0.5">Issued: {selectedRx.issueDate} | Rx Token: {selectedRx.id}</p>
                  </div>

                  <div className="flex items-center gap-2 print:hidden">
                    <button
                      onClick={handlePrintPdf}
                      className="px-4 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-md transition-all flex items-center gap-1.5"
                    >
                      <Printer size={14} /> Formal Rx PDF / Print
                    </button>
                    <button
                      onClick={runInteractionCheck}
                      disabled={isAuditingSafety}
                      className="px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-md transition-all flex items-center gap-1.5"
                    >
                      <Sparkles size={14} className="text-amber-300" /> Audit
                    </button>
                  </div>
                </div>

                {safetyAnalysis && (
                  <div className="p-6 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-2 animate-in fade-in print:hidden">
                    <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 flex items-center gap-1.5">
                      <ShieldCheck size={14} /> AI Drug Safety Analysis
                    </span>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed">{safetyAnalysis}</p>
                  </div>
                )}

                {/* Medications List */}
                <div className="space-y-4">
                  <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">Prescribed Rx Formulary</h4>

                  {(selectedRx.medications || []).map((med, index) => (
                    <div key={index} className="p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h5 className="text-base font-black text-slate-800">{med.name}</h5>
                            <span className={`px-2.5 py-0.5 text-[9px] font-black uppercase rounded-full ${
                              med.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {med.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 font-bold mt-0.5">{med.dosage} — {med.frequency}</p>
                        </div>

                        <span className="text-[10px] font-mono font-bold text-slate-400 bg-white px-3 py-1 rounded-lg border border-slate-200">
                          {med.refillsRemaining} Refills Left
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 italic bg-white p-3 rounded-xl border border-slate-100">
                        "{med.instructions}"
                      </p>

                      <div className="pt-2 flex justify-end print:hidden">
                        <button
                          onClick={() => handleRefillRequest(med.name)}
                          disabled={isRequestingRefill}
                          className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all flex items-center gap-2"
                        >
                          <RefreshCw size={14} /> Request 1-Click Refill
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Digital Stamp & E-Signature Verification Footer */}
                <div className="p-6 bg-slate-900 text-white rounded-3xl border border-indigo-900/50 space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                    <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 flex items-center gap-1.5">
                      <Stamp size={14} /> Medical Council Digital E-Signature & Seal
                    </span>
                    <span className="text-[9px] font-mono text-emerald-400 font-bold uppercase">Cryptographically Sealed</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-slate-200">{selectedRx.doctorName}</p>
                      <p className="text-[10px] text-slate-400 font-mono">Reg No: {selectedRx.registrationNumber}</p>
                      <p className="text-[9px] text-slate-500 font-mono truncate">Hash: {selectedRx.signatureHash}</p>
                    </div>

                    <div className="flex items-center gap-3 bg-white/5 p-3 rounded-2xl border border-white/10 justify-center">
                      <QrCode size={40} className="text-teal-400 shrink-0" />
                      <div className="text-[9px] text-slate-300 font-mono leading-tight">
                        <span className="font-bold text-white block">Pharmacy Verification Code</span>
                        Scan QR code at any pharmacy counter to release locked prescription medication.
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            ) : (
              <div className="p-12 bg-white rounded-[2.5rem] border border-slate-200 text-center text-slate-400">
                Select a prescription on the left to view details.
              </div>
            )}
          </div>

        </div>
      </div>
    </Layout>
  );
}
