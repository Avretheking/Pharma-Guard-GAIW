import React, { useState, useEffect } from 'react';
import { 
  Users, UserPlus, ShieldAlert, Heart, Bell, CheckCircle2, AlertTriangle, 
  Clock, Share2, Copy, Trash2, Check, ExternalLink, Activity, PhoneCall, 
  Send, Sparkles, QrCode, ShieldCheck, RefreshCw, Eye, EyeOff, Pill, ChevronRight
} from 'lucide-react';
import Layout from '../components/Layout';
import NavigationHeader from '../components/NavigationHeader';
import { useAuth } from '../contexts/AuthContext';
import { 
  collection, query, where, getDocs, addDoc, updateDoc, doc, deleteDoc, 
  onSnapshot, serverTimestamp 
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { Link } from 'react-router-dom';

export interface CaregiverLink {
  id?: string;
  patientId: string;
  patientName: string;
  patientEmail: string;
  caregiverName: string;
  caregiverEmail: string;
  caregiverPhone: string;
  relationship: string;
  status: 'active' | 'pending' | 'paused';
  inviteCode: string;
  permissions: {
    viewProfile: boolean;
    receiveAlerts: boolean;
    manageDoses: boolean;
  };
  createdAt?: any;
}

export interface MissedDoseAlert {
  id?: string;
  patientId: string;
  patientName: string;
  medicationName: string;
  dosage: string;
  timeSlot: string;
  scheduledTime: string;
  caregiverEmails: string[];
  status: 'unread' | 'acknowledged' | 'resolved';
  createdAt?: any;
}

// Mock initial data if Firestore query returns empty for demo mode
const DEMO_CAREGIVERS: CaregiverLink[] = [
  {
    id: 'link-1',
    patientId: 'demo-patient',
    patientName: 'Rajesh Kumar',
    patientEmail: 'rajesh.kumar@example.com',
    caregiverName: 'Dr. Sunita Sharma',
    caregiverEmail: 'sunita.sharma@hospital.org',
    caregiverPhone: '+91 98111 22334',
    relationship: 'Family Physician / Care Coordinator',
    status: 'active',
    inviteCode: 'FL-902188',
    permissions: { viewProfile: true, receiveAlerts: true, manageDoses: true }
  },
  {
    id: 'link-2',
    patientId: 'demo-patient',
    patientName: 'Rajesh Kumar',
    patientEmail: 'rajesh.kumar@example.com',
    caregiverName: 'Ananya Kumar',
    caregiverEmail: 'ananya.k@example.com',
    caregiverPhone: '+91 98765 43210',
    relationship: 'Daughter / Primary Home Caregiver',
    status: 'active',
    inviteCode: 'FL-481920',
    permissions: { viewProfile: true, receiveAlerts: true, manageDoses: false }
  }
];

const DEMO_MISSED_ALERTS: MissedDoseAlert[] = [
  {
    id: 'alert-1',
    patientId: 'demo-patient',
    patientName: 'Rajesh Kumar',
    medicationName: 'Metformin 500mg SR',
    dosage: '1 Tablet',
    timeSlot: 'Morning',
    scheduledTime: '08:30 AM',
    caregiverEmails: ['sunita.sharma@hospital.org', 'ananya.k@example.com'],
    status: 'unread',
    createdAt: new Date().toISOString()
  }
];

export default function FamilyLink() {
  const { currentUser, userProfile, isDemoSession } = useAuth();
  const [activeTab, setActiveTab] = useState<'my-caregivers' | 'caregiver-view' | 'alerts'>('my-caregivers');
  
  // Caregiver Links State
  const [caregivers, setCaregivers] = useState<CaregiverLink[]>(DEMO_CAREGIVERS);
  const [loadingLinks, setLoadingLinks] = useState(false);

  // Missed Dose Alerts State
  const [alerts, setAlerts] = useState<MissedDoseAlert[]>(DEMO_MISSED_ALERTS);
  const [loadingAlerts, setLoadingAlerts] = useState(false);

  // Invite Modal / Form
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [caregiverName, setCaregiverName] = useState('');
  const [caregiverEmail, setCaregiverEmail] = useState('');
  const [caregiverPhone, setCaregiverPhone] = useState('');
  const [relationship, setRelationship] = useState('Spouse');
  const [permViewProfile, setPermViewProfile] = useState(true);
  const [permReceiveAlerts, setPermReceiveAlerts] = useState(true);
  const [permManageDoses, setPermManageDoses] = useState(true);
  
  const [generatedInviteCode, setGeneratedInviteCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);

  // Simulated Caregiver View Patient Selection
  const [selectedCareRecipient, setSelectedCareRecipient] = useState<{
    name: string;
    relationship: string;
    bloodGroup: string;
    allergies: string[];
    chronicConditions: string[];
    adherenceRate: number;
    missedDosesToday: number;
  }>({
    name: 'Ramesh Kumar (Father - Age 72)',
    relationship: 'Father',
    bloodGroup: 'B Positive (B+)',
    allergies: ['Penicillin', 'Sulfa Drugs'],
    chronicConditions: ['Hypertension', 'Type 2 Diabetes'],
    adherenceRate: 85,
    missedDosesToday: 1
  });

  // Load Caregiver Links from Firestore
  useEffect(() => {
    if (!currentUser?.uid) return;
    if (isDemoSession || !auth.currentUser) {
      setCaregivers(DEMO_CAREGIVERS);
      setLoadingLinks(false);
      return;
    }

    setLoadingLinks(true);
    const q = query(
      collection(db, 'familyLinks'),
      where('patientId', '==', currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const fetched = snapshot.docs.map(docSnap => ({
          id: docSnap.id,
          ...docSnap.data()
        })) as CaregiverLink[];
        setCaregivers(fetched);
      } else {
        setCaregivers(DEMO_CAREGIVERS);
      }
      setLoadingLinks(false);
    }, (err) => {
      console.warn("Firestore error loading family links, falling back to cached state:", err);
      setLoadingLinks(false);
    });

    return () => unsubscribe();
  }, [currentUser?.uid, isDemoSession]);

  // Load Missed Dose Alerts from Firestore
  useEffect(() => {
    if (!currentUser?.uid || isDemoSession || !auth.currentUser) {
      setAlerts(DEMO_MISSED_ALERTS);
      setLoadingAlerts(false);
      return;
    }

    setLoadingAlerts(true);
    const q = query(
      collection(db, 'missedDoseAlerts'),
      where('status', 'in', ['unread', 'acknowledged'])
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const fetched = snapshot.docs.map(docSnap => ({
          id: docSnap.id,
          ...docSnap.data()
        })) as MissedDoseAlert[];
        setAlerts(fetched);
      } else {
        setAlerts(DEMO_MISSED_ALERTS);
      }
      setLoadingAlerts(false);
    }, (err) => {
      console.warn("Firestore error loading alerts:", err);
      setLoadingAlerts(false);
    });

    return () => unsubscribe();
  }, [currentUser?.uid, isDemoSession]);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caregiverEmail.trim() || !caregiverName.trim()) return;

    if (!/\S+@\S+\.\S+/.test(caregiverEmail.trim())) {
      alert("Please enter a valid caregiver email address.");
      return;
    }

    const newCode = 'FL-' + Math.floor(100000 + Math.random() * 900000);
    const newLink: CaregiverLink = {
      patientId: currentUser?.uid || 'demo-patient',
      patientName: userProfile?.displayName || 'Rajesh Kumar',
      patientEmail: currentUser?.email || 'rajesh.kumar@example.com',
      caregiverName,
      caregiverEmail,
      caregiverPhone: caregiverPhone || '+91 98000 11223',
      relationship,
      status: 'active',
      inviteCode: newCode,
      permissions: {
        viewProfile: permViewProfile,
        receiveAlerts: permReceiveAlerts,
        manageDoses: permManageDoses
      },
      createdAt: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, 'familyLinks'), newLink);
      setActionSuccessMsg(`Caregiver link created for ${caregiverName}!`);
    } catch (err) {
      console.error("Error creating family link in Firestore:", err);
      setCaregivers(prev => [newLink, ...prev]);
      setActionSuccessMsg(`Caregiver invite code generated: ${newCode}`);
    }

    setGeneratedInviteCode(newCode);
    setTimeout(() => setActionSuccessMsg(null), 5000);
  };

  const handleTogglePermission = async (linkId: string | undefined, key: 'viewProfile' | 'receiveAlerts' | 'manageDoses') => {
    const updatedList = caregivers.map(c => {
      if (c.id === linkId) {
        const currentPerms = c.permissions;
        return {
          ...c,
          permissions: {
            ...currentPerms,
            [key]: !currentPerms[key]
          }
        };
      }
      return c;
    });

    setCaregivers(updatedList);

    if (linkId && !linkId.startsWith('link-')) {
      try {
        const targetLink = updatedList.find(c => c.id === linkId);
        if (targetLink) {
          await updateDoc(doc(db, 'familyLinks', linkId), {
            permissions: targetLink.permissions
          });
        }
      } catch (err) {
        console.error("Error updating permissions:", err);
      }
    }
  };

  const handleDeleteLink = async (linkId?: string) => {
    if (!linkId) return;
    setCaregivers(prev => prev.filter(c => c.id !== linkId));
    if (!linkId.startsWith('link-')) {
      try {
        await deleteDoc(doc(db, 'familyLinks', linkId));
      } catch (err) {
        console.error("Error deleting link:", err);
      }
    }
    setActionSuccessMsg("Caregiver link removed successfully.");
    setTimeout(() => setActionSuccessMsg(null), 4000);
  };

  const handleSimulateMissedDose = async () => {
    const newAlert: MissedDoseAlert = {
      patientId: currentUser?.uid || 'demo-patient',
      patientName: userProfile?.displayName || 'Rajesh Kumar',
      medicationName: 'Telmisartan 40mg',
      dosage: '1 Tablet',
      timeSlot: 'Morning',
      scheduledTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      caregiverEmails: caregivers.map(c => c.caregiverEmail),
      status: 'unread',
      createdAt: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, 'missedDoseAlerts'), newAlert);
      setActionSuccessMsg("📢 Simulated Missed Dose Alert dispatched to assigned caregivers!");
    } catch (err) {
      console.error("Error creating alert:", err);
      setAlerts(prev => [newAlert, ...prev]);
      setActionSuccessMsg("📢 Missed Dose Alert dispatched to family link network!");
    }

    setActiveTab('alerts');
    setTimeout(() => setActionSuccessMsg(null), 5000);
  };

  const handleAcknowledgeAlert = async (alertId?: string) => {
    if (!alertId) return;
    setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status: 'acknowledged' } : a));
    if (!alertId.startsWith('alert-')) {
      try {
        await updateDoc(doc(db, 'missedDoseAlerts', alertId), { status: 'acknowledged' });
      } catch (err) {
        console.error(err);
      }
    }
    setActionSuccessMsg("Alert marked as acknowledged by caregiver.");
    setTimeout(() => setActionSuccessMsg(null), 3000);
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 3000);
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <NavigationHeader />

        {/* Hero Header */}
        <div className="relative overflow-hidden bg-slate-900 rounded-[2.5rem] p-8 md:p-12 text-white shadow-2xl border border-slate-800">
          <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-teal-600/20 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-black uppercase tracking-widest">
                <Users size={14} /> Family Link Safety Engine
              </div>
              <h1 className="text-3xl md:text-5xl font-black tracking-tight leading-tight">
                Caregiver Health Sharing & Missed Dose Network
              </h1>
              <p className="text-slate-300 text-sm md:text-base font-medium leading-relaxed">
                Connect your health profile with family members and assigned caregivers. 
                Ensure instant alerts for missed medication doses, access control, and remote care coordination.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                onClick={() => setIsInviteOpen(true)}
                className="px-6 py-3.5 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-black rounded-2xl text-xs uppercase tracking-wider shadow-lg shadow-teal-500/20 transition-all active:scale-95 flex items-center gap-2"
              >
                <UserPlus size={16} /> Assign Caregiver
              </button>
              <button
                onClick={handleSimulateMissedDose}
                className="px-5 py-3.5 bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 border border-rose-500/40 font-black rounded-2xl text-xs uppercase tracking-wider transition-all active:scale-95 flex items-center gap-2"
              >
                <ShieldAlert size={16} /> Test Missed Dose Alert
              </button>
            </div>
          </div>
        </div>

        {/* Global Alert Notification Banner */}
        {actionSuccessMsg && (
          <div className="p-4 bg-emerald-500 text-slate-950 font-black rounded-2xl flex items-center justify-between gap-3 shadow-xl animate-in fade-in">
            <span className="flex items-center gap-2 text-xs">
              <CheckCircle2 size={18} /> {actionSuccessMsg}
            </span>
            <button onClick={() => setActionSuccessMsg(null)} className="p-1 hover:bg-emerald-600/40 rounded-lg">
              ✕
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100 rounded-2xl border border-slate-200">
          <button
            onClick={() => setActiveTab('my-caregivers')}
            className={`flex-1 min-w-[140px] py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
              activeTab === 'my-caregivers'
                ? 'bg-white text-indigo-700 shadow-md border border-indigo-100'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users size={16} /> My Caregivers ({caregivers.length})
          </button>
          <button
            onClick={() => setActiveTab('caregiver-view')}
            className={`flex-1 min-w-[140px] py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
              activeTab === 'caregiver-view'
                ? 'bg-white text-indigo-700 shadow-md border border-indigo-100'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Heart size={16} /> Patients I Care For
          </button>
          <button
            onClick={() => setActiveTab('alerts')}
            className={`flex-1 min-w-[140px] py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
              activeTab === 'alerts'
                ? 'bg-rose-600 text-white shadow-md'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bell size={16} /> Missed Dose Alerts ({alerts.filter(a => a.status === 'unread').length})
          </button>
        </div>

        {/* TAB 1: MY CAREGIVERS */}
        {activeTab === 'my-caregivers' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
              <div>
                <h2 className="text-xl font-black text-slate-900 tracking-tight">Assigned Caregiver Network</h2>
                <p className="text-xs font-medium text-slate-500 mt-0.5">
                  Caregivers with access to your health passport and automated missed dose escalations.
                </p>
              </div>
              <button
                onClick={() => setIsInviteOpen(true)}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-2 shrink-0"
              >
                <UserPlus size={14} /> Add Caregiver Link
              </button>
            </div>

            {caregivers.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-slate-300 space-y-4">
                <Users size={48} className="mx-auto text-slate-300" />
                <div>
                  <h3 className="text-base font-bold text-slate-800">No Caregivers Linked Yet</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Add family members or healthcare providers so they can monitor your adherence and receive alerts if you miss a dose.
                  </p>
                </div>
                <button
                  onClick={() => setIsInviteOpen(true)}
                  className="px-5 py-2.5 bg-indigo-600 text-white font-black rounded-xl text-xs uppercase tracking-wider hover:bg-indigo-700 transition-colors"
                >
                  Invite First Caregiver
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {caregivers.map((link) => (
                  <div key={link.id || link.inviteCode} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-all space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-500 to-teal-500 text-white font-black text-lg flex items-center justify-center shadow-md">
                          {link.caregiverName.charAt(0)}
                        </div>
                        <div>
                          <h3 className="font-black text-slate-900 text-base">{link.caregiverName}</h3>
                          <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 inline-block mt-0.5">
                            {link.relationship}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDeleteLink(link.id)}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                        title="Remove Link"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-2xl text-xs space-y-1.5 border border-slate-100">
                      <div className="flex justify-between text-slate-600">
                        <span className="font-bold">Email:</span>
                        <span className="font-medium text-slate-900">{link.caregiverEmail}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span className="font-bold">Phone:</span>
                        <span className="font-medium text-slate-900">{link.caregiverPhone}</span>
                      </div>
                      <div className="flex justify-between text-slate-600 items-center pt-1">
                        <span className="font-bold">Pairing Code:</span>
                        <div className="flex items-center gap-1.5 font-mono text-indigo-700 font-black">
                          {link.inviteCode}
                          <button
                            onClick={() => handleCopyCode(link.inviteCode)}
                            className="p-1 hover:bg-indigo-100 rounded text-slate-500"
                            title="Copy code"
                          >
                            <Copy size={12} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Permission Toggles */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                        Caregiver Access Permissions
                      </span>

                      <div className="grid grid-cols-1 gap-2 text-xs font-semibold">
                        <button
                          onClick={() => handleTogglePermission(link.id, 'viewProfile')}
                          className={`p-2.5 rounded-xl border flex items-center justify-between transition-all ${
                            link.permissions.viewProfile
                              ? 'bg-teal-50/70 border-teal-200 text-teal-900'
                              : 'bg-slate-50 border-slate-200 text-slate-400'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Eye size={14} /> View Health Passport
                          </span>
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                            link.permissions.viewProfile ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 text-slate-600'
                          }`}>
                            {link.permissions.viewProfile ? 'Enabled' : 'Disabled'}
                          </span>
                        </button>

                        <button
                          onClick={() => handleTogglePermission(link.id, 'receiveAlerts')}
                          className={`p-2.5 rounded-xl border flex items-center justify-between transition-all ${
                            link.permissions.receiveAlerts
                              ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                              : 'bg-slate-50 border-slate-200 text-slate-400'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Bell size={14} /> Missed Dose Escalations
                          </span>
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                            link.permissions.receiveAlerts ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-600'
                          }`}>
                            {link.permissions.receiveAlerts ? 'Active' : 'Muted'}
                          </span>
                        </button>

                        <button
                          onClick={() => handleTogglePermission(link.id, 'manageDoses')}
                          className={`p-2.5 rounded-xl border flex items-center justify-between transition-all ${
                            link.permissions.manageDoses
                              ? 'bg-indigo-50/70 border-indigo-200 text-indigo-900'
                              : 'bg-slate-50 border-slate-200 text-slate-400'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Pill size={14} /> Mark Doses on Behalf
                          </span>
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                            link.permissions.manageDoses ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'
                          }`}>
                            {link.permissions.manageDoses ? 'Allowed' : 'View Only'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CAREGIVER VIEW */}
        {activeTab === 'caregiver-view' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-indigo-900 to-slate-900 text-white p-8 rounded-3xl shadow-xl space-y-6 border border-indigo-800/40">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 flex items-center gap-1.5 mb-1">
                    <Heart size={14} /> Caregiver Mode
                  </span>
                  <h2 className="text-2xl font-black tracking-tight">Active Family Health Monitoring</h2>
                  <p className="text-xs font-medium text-slate-300">
                    Switch between family members and care recipients to view live adherence and health profiles.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-300">Select Recipient:</span>
                  <select
                    onChange={(e) => {
                      if (e.target.value === 'father') {
                        setSelectedCareRecipient({
                          name: 'Ramesh Kumar (Father - Age 72)',
                          relationship: 'Father',
                          bloodGroup: 'B Positive (B+)',
                          allergies: ['Penicillin'],
                          chronicConditions: ['Hypertension', 'Type 2 Diabetes'],
                          adherenceRate: 85,
                          missedDosesToday: 1
                        });
                      } else {
                        setSelectedCareRecipient({
                          name: 'Ananya Kumar (Daughter - Age 8)',
                          relationship: 'Daughter',
                          bloodGroup: 'O Positive (O+)',
                          allergies: ['Peanuts'],
                          chronicConditions: ['Mild Asthma'],
                          adherenceRate: 100,
                          missedDosesToday: 0
                        });
                      }
                    }}
                    className="px-4 py-2 bg-slate-800 text-white border border-slate-700 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-400"
                  >
                    <option value="father">Ramesh Kumar (Father)</option>
                    <option value="daughter">Ananya Kumar (Daughter)</option>
                  </select>
                </div>
              </div>

              {/* Patient Live Summary Card */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-800">
                <div className="bg-slate-800/80 p-5 rounded-2xl border border-slate-700/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Health Passport Data</span>
                    <Link to="/health-passport" className="text-teal-400 text-xs font-bold hover:underline flex items-center gap-1">
                      Full Passport <ExternalLink size={12} />
                    </Link>
                  </div>
                  <div>
                    <h3 className="font-black text-lg text-white">{selectedCareRecipient.name}</h3>
                    <p className="text-xs text-teal-300 font-semibold mt-0.5">Blood Group: {selectedCareRecipient.bloodGroup}</p>
                  </div>
                  <div className="text-xs space-y-1 text-slate-300">
                    <p><strong className="text-slate-400">Allergies:</strong> {selectedCareRecipient.allergies.join(', ')}</p>
                    <p><strong className="text-slate-400">Conditions:</strong> {selectedCareRecipient.chronicConditions.join(', ')}</p>
                  </div>
                </div>

                <div className="bg-slate-800/80 p-5 rounded-2xl border border-slate-700/60 space-y-3">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">Adherence Performance</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-emerald-400">{selectedCareRecipient.adherenceRate}%</span>
                    <span className="text-xs text-slate-400 font-bold">7-Day Compliance</span>
                  </div>
                  <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div className="bg-emerald-400 h-full rounded-full" style={{ width: `${selectedCareRecipient.adherenceRate}%` }} />
                  </div>
                  <p className="text-xs text-slate-300">
                    {selectedCareRecipient.missedDosesToday > 0 
                      ? `⚠️ ${selectedCareRecipient.missedDosesToday} dose missed today!` 
                      : '✓ All scheduled doses taken today.'}
                  </p>
                </div>

                <div className="bg-slate-800/80 p-5 rounded-2xl border border-slate-700/60 space-y-3 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">Caregiver Actions</span>
                    <p className="text-xs text-slate-300 font-medium">Send an encouraging nudge or check dose logs.</p>
                  </div>
                  <div className="space-y-2">
                    <button
                      onClick={() => {
                        setActionSuccessMsg(`Caregiver reminder sent to ${selectedCareRecipient.name}!`);
                        setTimeout(() => setActionSuccessMsg(null), 3000);
                      }}
                      className="w-full py-2.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black rounded-xl text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                    >
                      <Send size={14} /> Send Dose Reminder Nudge
                    </button>
                    <Link
                      to="/medications"
                      className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-xs uppercase tracking-wider text-center block"
                    >
                      View Full Schedule
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: MISSED DOSE ALERTS */}
        {activeTab === 'alerts' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <ShieldAlert className="text-rose-600" size={20} /> Missed Medication Dose Escalations
                </h2>
                <p className="text-xs font-medium text-slate-500 mt-0.5">
                  Realtime notification feed dispatched to assigned family caregivers when a dose is past due.
                </p>
              </div>

              <button
                onClick={handleSimulateMissedDose}
                className="px-4 py-2 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 font-black rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-2 shrink-0"
              >
                <RefreshCw size={14} /> Trigger Test Alert
              </button>
            </div>

            {alerts.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-slate-300 space-y-3">
                <CheckCircle2 size={48} className="mx-auto text-emerald-500" />
                <h3 className="text-base font-bold text-slate-800">No Active Missed Dose Alerts</h3>
                <p className="text-xs text-slate-500">All family members are currently compliant with their dose schedules!</p>
              </div>
            ) : (
              <div className="space-y-4">
                {alerts.map((alert) => (
                  <div
                    key={alert.id || alert.medicationName}
                    className={`p-6 rounded-3xl border transition-all flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${
                      alert.status === 'unread'
                        ? 'bg-rose-50/80 border-rose-300 shadow-md animate-in fade-in'
                        : 'bg-white border-slate-200 opacity-80'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white font-black flex items-center justify-center shrink-0 shadow-lg shadow-rose-600/20">
                        <AlertTriangle size={22} />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 bg-rose-600 text-white text-[10px] font-black uppercase rounded-full tracking-wider">
                            Urgent Missed Dose
                          </span>
                          <span className="text-xs text-slate-500 font-bold">
                            {new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        <h3 className="text-lg font-black text-slate-900">
                          {alert.patientName} missed dose of <span className="text-rose-700 underline">{alert.medicationName}</span> ({alert.dosage})
                        </h3>

                        <p className="text-xs font-semibold text-slate-600">
                          Scheduled Time Slot: <strong className="text-slate-900">{alert.timeSlot} ({alert.scheduledTime})</strong>. 
                          Caregiver Escalation Dispatched to: {alert.caregiverEmails.join(', ')}.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 w-full md:w-auto">
                      {alert.status === 'unread' && (
                        <button
                          onClick={() => handleAcknowledgeAlert(alert.id)}
                          className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl text-xs uppercase tracking-wider shadow-md transition-all flex-1 md:flex-initial text-center"
                        >
                          Acknowledge Alert
                        </button>
                      )}

                      <Link
                        to="/medications"
                        className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-xl text-xs uppercase tracking-wider transition-colors flex-1 md:flex-initial text-center"
                      >
                        Log Dose Taken
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* INVITE CAREGIVER MODAL */}
        {isInviteOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-8 space-y-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
              <div className="flex justify-between items-center pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-xl font-black text-slate-900 tracking-tight">Assign Caregiver Link</h3>
                  <p className="text-xs text-slate-500 font-medium">Generate an authorization invite for family or medical staff.</p>
                </div>
                <button
                  onClick={() => { setIsInviteOpen(false); setGeneratedInviteCode(null); }}
                  className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-700"
                >
                  ✕
                </button>
              </div>

              {!generatedInviteCode ? (
                <form onSubmit={handleCreateInvite} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-1">Caregiver Full Name</label>
                    <input
                      type="text"
                      required
                      value={caregiverName}
                      onChange={(e) => setCaregiverName(e.target.value)}
                      placeholder="e.g. Dr. Sunita Sharma or Priya Kumar"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-1">Email Address</label>
                      <input
                        type="email"
                        required
                        value={caregiverEmail}
                        onChange={(e) => setCaregiverEmail(e.target.value)}
                        placeholder="caregiver@example.com"
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-1">Phone Number</label>
                      <input
                        type="tel"
                        value={caregiverPhone}
                        onChange={(e) => setCaregiverPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-1">Relationship</label>
                    <select
                      value={relationship}
                      onChange={(e) => setRelationship(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Spouse">Spouse</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Parent">Parent</option>
                      <option value="Sibling">Sibling</option>
                      <option value="Nurse / Home Caregiver">Nurse / Home Caregiver</option>
                      <option value="Family Physician">Family Physician</option>
                    </select>
                  </div>

                  <div className="space-y-2 pt-2">
                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest block">Permissions Granted</span>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permViewProfile}
                        onChange={(e) => setPermViewProfile(e.target.checked)}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      View Health Passport (Allergies, Blood group, ICE Contacts)
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permReceiveAlerts}
                        onChange={(e) => setPermReceiveAlerts(e.target.checked)}
                        className="rounded text-rose-600 focus:ring-rose-500"
                      />
                      Receive Urgent Missed Medication Dose Escalations
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permManageDoses}
                        onChange={(e) => setPermManageDoses(e.target.checked)}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      Log Doses Taken on Patient's Behalf
                    </label>
                  </div>

                  <div className="pt-4 flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setIsInviteOpen(false)}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-indigo-600/20"
                    >
                      Generate Invite Link
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-6 text-center py-4">
                  <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full mx-auto flex items-center justify-center">
                    <ShieldCheck size={32} />
                  </div>
                  <div>
                    <h4 className="text-lg font-black text-slate-900">Caregiver Link Created!</h4>
                    <p className="text-xs text-slate-500 mt-1">Share this unique pairing code with {caregiverName}:</p>
                  </div>

                  <div className="p-4 bg-slate-900 text-teal-400 rounded-2xl font-mono text-2xl font-black flex items-center justify-center gap-3">
                    {generatedInviteCode}
                    <button
                      onClick={() => handleCopyCode(generatedInviteCode)}
                      className="p-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs transition-colors"
                      title="Copy Pairing Code"
                    >
                      {copiedCode ? <Check size={16} /> : <Copy size={16} />}
                    </button>
                  </div>

                  <button
                    onClick={() => { setIsInviteOpen(false); setGeneratedInviteCode(null); }}
                    className="w-full py-3 bg-indigo-600 text-white font-black rounded-xl text-xs uppercase tracking-wider"
                  >
                    Done & Return to Network
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
