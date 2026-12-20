import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Send, Pill, FileText, CheckCircle2 } from 'lucide-react';
import { addDoc, collection } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';

interface RequestPrescriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function RequestPrescriptionModal({ isOpen, onClose }: RequestPrescriptionModalProps) {
  const { currentUser, userProfile } = useAuth();
  const [medication, setMedication] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async () => {
    if (!medication || !reason) return;
    try {
      setIsSubmitting(true);
      
      await addDoc(collection(db, 'prescription_requests'), {
        patientId: currentUser?.uid,
        patientName: userProfile?.displayName,
        medication,
        reason,
        status: 'pending',
        createdAt: new Date().toISOString()
      });

      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        setMedication('');
        setReason('');
        onClose();
      }, 2000);
    } catch (err) {
      console.error("Error requesting prescription:", err);
      alert("Failed to submit request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden relative max-h-[90vh] overflow-y-auto"
        >
          <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-br from-blue-500 to-indigo-600 opacity-10"></div>
          
          <div className="p-6 relative z-10">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center shadow-inner border border-white">
                  <Pill size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-800 tracking-tight">Request Refill</h2>
                  <p className="text-xs text-slate-500 font-medium">New prescription or refill</p>
                </div>
              </div>
              <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>

            {isSuccess ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center py-12 text-teal-600"
              >
                <CheckCircle2 size={64} className="mb-4" />
                <p className="text-xl font-bold text-slate-800">Request Sent!</p>
                <p className="text-sm text-slate-500 mt-1 font-medium">Your doctor will review it shortly.</p>
              </motion.div>
            ) : (
              <div className="space-y-5">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-2 ml-1">Medication Name</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Pill size={18} className="text-slate-400" />
                    </div>
                    <input 
                      type="text" 
                      value={medication}
                      onChange={(e) => setMedication(e.target.value)}
                      placeholder="e.g. Lisinopril 10mg"
                      className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 outline-none font-medium transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-2 ml-1">Reason / Notes</label>
                  <div className="relative">
                    <div className="absolute top-4 left-4 pointer-events-none">
                      <FileText size={18} className="text-slate-400" />
                    </div>
                    <textarea 
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Need a refill for my next month supply..."
                      rows={3}
                      className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 outline-none font-medium transition-all resize-none"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <button 
                    onClick={handleSubmit}
                    disabled={isSubmitting || !medication.trim() || !reason.trim()}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-black py-4 rounded-xl shadow-lg shadow-blue-600/20 transition-all active:scale-[0.98] uppercase tracking-widest text-[11px] flex justify-center items-center gap-2"
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit Request'}
                    {!isSubmitting && <Send size={14} />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
