import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { User, Activity, AlertTriangle, Pill, Stethoscope, Store, MapPin, ArrowLeft, Users, Heart, UserPlus, ShieldAlert, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import NavigationHeader from '../components/NavigationHeader';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase';

import PharmasaarLogo from '../components/PharmasaarLogo';
import { BloodPressureInput } from '../components/vitals/BloodPressureInput';
import { notifyAdminOnRegistration } from '../utils/notificationService';

export default function Onboarding() {
  const { currentUser, userProfile, patientData, updatePatientData, updateUserProfile, updateProfessionalData } = useAuth();
  const navigate = useNavigate();
  
  const [selectedRole, setSelectedRole] = useState<'patient' | 'doctor' | 'pharmacist' | null>(
    userProfile?.role !== 'unassigned' ? (userProfile?.role as any) : null
  );
  
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>(patientData?.weightUnit || 'kg');
  const [heightUnit, setHeightUnit] = useState<'cm' | 'in'>(patientData?.heightUnit || 'cm');
  const [weightVal, setWeightVal] = useState<string>(
    patientData?.weightKg 
      ? (patientData.weightUnit === 'lbs' ? (patientData.weightKg * 2.20462).toFixed(1) : patientData.weightKg.toString()) 
      : ''
  );
  const [heightVal, setHeightVal] = useState<string>(
    patientData?.heightCm 
      ? (patientData.heightUnit === 'in' ? (patientData.heightCm / 2.54).toFixed(1) : patientData.heightCm.toString()) 
      : ''
  );
  const [baselineBp, setBaselineBp] = useState<string>(patientData?.baselineBp || '');

  const [formData, setFormData] = useState({
    displayName: userProfile?.displayName || '',
    dob: patientData?.dob || '',
    age: patientData?.age || '',
    gender: patientData?.gender || 'Prefer not to say',
    pregnancy_status: patientData?.pregnancy_status || patientData?.pregnancyStatus || 'Not Pregnant',
    medicalConditions: patientData?.medicalConditions?.join(', ') || '',
    knownAllergies: patientData?.knownAllergies?.join(', ') || '',
    currentMedications: patientData?.currentMedications?.join(', ') || '',
    // Optional Family Link during onboarding
    addFamilyLinkNow: false,
    caregiverName: '',
    caregiverEmail: '',
    caregiverPhone: '',
    relationship: 'Spouse',
    permViewProfile: true,
    permReceiveAlerts: true,
    permManageDoses: true,
    // Professional specific
    licenseNumber: '',
    specialization: '',
    pharmacyName: '',
    address: '',
    verificationDocUrl: '' // Simulated as a string/file path
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const todayStr = new Date().toISOString().split('T')[0];

  // Unit conversion helpers
  const getNormalizedKg = (val: string, unit: 'kg' | 'lbs'): number => {
    const num = parseFloat(val);
    if (isNaN(num) || num <= 0) return 0;
    return unit === 'lbs' ? Number((num / 2.20462).toFixed(1)) : Number(num.toFixed(1));
  };

  const getNormalizedCm = (val: string, unit: 'cm' | 'in'): number => {
    const num = parseFloat(val);
    if (isNaN(num) || num <= 0) return 0;
    return unit === 'in' ? Number((num * 2.54).toFixed(1)) : Number(num.toFixed(1));
  };

  const calculatedNormalizedKg = getNormalizedKg(weightVal, weightUnit);
  const calculatedNormalizedCm = getNormalizedCm(heightVal, heightUnit);

  const calcBMI = (weightKg: number, heightCm: number) => {
    if (weightKg <= 0 || heightCm <= 0) return null;
    const hMeters = heightCm / 100;
    const bmi = Number((weightKg / (hMeters * hMeters)).toFixed(1));
    let category = 'Normal';
    let badgeClass = 'text-emerald-700 bg-emerald-50 border-emerald-200';
    if (bmi < 18.5) {
      category = 'Underweight';
      badgeClass = 'text-amber-700 bg-amber-50 border-amber-200';
    } else if (bmi >= 25 && bmi < 30) {
      category = 'Overweight';
      badgeClass = 'text-amber-700 bg-amber-50 border-amber-200';
    } else if (bmi >= 30) {
      category = 'Obese';
      badgeClass = 'text-rose-700 bg-rose-50 border-rose-200';
    }
    return { bmi, category, badgeClass };
  };

  const bmiData = calcBMI(calculatedNormalizedKg, calculatedNormalizedCm);

  const cleanList = (raw: string) => {
    if (!raw) return [];
    const items = raw.split(',')
      .map(s => s.trim())
      .filter(Boolean);
    const unique: string[] = [];
    for (const item of items) {
      if (!unique.some(u => u.toLowerCase() === item.toLowerCase())) {
        unique.push(item);
      }
    }
    return unique;
  };

  const calculateAge = (dobStr: string) => {
    if (!dobStr) return { age: '', error: '' };
    const birthDate = new Date(dobStr);
    const today = new Date();
    birthDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    if (birthDate > today) {
      return { age: '', error: 'Date of birth cannot be in the future!' };
    }

    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    if (age > 120) {
      return { age: age.toString(), error: 'Please enter a valid date of birth (Max 120 years).' };
    }
    return { age: Math.max(0, age).toString(), error: '' };
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setErrorMsg('');

    if (name === 'dob') {
      const { age, error } = calculateAge(value);
      if (error) {
        setErrorMsg(error);
        setFormData({ ...formData, dob: value, age: '' });
      } else {
        setFormData({ ...formData, dob: value, age });
      }
    } else if (name === 'gender') {
      const isFemaleOrOther = value === 'Female' || value === 'Other';
      setFormData({
        ...formData,
        gender: value,
        pregnancy_status: isFemaleOrOther ? (formData.pregnancy_status === 'Not Applicable' ? 'Not Pregnant' : formData.pregnancy_status) : 'Not Applicable'
      });
    } else if (name === 'caregiverPhone') {
      // Sanitize phone number mask to numbers and standard phone punctuation
      const masked = value.replace(/[^\d+()\s-]/g, '');
      setFormData({ ...formData, caregiverPhone: masked });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!formData.displayName.trim() || formData.displayName.trim().length < 2) {
      setErrorMsg('Please provide a valid full name (minimum 2 characters).');
      return;
    }

    if (selectedRole === 'patient') {
      // Validate DOB
      if (!formData.dob) {
        setErrorMsg('Date of birth is required.');
        return;
      }
      const birthDate = new Date(formData.dob);
      const today = new Date();
      birthDate.setHours(0, 0, 0, 0);
      today.setHours(0, 0, 0, 0);

      if (birthDate > today) {
        setErrorMsg('Date of birth cannot be in the future.');
        return;
      }

      // Validate Weight based on selected unit
      const rawWeight = Number(weightVal);
      if (isNaN(rawWeight) || rawWeight <= 0) {
        setErrorMsg('Please enter a valid weight.');
        return;
      }
      if (weightUnit === 'kg' && (rawWeight < 1 || rawWeight > 400)) {
        setErrorMsg('Weight must be between 1 kg and 400 kg.');
        return;
      }
      if (weightUnit === 'lbs' && (rawWeight < 2.2 || rawWeight > 880)) {
        setErrorMsg('Weight must be between 2.2 lbs and 880 lbs.');
        return;
      }

      // Validate Height if provided
      if (heightVal.trim()) {
        const rawHeight = Number(heightVal);
        if (isNaN(rawHeight) || rawHeight <= 0) {
          setErrorMsg('Please enter a valid height.');
          return;
        }
        if (heightUnit === 'cm' && (rawHeight < 30 || rawHeight > 250)) {
          setErrorMsg('Height must be between 30 cm and 250 cm.');
          return;
        }
        if (heightUnit === 'in' && (rawHeight < 12 || rawHeight > 100)) {
          setErrorMsg('Height must be between 12 in and 100 in.');
          return;
        }
      }

      // Validate Family Link if enabled
      if (formData.addFamilyLinkNow) {
        if (!formData.caregiverName.trim() || formData.caregiverName.trim().length < 2) {
          setErrorMsg('Please provide a valid caregiver name.');
          return;
        }
        if (!formData.caregiverEmail.trim() || !/\S+@\S+\.\S+/.test(formData.caregiverEmail)) {
          setErrorMsg('Please enter a valid caregiver email address.');
          return;
        }
        if (formData.caregiverPhone.trim()) {
          const digitsOnly = formData.caregiverPhone.replace(/\D/g, '');
          if (digitsOnly.length < 10) {
            setErrorMsg('Please enter a valid phone number (minimum 10 digits).');
            return;
          }
        }
      }
    } else if (selectedRole === 'doctor' || selectedRole === 'pharmacist') {
      if (!formData.licenseNumber.trim() || formData.licenseNumber.trim().length < 3) {
        setErrorMsg('Please enter a valid official medical license number (minimum 3 characters).');
        return;
      }
      if (selectedRole === 'doctor' && (!formData.specialization.trim() || formData.specialization.trim().length < 2)) {
        setErrorMsg('Please enter a valid clinical specialization.');
        return;
      }
      if (selectedRole === 'pharmacist' && (!formData.pharmacyName.trim() || formData.pharmacyName.trim().length < 2)) {
        setErrorMsg('Please enter a valid pharmacy name.');
        return;
      }
      if (!formData.address.trim() || formData.address.trim().length < 3) {
        setErrorMsg('Please enter a valid practice/facility address.');
        return;
      }
    }

    setLoading(true);
    
    try {
      // Always update display name if changed
      if (formData.displayName.trim() !== userProfile?.displayName) {
        await updateUserProfile({ displayName: formData.displayName.trim() });
      }

      if (selectedRole === 'patient') {
        if (userProfile?.role === 'unassigned') {
          await updateUserProfile({ role: 'patient', status: 'active' });
        }
        await updatePatientData({
          dob: formData.dob,
          age: Number(formData.age),
          weightKg: calculatedNormalizedKg,
          heightCm: calculatedNormalizedCm > 0 ? calculatedNormalizedCm : undefined,
          weightUnit,
          heightUnit,
          gender: formData.gender,
          pregnancy_status: formData.pregnancy_status,
          pregnancyStatus: formData.pregnancy_status,
          medicalConditions: cleanList(formData.medicalConditions),
          knownAllergies: cleanList(formData.knownAllergies),
          currentMedications: cleanList(formData.currentMedications),
          baselineBp: baselineBp.trim() || undefined,
        });

        // Optionally link family member / caregiver if filled during onboarding
        if (formData.addFamilyLinkNow && formData.caregiverEmail.trim() && currentUser) {
          try {
            await addDoc(collection(db, 'familyLinks'), {
              patientUid: currentUser.uid,
              patientName: formData.displayName.trim() || 'Patient',
              caregiverName: formData.caregiverName.trim() || 'Family Member',
              caregiverEmail: formData.caregiverEmail.toLowerCase().trim(),
              caregiverPhone: formData.caregiverPhone.trim(),
              relationship: formData.relationship,
              status: 'active',
              permissions: {
                viewProfile: formData.permViewProfile,
                receiveAlerts: formData.permReceiveAlerts,
                manageDoses: formData.permManageDoses
              },
              createdAt: new Date().toISOString()
            });
          } catch (familyErr) {
            console.error("Failed to add optional family link during onboarding:", familyErr);
          }
        }
      } else if (selectedRole === 'doctor' || selectedRole === 'pharmacist') {
        // Existing active professionals editing profile maintain active; new professional registrants must be 'pending' for Admin approval
        const isAlreadyApproved = userProfile?.status === 'active' && userProfile?.role === selectedRole;
        const newStatus = isAlreadyApproved || userProfile?.role === 'admin' ? 'active' : 'pending';
        
        await updateUserProfile({ role: selectedRole, status: newStatus });
        await updateProfessionalData(selectedRole, {
          licenseNumber: formData.licenseNumber.trim(),
          verificationDocUrl: formData.verificationDocUrl || 'https://demo-id-card-url.com/id.jpg',
          specialization: formData.specialization.trim(),
          pharmacyName: formData.pharmacyName.trim(),
          address: formData.address.trim()
        });

        if (newStatus === 'pending') {
          await notifyAdminOnRegistration({
            applicantId: currentUser?.uid || '',
            applicantName: formData.displayName.trim() || userProfile?.displayName || 'New Professional',
            applicantRole: selectedRole,
            applicantEmail: currentUser?.email || userProfile?.email || '',
          });
        }
      }
      navigate('/');
    } catch (error) {
      console.error("Failed to update profile", error);
      setErrorMsg('An unexpected error occurred while saving profile data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Check if user has an active professional role to pre-fill verification data if needed
    // But don't redirect away so they can edit
  }, [userProfile?.role]);

  if (userProfile?.role === 'unassigned' && !selectedRole) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 md:p-8 flex items-center justify-center relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-indigo-100/50 to-transparent"></div>
        <div className="relative z-10 w-full max-w-3xl bg-white/80 backdrop-blur-xl border border-white/60 shadow-xl rounded-3xl p-6 md:p-10 text-center">
          <div className="flex justify-center mb-6">
            <PharmasaarLogo size="xl" />
          </div>
          <h1 className="text-3xl font-bold text-slate-800 mb-2 font-black italic tracking-tighter uppercase italic">PHARMASAAR Gateway</h1>
          <p className="text-slate-500 mb-12 font-bold uppercase text-[10px] tracking-[0.2em]">Select your operational role to initialize protocol</p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <button 
              onClick={() => setSelectedRole('patient')}
              className="group flex flex-col items-center p-10 bg-white hover:bg-teal-50 border-2 border-slate-100 hover:border-teal-200 rounded-[2.5rem] transition-all shadow-xl hover:shadow-2xl active:scale-95"
            >
              <div className="w-20 h-20 bg-teal-600 text-white rounded-[1.5rem] flex items-center justify-center mb-6 shadow-xl shadow-teal-600/30 group-hover:rotate-6 transition-transform">
                <User size={40} />
              </div>
              <h2 className="text-xl font-black text-slate-800 mb-3 uppercase italic tracking-tighter">Patient</h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-relaxed">Medical Profile, Safety Engine & Telemedicine</p>
            </button>

            <button 
              onClick={() => setSelectedRole('doctor')}
              className="group flex flex-col items-center p-10 bg-white hover:bg-indigo-50 border-2 border-slate-100 hover:border-indigo-200 rounded-[2.5rem] transition-all shadow-xl hover:shadow-2xl active:scale-95"
            >
              <div className="w-20 h-20 bg-indigo-600 text-white rounded-[1.5rem] flex items-center justify-center mb-6 shadow-xl shadow-indigo-600/30 group-hover:rotate-6 transition-transform">
                <Stethoscope size={40} />
              </div>
              <h2 className="text-xl font-black text-slate-800 mb-3 uppercase italic tracking-tighter">Doctor</h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-relaxed">Clinical CRM, E-Scripts & Video Consultations</p>
            </button>

            <button 
              onClick={() => setSelectedRole('pharmacist')}
              className="group flex flex-col items-center p-10 bg-white hover:bg-amber-50 border-2 border-slate-100 hover:border-amber-200 rounded-[2.5rem] transition-all shadow-xl hover:shadow-2xl active:scale-95"
            >
              <div className="w-20 h-20 bg-amber-500 text-white rounded-[1.5rem] flex items-center justify-center mb-6 shadow-xl shadow-amber-500/30 group-hover:rotate-6 transition-transform">
                <Store size={40} />
              </div>
              <h2 className="text-xl font-black text-slate-800 mb-3 uppercase italic tracking-tighter">Pharmacist</h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-relaxed">Inventory, Substitute Engine & PMS</p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Common Header for both Patient and Professional Forms
  const FormHeader = ({ title, subtitle }: { title: string, subtitle: string }) => (
    <div className="mb-10 text-center">
      <h1 className="text-4xl font-black text-slate-800 mb-3 tracking-tighter uppercase italic">{title}</h1>
      <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em]">{subtitle}</p>
    </div>
  );

  if (selectedRole === 'doctor' || selectedRole === 'pharmacist') {
    return (
      <div className="min-h-screen bg-slate-100 p-4 md:p-8 flex items-center justify-center relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-indigo-100/50 to-transparent"></div>
        <div className="relative z-10 w-full max-w-2xl bg-white/70 backdrop-blur-2xl border border-white/60 shadow-2xl rounded-[3rem] p-8 md:p-12">
          {userProfile?.role !== 'unassigned' && (
            <NavigationHeader />
          )}
          <FormHeader 
            title="Credential Verification" 
            subtitle={`Initialize ${selectedRole} Account (Subject to Admin Review)`} 
          />

          {errorMsg && (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl flex items-center gap-3 text-xs font-bold my-4">
              <AlertTriangle size={18} className="shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Official Name</label>
                <div className="relative group">
                  <User className="absolute left-5 top-1/2 -translate-y-1/2 text-indigo-500" size={20} />
                  <input 
                    type="text" 
                    name="displayName"
                    required
                    value={formData.displayName} 
                    onChange={handleChange}
                    className="w-full pl-14 pr-6 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-indigo-500/20 transition-all text-sm font-bold text-slate-800 outline-none"
                    placeholder="Enter your full clinical name"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Medical License Number</label>
                <div className="relative group">
                  <Pill className="absolute left-5 top-1/2 -translate-y-1/2 text-indigo-500" size={20} />
                  <input 
                    type="text" 
                    name="licenseNumber" 
                    required 
                    value={formData.licenseNumber} 
                    onChange={handleChange}
                    className="w-full pl-14 pr-6 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-indigo-500/20 transition-all text-sm font-bold text-slate-800 outline-none"
                    placeholder="e.g. LIC-99283-MED"
                  />
                </div>
              </div>

              {selectedRole === 'doctor' ? (
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Clinical Specialization</label>
                  <div className="relative group">
                    <Stethoscope className="absolute left-5 top-1/2 -translate-y-1/2 text-indigo-500" size={20} />
                    <input 
                      type="text" 
                      name="specialization" 
                      required 
                      value={formData.specialization} 
                      onChange={handleChange}
                      className="w-full pl-14 pr-6 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-indigo-500/20 transition-all text-sm font-bold text-slate-800 outline-none"
                      placeholder="e.g. Cardiologist"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Pharmacy Name</label>
                  <div className="relative group">
                    <Store className="absolute left-5 top-1/2 -translate-y-1/2 text-indigo-500" size={20} />
                    <input 
                      type="text" 
                      name="pharmacyName" 
                      required 
                      value={formData.pharmacyName} 
                      onChange={handleChange}
                      className="w-full pl-14 pr-6 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-indigo-500/20 transition-all text-sm font-bold text-slate-800 outline-none"
                      placeholder="e.g. Central Drugs Ltd."
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Practice Address</label>
                <div className="relative group">
                  <MapPin className="absolute left-5 top-1/2 -translate-y-1/2 text-indigo-500" size={20} />
                  <input 
                    type="text" 
                    name="address" 
                    required 
                    value={formData.address} 
                    onChange={handleChange}
                    className="w-full pl-14 pr-6 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-indigo-500/20 transition-all text-sm font-bold text-slate-800 outline-none"
                    placeholder="Physical location of clinic/pharmacy"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Upload ID / Medical License</label>
                <div className="p-8 border-2 border-dashed border-slate-200 rounded-[2rem] bg-slate-50 flex flex-col items-center justify-center text-center group cursor-pointer hover:border-indigo-400 hover:bg-white transition-all">
                  <div className="w-14 h-14 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mb-4 group-hover:rotate-12 transition-transform">
                    <Activity size={28} />
                  </div>
                  <p className="text-xs font-bold text-slate-600 mb-1">Click to upload credentials</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Supports PDF, PNG, JPG (Max 5MB)</p>
                  <input 
                    type="file" 
                    className="hidden" 
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setFormData({ ...formData, verificationDocUrl: 'selected_file.jpg' });
                      }
                    }}
                  />
                  {formData.verificationDocUrl && (
                    <div className="mt-4 px-4 py-1.5 bg-green-100 text-green-700 text-[10px] font-black rounded-lg uppercase tracking-widest">
                      Document Attached
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex gap-4">
              <AlertTriangle className="text-amber-500 shrink-0" size={20} />
              <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest leading-relaxed">
                By submitting, you consent to our automated and manual vetting process. {userProfile?.status === 'active' ? 'Existing verification remains valid.' : 'Access will be granted after review.'}
              </p>
            </div>

            <button 
              type="submit" 
              disabled={loading || !formData.licenseNumber}
              className="w-full bg-slate-900 hover:bg-indigo-600 text-white font-black py-5 rounded-2xl shadow-xl shadow-slate-900/20 transition-all active:scale-95 disabled:opacity-50 uppercase tracking-[0.2em] italic"
            >
              {loading ? 'Processing...' : (userProfile?.status === 'active' ? 'Update Clinical Profile' : 'Initialize Verification')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 flex items-center justify-center relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-teal-100/50 to-transparent"></div>
      <div className="relative z-10 w-full max-w-2xl bg-white/70 backdrop-blur-2xl border border-white/60 shadow-2xl rounded-[3rem] p-8 md:p-12">
        {userProfile?.role !== 'unassigned' && (
          <NavigationHeader />
        )}
        <FormHeader 
          title="Clinical Archetype" 
          subtitle="Configure Global Patient Identity for Safety Protocols" 
        />

        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl flex items-center gap-3 text-xs font-bold animate-shake">
            <AlertTriangle size={18} className="shrink-0 text-rose-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Full Patient Name</label>
            <div className="relative group">
              <User className="absolute left-5 top-1/2 -translate-y-1/2 text-teal-600" size={20} />
              <input 
                type="text" 
                name="displayName"
                required
                value={formData.displayName} 
                onChange={handleChange}
                className="w-full pl-14 pr-6 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-teal-500/20 transition-all text-sm font-bold text-slate-800 outline-none"
                placeholder="Enter patient full name"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">DOB</label>
              <input 
                type="date" 
                name="dob"
                required
                max={todayStr}
                min="1900-01-01"
                value={formData.dob} 
                onChange={handleChange}
                className="w-full px-4 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-teal-500/20 transition-all text-xs font-bold text-slate-800 outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2 flex items-center justify-between">
                <span>Age</span>
                <span className="text-[8px] text-teal-600 font-bold uppercase">Auto-Sync</span>
              </label>
              <input 
                type="number" 
                name="age" 
                required 
                readOnly
                value={formData.age} 
                className="w-full px-4 py-4 rounded-2xl border-2 border-slate-100 bg-slate-100/70 text-slate-600 font-bold text-xs outline-none cursor-not-allowed"
                placeholder="Years"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Weight Input with Unit Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between ml-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Weight</label>
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setWeightUnit('kg')}
                    className={`px-2 py-0.5 text-[9px] font-black rounded-md transition-colors ${weightUnit === 'kg' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    KG
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeightUnit('lbs')}
                    className={`px-2 py-0.5 text-[9px] font-black rounded-md transition-colors ${weightUnit === 'lbs' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    LBS
                  </button>
                </div>
              </div>
              <input 
                type="number" 
                required 
                min={weightUnit === 'kg' ? "1" : "2.2"}
                max={weightUnit === 'kg' ? "400" : "880"}
                step="0.1"
                value={weightVal} 
                onChange={(e) => {
                  setErrorMsg('');
                  setWeightVal(e.target.value);
                }}
                className="w-full px-4 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-teal-500/20 transition-all text-xs font-bold text-slate-800 outline-none"
                placeholder={`e.g. ${weightUnit === 'kg' ? '70' : '154'}`}
              />
              {weightVal && calculatedNormalizedKg > 0 && (
                <p className="text-[9px] font-bold text-teal-600 ml-2">
                  {weightUnit === 'lbs' 
                    ? `Normalized: ${calculatedNormalizedKg} kg` 
                    : `Equivalent: ${(calculatedNormalizedKg * 2.20462).toFixed(1)} lbs`}
                </p>
              )}
            </div>

            {/* Height Input with Unit Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between ml-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Height</label>
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setHeightUnit('cm')}
                    className={`px-2 py-0.5 text-[9px] font-black rounded-md transition-colors ${heightUnit === 'cm' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    CM
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeightUnit('in')}
                    className={`px-2 py-0.5 text-[9px] font-black rounded-md transition-colors ${heightUnit === 'in' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    IN
                  </button>
                </div>
              </div>
              <input 
                type="number" 
                min={heightUnit === 'cm' ? "30" : "12"}
                max={heightUnit === 'cm' ? "250" : "100"}
                step="0.1"
                value={heightVal} 
                onChange={(e) => {
                  setErrorMsg('');
                  setHeightVal(e.target.value);
                }}
                className="w-full px-4 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-indigo-500/20 transition-all text-xs font-bold text-slate-800 outline-none"
                placeholder={`e.g. ${heightUnit === 'cm' ? '175' : '69'}`}
              />
              {heightVal && calculatedNormalizedCm > 0 && (
                <p className="text-[9px] font-bold text-indigo-600 ml-2">
                  {heightUnit === 'in' 
                    ? `Normalized: ${calculatedNormalizedCm} cm` 
                    : `Equivalent: ${(calculatedNormalizedCm / 2.54).toFixed(1)} in`}
                </p>
              )}
            </div>

            {/* Gender Select */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Gender</label>
              <select 
                name="gender" 
                value={formData.gender} 
                onChange={handleChange}
                className="w-full px-4 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-teal-500/20 transition-all text-xs font-bold text-slate-800 outline-none appearance-none"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
          </div>

          {bmiData && (
            <div className={`p-4 rounded-2xl border ${bmiData.badgeClass} flex items-center justify-between text-xs font-bold shadow-sm`}>
              <div className="flex items-center gap-2">
                <Activity size={16} />
                <span>Calculated Body Mass Index (BMI): <strong>{bmiData.bmi} kg/m²</strong></span>
              </div>
              <span className="uppercase text-[9px] tracking-widest font-black px-2.5 py-1 rounded-full border border-current">
                {bmiData.category}
              </span>
            </div>
          )}

          <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-100">
            <BloodPressureInput 
              value={baselineBp}
              label="Baseline Blood Pressure (SYS/DIA mmHg)"
              placeholder="e.g. 120/80"
              onChange={(formatted) => setBaselineBp(formatted)}
            />
          </div>

          {(formData.gender === 'Female' || formData.gender === 'Other') && (
            <div className="space-y-2 bg-pink-50/50 p-4 rounded-2xl border border-pink-100">
              <label className="text-[10px] font-black text-pink-700 uppercase tracking-[0.2em] ml-2 flex items-center gap-1.5">
                <span>Pregnancy / Maternal Status</span>
                <span className="text-[9px] bg-pink-200 text-pink-800 px-2 py-0.5 rounded-full">Teratogenicity Trigger</span>
              </label>
              <select 
                name="pregnancy_status" 
                value={formData.pregnancy_status} 
                onChange={handleChange}
                className="w-full px-4 py-4 rounded-2xl border-2 border-pink-100 bg-white focus:border-pink-500/30 transition-all text-xs font-bold text-slate-800 outline-none appearance-none"
              >
                <option value="Not Pregnant">Not Pregnant</option>
                <option value="1st Trimester">1st Trimester (0-12 Weeks - Organogenesis Phase)</option>
                <option value="2nd Trimester">2nd Trimester (13-27 Weeks)</option>
                <option value="3rd Trimester">3rd Trimester (28-40+ Weeks - High Ductus Risk)</option>
                <option value="Lactating">Lactating / Breastfeeding</option>
                <option value="Not Applicable">Not Applicable</option>
              </select>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Medical Conditions</label>
            <textarea 
              name="medicalConditions" 
              value={formData.medicalConditions} 
              onChange={handleChange}
              rows={2}
              className="w-full px-6 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-teal-500/20 transition-all text-sm font-bold text-slate-800 outline-none resize-none"
              placeholder="e.g. Hypertension, Diabetes"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Known Allergies</label>
            <textarea 
              name="knownAllergies" 
              value={formData.knownAllergies} 
              onChange={handleChange}
              rows={2}
              className="w-full px-6 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-rose-500/20 transition-all text-sm font-bold text-slate-800 outline-none resize-none"
              placeholder="e.g. Penicillin, Peanuts"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Current Medications</label>
            <textarea 
              name="currentMedications" 
              value={formData.currentMedications} 
              onChange={handleChange}
              rows={2}
              className="w-full px-6 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:bg-white focus:border-teal-500/20 transition-all text-sm font-bold text-slate-800 outline-none resize-none"
              placeholder="e.g. Lisinopril 10mg"
            />
          </div>

          {/* Optional Family Link / Caregiver Setup */}
          <div className="p-6 bg-slate-50 border border-slate-200 rounded-[2rem] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-100 text-indigo-600 rounded-xl">
                  <Users size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-800 uppercase italic tracking-tight">Family & Caregiver Link</h4>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Optionally link a relative or caregiver for safety alerts</p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={formData.addFamilyLinkNow} 
                  onChange={(e) => setFormData({ ...formData, addFamilyLinkNow: e.target.checked })}
                  className="sr-only peer" 
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            {formData.addFamilyLinkNow ? (
              <div className="pt-4 border-t border-slate-200 space-y-4 animate-fadeIn">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Caregiver Name</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Sarah Connor"
                      value={formData.caregiverName}
                      onChange={(e) => setFormData({ ...formData, caregiverName: e.target.value })}
                      className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Caregiver Email *</label>
                    <input 
                      type="email" 
                      required={formData.addFamilyLinkNow}
                      placeholder="caregiver@example.com"
                      value={formData.caregiverEmail}
                      onChange={(e) => setFormData({ ...formData, caregiverEmail: e.target.value })}
                      className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Caregiver Phone</label>
                    <input 
                      type="tel" 
                      placeholder="+1 (555) 019-2834"
                      value={formData.caregiverPhone}
                      onChange={(e) => setFormData({ ...formData, caregiverPhone: e.target.value })}
                      className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Relationship</label>
                    <select
                      value={formData.relationship}
                      onChange={(e) => setFormData({ ...formData, relationship: e.target.value })}
                      className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Spouse">Spouse / Partner</option>
                      <option value="Parent">Parent / Guardian</option>
                      <option value="Child">Adult Child</option>
                      <option value="Sibling">Sibling</option>
                      <option value="Nurse / Caregiver">Professional Caregiver</option>
                      <option value="Other">Other Relative</option>
                    </select>
                  </div>
                </div>

                <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Granted Permissions</span>
                  <div className="flex flex-wrap gap-3">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                      <input 
                        type="checkbox" 
                        checked={formData.permReceiveAlerts}
                        onChange={(e) => setFormData({ ...formData, permReceiveAlerts: e.target.checked })}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Missed Dose SMS Alerts</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                      <input 
                        type="checkbox" 
                        checked={formData.permViewProfile}
                        onChange={(e) => setFormData({ ...formData, permViewProfile: e.target.checked })}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>View Health Summary</span>
                    </label>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[11px] font-medium text-slate-500 italic">
                You can skip this step now and easily add family members later anytime from your Family Link tab in the patient dashboard.
              </p>
            )}
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-teal-600 hover:bg-teal-700 text-white font-black py-5 rounded-2xl shadow-xl shadow-teal-600/20 transition-all active:scale-95 disabled:opacity-70 uppercase tracking-[0.2em] italic"
          >
            {loading ? 'Initializing Protocol...' : 'Finalize Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}
