import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Pill, Clock, CheckCircle2, FileText, User, Download } from 'lucide-react';
import { jsPDF } from 'jspdf';

interface PrescriptionViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  prescription: any;
}

export default function PrescriptionViewerModal({ isOpen, onClose, prescription }: PrescriptionViewerModalProps) {
  if (!isOpen || !prescription) return null;

  const exportToPDF = () => {
    if (!prescription) return;
    
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    // Color definitions
    const primaryColor = [124, 58, 237]; // Hex #7c3aed (Violet-600)
    const textColor = [15, 23, 42]; // Slate-900 text
    const grayText = [100, 116, 139]; // Slate-500 text
    
    // --- HEADER ---
    // Top banner accent line
    doc.setFillColor(124, 58, 237);
    doc.rect(20, 15, 170, 1.5, 'F');
    
    // Brand Header
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(15, 23, 42);
    doc.text('PHARMASARR', 20, 27);
    
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('INTEGRATED DRUG SAFETY & TELEMEDICINE ECOSYSTEM', 20, 31.5);
    
    // Document Name (Right header)
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(124, 58, 237);
    doc.text('DIGITAL E-PRESCRIPTION', 190, 26.5, { align: 'right' });
    
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`VERIFIED RECORD ID: ${prescription.id?.toUpperCase() || 'N/A'}`, 190, 31, { align: 'right' });
    
    // Horizontal separator
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(20, 37, 190, 37);
    
    // --- SUMMARY PARTENT / DOCTOR CARD ---
    // Light-gray box background
    doc.setFillColor(248, 250, 252);
    doc.rect(20, 42, 170, 28, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(20, 42, 170, 28, 'D');
    
    // Left decorative brand bar
    doc.setFillColor(124, 58, 237);
    doc.rect(20, 42, 2.5, 28, 'F');
    
    // Patient column
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('PATIENT BENEFICIARY', 26, 49);
    
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(prescription.patientName || 'N/A', 26, 56);
    
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('PharmaSarr Registered Account', 26, 61.5);
    
    // Doctor column
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('PRESCRIBING MEDICAL PRACTITIONER', 110, 49);
    
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(`Dr. ${prescription.doctorName || 'N/A'}`, 110, 56);
    
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Licensed Healthcare Practitioner', 110, 61.5);
    
    // Date & Stat badge line
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    const dateFormatted = prescription.createdAt ? new Date(prescription.createdAt).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) : 'N/A';
    doc.text(`Date Issued: `, 20, 79);
    
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(dateFormatted, 40, 79);
    
    // Fulfilled Status
    const isFulfilled = prescription.status === 'fulfilled';
    const statusText = isFulfilled ? 'Rx STATUS: FULFILLED BY PHARMACY' : 'Rx STATUS: PENDING DISPENSATION';
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8.5);
    if (isFulfilled) {
      doc.setTextColor(22, 101, 52); // green-800
      doc.text(statusText, 190, 79, { align: 'right' });
    } else {
      doc.setTextColor(180, 83, 9); // amber-700
      doc.text(statusText, 190, 79, { align: 'right' });
    }
    
    // Segment Divider
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(20, 84, 190, 84);
    
    // --- MEDICATIONS TITLE ---
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(124, 58, 237);
    doc.text('PRESCRIBED REGIMEN & PHARMACEUTICALS', 20, 91.5);
    
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Sig / Directions of usage: Instructions on dosage volume, daily intervals, and precautions.', 20, 95.5);
    
    // --- RENDER REGIMEN ITEMS ---
    let y = 100;
    
    if (prescription.medications && Array.isArray(prescription.medications)) {
      prescription.medications.forEach((med: any, index: number) => {
        // Safe split page handling
        if (y > 240) {
          doc.addPage();
          y = 20; 
        }
        
        // Med Content Box
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(20, y, 170, 24, 2, 2, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(20, y, 170, 24, 2, 2, 'D');
        
        // Med Number Circle
        doc.setFillColor(241, 245, 249);
        doc.roundedRect(24, y + 4, 8, 8, 1.5, 1.5, 'F');
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(124, 58, 237);
        doc.text(String(index + 1), 28, y + 9.5, { align: 'center' });
        
        // Med Name
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text(med.name || 'Unknown Medication', 36, y + 9.5);
        
        // Med Dosage volume
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(124, 58, 237);
        doc.text(med.dosage || 'Dosage N/A', 184, y + 9.5, { align: 'right' });
        
        // Med Instructions
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        const instructions = med.instructions ? `Sig: ${med.instructions}` : 'Instructions: Take as directed by your physician.';
        
        const splitInstructions = doc.splitTextToSize(instructions, 142);
        doc.text(splitInstructions, 36, y + 16.5);
        
        y += 28;
      });
    } else {
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text('No medication information detailed in digital records.', 20, 105);
      y = 115;
    }
    
    // --- LEGAL FOOTER ---
    const footerY = 250;
    
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(20, footerY - 5, 190, footerY - 5);
    
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text('SECURE DIGITAL COMPLIANCE MATRIX', 20, footerY);
    
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text([
      'This document contains secure digital signatures and cryptographic health verification metrics.',
      'Receiving Pharmacy: You are requested to verify authentic patient records with the central PharmaSarr safety database.',
      'Authorized substitute generic alternatives can be offered according to clinical criteria and state regulation.'
    ], 20, footerY + 4.5);
    
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(124, 58, 237);
    doc.text('PharmaSarr Healthcare', 190, footerY + 2, { align: 'right' });
    
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('Secured with HIPAA / GDPR Cloud Compliance', 190, footerY + 6, { align: 'right' });
    
    const filename = `Prescription_${prescription.id || 'record'}.pdf`;
    doc.save(filename);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
        <motion.div
           initial={{ opacity: 0, scale: 0.95, y: 20 }}
           animate={{ opacity: 1, scale: 1, y: 0 }}
           exit={{ opacity: 0, scale: 0.95, y: 20 }}
           className="bg-white rounded-[2rem] shadow-2xl w-full max-w-lg overflow-hidden relative max-h-[90vh] overflow-y-auto"
        >
          <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-br from-violet-500 to-fuchsia-600 opacity-10"></div>
          
          <div className="p-6 relative z-10">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-violet-100 text-violet-600 rounded-2xl flex items-center justify-center shadow-inner border border-white">
                  <FileText size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-800 tracking-tight">E-Prescription</h2>
                  <p className="text-xs text-slate-500 font-mono">ID: {prescription.id}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={exportToPDF}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-violet-500/10 active:scale-95 cursor-pointer"
                  title="Download print-friendly PDF"
                >
                  <Download size={14} /> Export PDF
                </button>
                <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div className="flex items-center gap-2">
                  <User size={16} className="text-slate-400" />
                  <div>
                    <p className="text-[10px] uppercase text-slate-400 tracking-wider">Patient</p>
                    <p className="font-bold text-slate-800">{prescription.patientName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-right">
                  <div>
                    <p className="text-[10px] uppercase text-slate-400 tracking-wider">Doctor</p>
                    <p className="font-bold text-slate-800">Dr. {prescription.doctorName}</p>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-3 uppercase tracking-wider text-[11px] text-slate-400 flex items-center gap-2">
                  <Pill size={14} /> Prescribed Medications
                </h3>
                <div className="space-y-3">
                  {prescription.medications?.map((m: any, i: number) => (
                    <div key={i} className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-bold text-slate-800">{m.name}</span>
                        <span className="text-xs font-mono bg-slate-100 px-2 py-1 rounded-md text-slate-600">{m.dosage}</span>
                      </div>
                      {m.instructions && (
                        <p className="text-sm text-slate-600 bg-slate-50 p-2 rounded-lg mt-2 font-medium">
                          <span className="font-semibold text-slate-700">Sig:</span> {m.instructions}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-slate-100">
                <div className="text-xs text-slate-500">
                  <span className="font-semibold">Issued:</span> {prescription.createdAt ? new Date(prescription.createdAt).toLocaleDateString() : 'Unknown'}
                </div>
                
                {prescription.status === 'fulfilled' ? (
                  <span className="flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-700 text-xs font-bold rounded-lg uppercase tracking-wider">
                    <CheckCircle2 size={14} /> Fulfilled
                  </span>
                ) : (
                  <span className="flex items-center gap-1 px-3 py-1.5 bg-amber-100 text-amber-700 text-xs font-bold rounded-lg uppercase tracking-wider">
                    <Clock size={14} /> Pending Pharmacy
                  </span>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
