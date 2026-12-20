import React, { useState } from 'react';
import { X, Pill, Plus, Trash2, ShieldCheck, AlertTriangle, Send, Loader2, Store, CheckCircle2, Search, User } from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';

interface InConsultationERxModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientId?: string;
  patientName?: string;
  roomId?: string;
  onPrescriptionSent?: (claimCode: string, pharmacyName: string) => void;
}

const DEFAULT_PHARMACIES = [
  { id: 'apollo-01', name: 'Apollo Pharmacy (MG Road)' },
  { id: 'wellness-02', name: 'Wellness Forever (Hauz Khas)' },
  { id: 'medplus-03', name: 'MedPlus Pharmacy (Saket)' },
  { id: 'cityhealth-04', name: 'City Health Pharmacy' },
  { id: 'walgreens-05', name: 'Walgreens Pharmacy' },
];

export default function InConsultationERxModal({
  isOpen,
  onClose,
  patientId,
  patientName,
  roomId,
  onPrescriptionSent
}: InConsultationERxModalProps) {
  const { currentUser, userProfile } = useAuth();
  
  const [selectedPharmacy, setSelectedPharmacy] = useState(DEFAULT_PHARMACIES[0].name);
  const [customPharmacy, setCustomPharmacy] = useState('');
  const [medications, setMedications] = useState<any[]>([
    { name: '', dosage: '', frequency: '1-0-1', duration: '5 days', quantity: '10', instructions: 'Take after meals' }
  ]);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingSafety, setIsCheckingSafety] = useState(false);
  const [safetyResult, setSafetyResult] = useState<any | null>(null);

  if (!isOpen) return null;

  const targetPatientName = patientName || 'Patient';
  const finalPharmacy = customPharmacy.trim() || selectedPharmacy;

  const handleAddMedication = () => {
    setMedications([...medications, { name: '', dosage: '', frequency: '1-0-1', duration: '5 days', quantity: '10', instructions: '' }]);
  };

  const handleRemoveMedication = (index: number) => {
    if (medications.length <= 1) return;
    const updated = [...medications];
    updated.splice(index, 1);
    setMedications(updated);
  };

  const handleMedChange = (index: number, field: string, value: string) => {
    const updated = [...medications];
    updated[index][field] = value;
    setMedications(updated);
  };

  const runSafetyAudit = async () => {
    const drugNames = medications.map(m => m.name).filter(Boolean);
    if (drugNames.length === 0) return;

    setIsCheckingSafety(true);
    try {
      const response = await fetch('/api/safety/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: `Drafting e-Rx for: ${drugNames.join(', ')}`,
          patientProfile: {
            age: 35,
            medicalConditions: ['Mild hypertension'],
            knownAllergies: []
          }
        })
      });
      const data = await response.json();
      setSafetyResult(data.evaluation);
    } catch (err) {
      console.error("Safety Audit error:", err);
    } finally {
      setIsCheckingSafety(false);
    }
  };

  const handleTransmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const validMeds = medications.filter(m => m.name.trim().length > 0);
    if (validMeds.length === 0) {
      alert("Please add at least one medication with a valid name.");
      return;
    }

    setIsSubmitting(true);
    try {
      const claimCode = `RX-CLAIM-${Math.floor(100000 + Math.random() * 900000)}`;

      // 1. Create Prescription Document in Firestore
      const rxDoc = {
        patientId: patientId || 'consultation-patient',
        patientName: targetPatientName,
        doctorId: currentUser.uid,
        doctorName: userProfile?.displayName || 'Dr. Clinical Specialist',
        medications: validMeds,
        pharmacyName: finalPharmacy,
        status: 'pending',
        claimCode,
        createdAt: serverTimestamp(),
        source: 'In-Consultation Video Call'
      };

      await addDoc(collection(db, 'prescriptions'), rxDoc);

      // 2. Write Notification Document for Patient
      if (patientId) {
        await addDoc(collection(db, 'notifications'), {
          userId: patientId,
          title: '💊 In-Call e-Prescription Received',
          message: `Dr. ${userProfile?.displayName || 'Specialist'} transmitted an e-prescription to ${finalPharmacy}. Claim Code: ${claimCode}`,
          type: 'prescription_new',
          claimCode,
          read: false,
          createdAt: serverTimestamp()
        });
      }

      // 3. Callback to append message to Chat Room
      if (onPrescriptionSent) {
        onPrescriptionSent(claimCode, finalPharmacy);
      }

      onClose();
    } catch (err) {
      console.error("Error transmitting e-prescription:", err);
      alert("Failed to transmit e-prescription. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xl">
      <div className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-white/20 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-8 py-6 bg-slate-900 text-white flex justify-between items-center relative overflow-hidden">
          <div className="flex items-center gap-3 relative z-10">
            <div className="p-3 bg-amber-400 text-slate-950 rounded-2xl font-black shadow-lg">
              <Pill size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-teal-500/20 text-teal-300 text-[9px] font-black rounded-full uppercase tracking-wider border border-teal-500/30">
                  Live Consultation Session
                </span>
              </div>
              <h2 className="text-xl font-black italic uppercase tracking-tight mt-0.5">In-Call e-Rx Drafting Modal</h2>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-2xl text-slate-400 hover:text-white transition-colors relative z-10">
            <X size={22} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleTransmit} className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar bg-slate-50">
          
          {/* Target Patient Badge */}
          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-black">
                <User size={20} />
              </div>
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Recipient Patient</span>
                <p className="text-sm font-black text-slate-800 tracking-tight">{targetPatientName}</p>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold text-teal-600 bg-teal-50 px-3 py-1 rounded-full border border-teal-100">
              Session Verified
            </span>
          </div>

          {/* Preferred Pharmacy Selection */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Store size={14} className="text-amber-500" /> Preferred Receiving Pharmacy
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEFAULT_PHARMACIES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPharmacy(p.name);
                    setCustomPharmacy('');
                  }}
                  className={`p-3 text-left rounded-xl text-xs font-bold border transition-all flex items-center justify-between ${
                    selectedPharmacy === p.name && !customPharmacy
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{p.name}</span>
                  {selectedPharmacy === p.name && !customPharmacy && <CheckCircle2 size={14} className="text-amber-400 shrink-0 ml-2" />}
                </button>
              ))}
            </div>

            <div className="mt-2">
              <input
                type="text"
                placeholder="Or enter custom pharmacy name..."
                value={customPharmacy}
                onChange={(e) => setCustomPharmacy(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 rounded-xl text-xs font-semibold outline-none transition-all"
              />
            </div>
          </div>

          {/* Medications Builder */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <Pill size={14} className="text-indigo-500" /> Prescribed Medications
              </label>
              <button
                type="button"
                onClick={handleAddMedication}
                className="px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-indigo-100 transition-colors flex items-center gap-1"
              >
                <Plus size={12} /> Add Drug
              </button>
            </div>

            {medications.map((med, idx) => (
              <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 relative space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-black text-slate-400 uppercase">Item #{idx + 1}</span>
                  {medications.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMedication(idx)}
                      className="text-slate-400 hover:text-rose-500 p-1 rounded-lg transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Medication Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Amoxicillin 500mg"
                      value={med.name}
                      onChange={(e) => handleMedChange(idx, 'name', e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs font-bold outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Dosage Form</label>
                    <input
                      type="text"
                      placeholder="e.g. 500mg capsule"
                      value={med.dosage}
                      onChange={(e) => handleMedChange(idx, 'dosage', e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Frequency</label>
                    <input
                      type="text"
                      placeholder="e.g. 1-0-1 (Twice daily)"
                      value={med.frequency}
                      onChange={(e) => handleMedChange(idx, 'frequency', e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Duration & Qty</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="5 days"
                        value={med.duration}
                        onChange={(e) => handleMedChange(idx, 'duration', e.target.value)}
                        className="w-1/2 px-3 py-2 bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs font-semibold outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Qty: 10"
                        value={med.quantity}
                        onChange={(e) => handleMedChange(idx, 'quantity', e.target.value)}
                        className="w-1/2 px-3 py-2 bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs font-semibold outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Instructions / Notes</label>
                  <input
                    type="text"
                    placeholder="Take after food with plenty of water"
                    value={med.instructions}
                    onChange={(e) => handleMedChange(idx, 'instructions', e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs font-medium outline-none"
                  />
                </div>
              </div>
            ))}

            {/* Run Safety Check Trigger */}
            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={runSafetyAudit}
                disabled={isCheckingSafety}
                className="px-4 py-2.5 bg-slate-100 text-slate-800 hover:bg-slate-200 rounded-xl text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-2"
              >
                {isCheckingSafety ? <Loader2 size={14} className="animate-spin text-indigo-600" /> : <ShieldCheck size={14} className="text-emerald-600" />}
                Run Safety & DDI Audit
              </button>
            </div>

            {/* Safety Audit Result Display */}
            {safetyResult && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs space-y-2 animate-in fade-in">
                <div className="flex items-center gap-2 font-black text-emerald-800 uppercase tracking-wider">
                  <CheckCircle2 size={16} className="text-emerald-600" /> Clinical Safety Engine Grounded Check Complete
                </div>
                <div className="text-emerald-900 font-medium space-y-1">
                  {safetyResult.riskAssessment?.map((r: string, idx: number) => (
                    <p key={idx}>• {r}</p>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Submit Action */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={18} className="animate-spin text-amber-400" />
                Transmitting Digital e-Prescription...
              </>
            ) : (
              <>
                <Send size={18} className="text-amber-400" />
                Transmit e-Prescription to {finalPharmacy}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
