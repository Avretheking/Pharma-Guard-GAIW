import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, query, where, orderBy, getDocs, addDoc, serverTimestamp, updateDoc, onSnapshot } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { ArrowLeft, User, Activity, AlertTriangle, Pill, ClipboardList, Clock, Heart, Shield, CheckCircle2, ChevronRight, FileText, X, Database, Search, ShieldCheck, Plus, Loader2, Video, Baby, Zap, TrendingUp, TrendingDown, Play, Pause, RefreshCw, Thermometer, Wind, Mic, MicOff, Volume2, Square } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, ReferenceLine } from 'recharts';
import NavigationHeader from '../../components/NavigationHeader';
import { BloodPressureInput } from '../../components/vitals/BloodPressureInput';

const CustomVitalsTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-slate-900/95 text-white p-4 rounded-2xl shadow-2xl border border-slate-700 backdrop-blur-md text-xs space-y-2.5 min-w-[210px]">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <span className="font-black text-slate-300 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
            <Clock size={12} className="text-teal-400" /> {data.timeLabel}
          </span>
          {data.note && (
            <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded text-[9px] font-bold italic truncate max-w-[100px]">
              {data.note}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-slate-800/60 p-2 rounded-xl border border-slate-700/50">
            <p className="text-[8px] font-black text-rose-400 uppercase tracking-widest">Blood Pressure</p>
            <p className="text-base font-black text-white">
              {data.systolic}/{data.diastolic} <span className="text-[9px] text-slate-400 font-normal">mmHg</span>
            </p>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-xl border border-slate-700/50">
            <p className="text-[8px] font-black text-emerald-400 uppercase tracking-widest">Heart Rate</p>
            <p className="text-base font-black text-white">
              {data.heartRate} <span className="text-[9px] text-slate-400 font-normal">BPM</span>
            </p>
          </div>
        </div>
        <div className="flex justify-between items-center pt-1 border-t border-slate-800 text-[10px] text-slate-400 font-bold">
          <span>MAP: <strong className="text-slate-200">{data.map}</strong> mmHg</span>
          <span>SpO2: <strong className="text-slate-200">{data.spo2 || 98}%</strong></span>
        </div>
      </div>
    );
  }
  return null;
};

export default function PatientRecord() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [patient, setPatient] = useState<any>(null);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [clinicalNotes, setClinicalNotes] = useState<any[]>([]);
  const [examResults, setExamResults] = useState<any[]>([]);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEHR, setShowEHR] = useState(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [isNoteHistoryModalOpen, setIsNoteHistoryModalOpen] = useState(false);
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditingDOB, setIsEditingDOB] = useState(false);
  const [isEditingPregnancy, setIsEditingPregnancy] = useState(false);
  const [isEditingWeight, setIsEditingWeight] = useState(false);
  const [tempName, setTempName] = useState('');
  const [tempDOB, setTempDOB] = useState('');
  const [tempPregnancy, setTempPregnancy] = useState('');
  const [tempWeight, setTempWeight] = useState('');
  const [updatingName, setUpdatingName] = useState(false);
  const [updatingDOB, setUpdatingDOB] = useState(false);
  const [updatingPregnancy, setUpdatingPregnancy] = useState(false);
  const [updatingWeight, setUpdatingWeight] = useState(false);
  const [newNote, setNewNote] = useState({ 
    category: 'Subjective', 
    content: '', 
    diagnosis: '', 
    time: new Date().toISOString().slice(0, 16),
    soap: {
      subjective: '',
      objective: '',
      assessment: '',
      plan: ''
    }
  });
  const [newExam, setNewExam] = useState({ testName: '', datePerformed: new Date().toISOString().split('T')[0], resultValue: '', unit: '', status: 'Normal' });
  const [noteSort, setNoteSort] = useState({ field: 'createdAt', order: 'desc' as 'asc' | 'desc' });
  const [savingNote, setSavingNote] = useState(false);
  const [savingExam, setSavingExam] = useState(false);
  const [recordTab, setRecordTab] = useState<'overview' | 'pregnancy' | 'pediatric' | 'consultations' | 'prescriptions' | 'notes'>('overview');

  // Web Speech API Dictation States
  const [isDictationModalOpen, setIsDictationModalOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [transcript, setTranscript] = useState('');
  const [dictationCategory, setDictationCategory] = useState('Dictated Observation');
  const [dictationDiagnosis, setDictationDiagnosis] = useState('');
  const [dictationTime, setDictationTime] = useState(new Date().toISOString().slice(0, 16));
  const [savingDictatedNote, setSavingDictatedNote] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
    }
  }, []);

  const startDictation = (targetState: 'transcript' | 'soapNote' = 'transcript') => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let currentTranscript = '';
        for (let i = 0; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript + ' ';
        }
        if (targetState === 'soapNote') {
          setNewNote(prev => ({
            ...prev,
            content: (prev.content ? prev.content + ' ' : '') + currentTranscript.trim()
          }));
        } else {
          setTranscript(currentTranscript.trim());
        }
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error("Failed to start speech recognition:", err);
      setIsListening(false);
    }
  };

  const stopDictation = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  const handleSaveDictatedNote = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!transcript.trim() || !userProfile || !patientId) return;

    setSavingDictatedNote(true);
    try {
      const noteData = {
        patientId,
        doctorId: userProfile.uid,
        doctorName: userProfile.displayName || 'Doctor',
        category: dictationCategory,
        content: transcript,
        diagnosis: dictationCategory === 'Assessment' ? dictationDiagnosis : '',
        clinicalTime: dictationTime,
        isDictated: true,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'clinicalNotes'), noteData);

      // Refresh clinical notes list
      const nq = query(
        collection(db, 'clinicalNotes'),
        where('patientId', '==', patientId),
        orderBy('createdAt', 'desc')
      );
      const nSnap = await getDocs(nq);
      setClinicalNotes(nSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

      stopDictation();
      setIsDictationModalOpen(false);
      setTranscript('');
      setDictationDiagnosis('');
    } catch (error) {
      console.error("Error saving dictated note:", error);
    } finally {
      setSavingDictatedNote(false);
    }
  };

  // Real-time Vitals Tracking Visualizer States
  const [vitalsList, setVitalsList] = useState<any[]>([]);
  const [isLiveMonitorActive, setIsLiveMonitorActive] = useState<boolean>(false);
  const [isVitalsModalOpen, setIsVitalsModalOpen] = useState<boolean>(false);
  const [vitalsTimeframe, setVitalsTimeframe] = useState<'24h' | '7d' | '30d' | 'all'>('7d');
  const [vitalsMetricFilter, setVitalsMetricFilter] = useState<'all' | 'bp' | 'hr'>('all');
  const [newVital, setNewVital] = useState({
    systolic: 120,
    diastolic: 80,
    heartRate: 72,
    temperature: 36.8,
    spo2: 98,
    respiratoryRate: 16,
    note: 'Routine check'
  });
  const [savingVital, setSavingVital] = useState(false);

  // Firestore Real-time Listener for Vitals
  useEffect(() => {
    if (!patientId || !auth.currentUser) return;
    const vq = query(
      collection(db, 'vitals'),
      where('patientId', '==', patientId),
      orderBy('timestamp', 'asc')
    );

    const unsubscribe = onSnapshot(vq, (snapshot) => {
      const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setVitalsList(fetched);
    }, (error) => {
      console.warn("Vitals realtime query notice:", error);
    });

    return () => unsubscribe();
  }, [patientId]);

  // Live Telemetry Streaming Simulation Effect
  useEffect(() => {
    if (!isLiveMonitorActive || !patientId) return;

    const interval = setInterval(async () => {
      const latest = vitalsList.length > 0 ? vitalsList[vitalsList.length - 1] : null;
      const baseSys = latest ? Number(latest.systolic) || 120 : 120;
      const baseDia = latest ? Number(latest.diastolic) || 80 : 80;
      const baseHr = latest ? Number(latest.heartRate) || 72 : 72;

      const sysDelta = Math.floor(Math.random() * 5) - 2;
      const diaDelta = Math.floor(Math.random() * 3) - 1;
      const hrDelta = Math.floor(Math.random() * 5) - 2;

      const newSys = Math.min(160, Math.max(90, baseSys + sysDelta));
      const newDia = Math.min(100, Math.max(60, baseDia + diaDelta));
      const newHr = Math.min(120, Math.max(50, baseHr + hrDelta));

      const payload = {
        patientId,
        systolic: newSys,
        diastolic: newDia,
        heartRate: newHr,
        temperature: 36.7,
        spo2: Math.min(100, Math.max(96, 98 + (Math.floor(Math.random() * 3) - 1))),
        respiratoryRate: 16,
        note: 'Live Telemetry Stream',
        timestamp: new Date().toISOString(),
        createdAt: serverTimestamp()
      };

      try {
        await addDoc(collection(db, 'vitals'), payload);
      } catch (e) {
        console.error("Error streaming vital:", e);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [isLiveMonitorActive, patientId, vitalsList]);

  // Seed baseline fallback vitals
  const defaultSeedVitals = useMemo(() => {
    if (!patientId) return [];
    const now = Date.now();
    const hourMs = 3600 * 1000;
    const dayMs = 24 * hourMs;

    const baseReadings = [
      { offset: 6 * dayMs, sys: 124, dia: 82, hr: 76, temp: 36.6, spo2: 98, note: 'Morning Baseline' },
      { offset: 5 * dayMs, sys: 118, dia: 78, hr: 68, temp: 36.5, spo2: 99, note: 'Post-Rest' },
      { offset: 4 * dayMs, sys: 126, dia: 84, hr: 79, temp: 36.8, spo2: 97, note: 'Evening Clinic' },
      { offset: 3 * dayMs, sys: 120, dia: 80, hr: 72, temp: 36.7, spo2: 98, note: 'Routine Check' },
      { offset: 2 * dayMs, sys: 129, dia: 86, hr: 82, temp: 37.0, spo2: 98, note: 'Post-Activity' },
      { offset: 1 * dayMs, sys: 119, dia: 79, hr: 70, temp: 36.6, spo2: 99, note: 'Morning Resting' },
      { offset: 12 * hourMs, sys: 122, dia: 81, hr: 74, temp: 36.7, spo2: 98, note: 'Midday Stream' },
      { offset: 6 * hourMs, sys: 125, dia: 83, hr: 77, temp: 36.8, spo2: 98, note: 'Clinic Visit' },
      { offset: 2 * hourMs, sys: 117, dia: 77, hr: 69, temp: 36.6, spo2: 99, note: 'Post-Medication' },
      { offset: 10 * 60 * 1000, sys: 121, dia: 79, hr: 72, temp: 36.7, spo2: 98, note: 'Telemetry Node' }
    ];

    return baseReadings.map((item, idx) => {
      const time = new Date(now - item.offset);
      return {
        id: `seed-${idx}`,
        patientId,
        systolic: item.sys,
        diastolic: item.dia,
        heartRate: item.hr,
        temperature: item.temp,
        spo2: item.spo2,
        note: item.note,
        timestamp: time.toISOString()
      };
    });
  }, [patientId]);

  const handleSeedVitals = async () => {
    if (!patientId) return;
    try {
      for (const v of defaultSeedVitals) {
        await addDoc(collection(db, 'vitals'), {
          patientId,
          systolic: v.systolic,
          diastolic: v.diastolic,
          heartRate: v.heartRate,
          temperature: v.temperature,
          spo2: v.spo2,
          respiratoryRate: 16,
          note: v.note,
          timestamp: v.timestamp,
          createdAt: serverTimestamp()
        });
      }
    } catch (err) {
      console.error("Error seeding vitals:", err);
    }
  };

  const activeVitalsData = vitalsList.length > 0 ? vitalsList : defaultSeedVitals;

  const sortedVitals = useMemo(() => {
    return [...activeVitalsData].sort((a, b) => {
      const tA = new Date(a.timestamp || (a.createdAt?.toDate ? a.createdAt.toDate() : 0)).getTime();
      const tB = new Date(b.timestamp || (b.createdAt?.toDate ? b.createdAt.toDate() : 0)).getTime();
      return tA - tB;
    });
  }, [activeVitalsData]);

  const filteredVitalsData = useMemo(() => {
    const now = Date.now();
    return sortedVitals.filter(v => {
      const t = new Date(v.timestamp || (v.createdAt?.toDate ? v.createdAt.toDate() : 0)).getTime();
      if (vitalsTimeframe === '24h') return (now - t) <= 24 * 3600 * 1000;
      if (vitalsTimeframe === '7d') return (now - t) <= 7 * 24 * 3600 * 1000;
      if (vitalsTimeframe === '30d') return (now - t) <= 30 * 24 * 3600 * 1000;
      return true;
    }).map(v => {
      const d = new Date(v.timestamp || (v.createdAt?.toDate ? v.createdAt.toDate() : Date.now()));
      const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const sys = Number(v.systolic) || 0;
      const dia = Number(v.diastolic) || 0;
      const hr = Number(v.heartRate) || 0;
      const mapVal = Math.round((sys + 2 * dia) / 3);

      return {
        ...v,
        systolic: sys,
        diastolic: dia,
        heartRate: hr,
        map: mapVal,
        timeLabel: `${dateStr} ${timeStr}`,
        shortTime: timeStr
      };
    });
  }, [sortedVitals, vitalsTimeframe]);

  const latestVital = sortedVitals.length > 0 ? sortedVitals[sortedVitals.length - 1] : null;
  const previousVital = sortedVitals.length > 1 ? sortedVitals[sortedVitals.length - 2] : null;

  const getBPStatus = (sys: number, dia: number) => {
    if (sys >= 180 || dia >= 120) return { label: 'Crisis', color: 'bg-rose-600 text-white border-rose-700' };
    if (sys >= 140 || dia >= 90) return { label: 'Stage 2 HTN', color: 'bg-rose-100 text-rose-700 border-rose-200' };
    if ((sys >= 130 && sys <= 139) || (dia >= 80 && dia <= 89)) return { label: 'Stage 1 HTN', color: 'bg-amber-100 text-amber-800 border-amber-200' };
    if (sys >= 120 && sys <= 129 && dia < 80) return { label: 'Elevated', color: 'bg-yellow-100 text-yellow-800 border-yellow-200' };
    return { label: 'Normal', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' };
  };

  const getHRStatus = (hr: number) => {
    if (hr > 100) return { label: 'Tachycardia', color: 'bg-rose-100 text-rose-700 border-rose-200' };
    if (hr < 60) return { label: 'Bradycardia', color: 'bg-amber-100 text-amber-800 border-amber-200' };
    return { label: 'Normal Sinus', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' };
  };

  const handleAddVital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) return;

    setSavingVital(true);
    try {
      const payload = {
        patientId,
        systolic: Number(newVital.systolic),
        diastolic: Number(newVital.diastolic),
        heartRate: Number(newVital.heartRate),
        temperature: Number(newVital.temperature),
        spo2: Number(newVital.spo2),
        respiratoryRate: Number(newVital.respiratoryRate),
        note: newVital.note || 'Manual Clinical Log',
        timestamp: new Date().toISOString(),
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'vitals'), payload);
      setIsVitalsModalOpen(false);
      setNewVital({
        systolic: 120,
        diastolic: 80,
        heartRate: 72,
        temperature: 36.8,
        spo2: 98,
        respiratoryRate: 16,
        note: 'Routine check'
      });
    } catch (err) {
      console.error("Error logging vital:", err);
    } finally {
      setSavingVital(false);
    }
  };

  const calculateAgeFromDob = (dob?: string): number => {
    if (!dob) return 0;
    const birthDate = new Date(dob);
    if (isNaN(birthDate.getTime())) return 0;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const rawGender = (patient?.medical?.gender || patient?.gender || '').toString().toLowerCase();
  const isFemaleOrNonMale = rawGender !== 'male';

  const patientAge = Number(patient?.medical?.age !== undefined && patient?.medical?.age !== null ? patient?.medical?.age : (patient?.age !== undefined && patient?.age !== null ? patient?.age : calculateAgeFromDob(patient?.medical?.dob || patient?.dob)));
  const isPediatric = patientAge > 0 && patientAge < 18;

  useEffect(() => {
    if (recordTab === 'pregnancy' && !isFemaleOrNonMale) {
      setRecordTab('overview');
    }
    if (recordTab === 'pediatric' && !isPediatric) {
      setRecordTab('overview');
    }
  }, [recordTab, isFemaleOrNonMale, isPediatric]);

  // Chart Data Processing
  const numericExams = examResults.filter(exam => !isNaN(parseFloat(exam.resultValue)));
  const availableTestNames = Array.from(new Set(numericExams.map(exam => exam.testName)));
  const [selectedChartTest, setSelectedChartTest] = useState<string>('');

  useEffect(() => {
    if (availableTestNames.length > 0 && !selectedChartTest) {
      setSelectedChartTest(availableTestNames[0]);
    }
  }, [numericExams.length, availableTestNames, selectedChartTest]);

  const chartData = numericExams
    .filter(exam => exam.testName === (selectedChartTest || availableTestNames[0]))
    .sort((a, b) => new Date(a.datePerformed).getTime() - new Date(b.datePerformed).getTime())
    .map(exam => ({
      date: exam.datePerformed,
      value: parseFloat(exam.resultValue),
      unit: exam.unit
    }));


  useEffect(() => {
    async function fetchPatient() {
      if (!patientId) return;
      try {
        const userRef = doc(db, 'users', patientId);
        const userSnap = await getDoc(userRef);
        
        const patientRef = doc(db, 'patients', patientId);
        const patientSnap = await getDoc(patientRef);

        // Fetch Prescriptions for this patient
        const pq = query(
          collection(db, 'prescriptions'),
          where('patientId', '==', patientId),
          orderBy('createdAt', 'desc')
        );
        const pSnap = await getDocs(pq);
        setPrescriptions(pSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

        // Fetch Clinical Notes
        const nq = query(
          collection(db, 'clinicalNotes'),
          where('patientId', '==', patientId),
          orderBy('createdAt', 'desc')
        );
        const nSnap = await getDocs(nq);
        setClinicalNotes(nSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

        // Fetch Exam Results
        const eq = query(
          collection(db, 'examResults'),
          where('patientId', '==', patientId),
          orderBy('createdAt', 'desc')
        );
        const eSnap = await getDocs(eq);
        setExamResults(eSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

        // Fetch Consultations
        const cq = query(
          collection(db, 'consultations'),
          where('patientId', '==', patientId),
          orderBy('createdAt', 'desc')
        );
        const cSnap = await getDocs(cq);
        setConsultations(cSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

        if (userSnap.exists()) {
          const uData = userSnap.data();
          const mData = patientSnap.exists() ? patientSnap.data() : {};
          const mergedGender = mData.gender || uData.gender || 'Unspecified';
          const mergedAge = mData.age !== undefined && mData.age !== null ? mData.age : uData.age;
          const mergedDob = mData.dob || uData.dob;
          const mergedPregnancy = mData.pregnancy_status || mData.pregnancyStatus || uData.pregnancy_status || uData.pregnancyStatus || 'Not Pregnant';

          setPatient({
            ...uData,
            gender: mergedGender,
            age: mergedAge,
            dob: mergedDob,
            medical: {
              ...mData,
              gender: mergedGender,
              age: mergedAge,
              dob: mergedDob,
              pregnancy_status: mergedPregnancy,
              pregnancyStatus: mergedPregnancy
            }
          });
        }
      } catch (error) {
        console.error("Error fetching patient record:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchPatient();
  }, [patientId]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.content.trim() || !userProfile || !patientId) return;

    setSavingNote(true);
    try {
      let content = newNote.content;
      if (newNote.category === 'Comprehensive SOAP') {
        content = `[Subjective]: ${newNote.soap.subjective}\n\n[Objective]: ${newNote.soap.objective}\n\n[Assessment]: ${newNote.soap.assessment}\n\n[Plan]: ${newNote.soap.plan}`;
      }

      const noteData = {
        patientId,
        doctorId: userProfile.uid,
        doctorName: userProfile.displayName || 'Doctor',
        category: newNote.category,
        content: content,
        diagnosis: newNote.category === 'Assessment' ? newNote.diagnosis : (newNote.category === 'Comprehensive SOAP' ? newNote.soap.assessment : ''),
        clinicalTime: newNote.time,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'clinicalNotes'), noteData);
      
      // Refresh notes list locally
      const nq = query(
        collection(db, 'clinicalNotes'),
        where('patientId', '==', patientId),
        orderBy('createdAt', 'desc')
      );
      const nSnap = await getDocs(nq);
      setClinicalNotes(nSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      
      setIsNoteModalOpen(false);
      setNewNote({ 
        category: 'Subjective', 
        content: '', 
        diagnosis: '', 
        time: new Date().toISOString().slice(0, 16),
        soap: { subjective: '', objective: '', assessment: '', plan: '' }
      });
    } catch (error) {
      console.error("Error adding clinical note:", error);
    } finally {
      setSavingNote(false);
    }
  };

  const handleAddExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExam.testName.trim() || !userProfile || !patientId) return;

    setSavingExam(true);
    try {
      const examData = {
        ...newExam,
        patientId,
        doctorId: userProfile.uid,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'examResults'), examData);
      
      const eq = query(
        collection(db, 'examResults'),
        where('patientId', '==', patientId),
        orderBy('createdAt', 'desc')
      );
      const eSnap = await getDocs(eq);
      setExamResults(eSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      
      setIsExamModalOpen(false);
      setNewExam({ testName: '', datePerformed: new Date().toISOString().split('T')[0], resultValue: '', unit: '', status: 'Normal' });
    } catch (error) {
      console.error("Error adding exam result:", error);
    } finally {
      setSavingExam(false);
    }
  };

  const handleUpdateName = async () => {
    if (!tempName.trim() || !patientId) return;
    setUpdatingName(true);
    try {
      const userRef = doc(db, 'users', patientId);
      await updateDoc(userRef, { displayName: tempName.trim() });
      setPatient(prev => prev ? { ...prev, displayName: tempName.trim() } : null);
      setIsEditingName(false);
    } catch (error) {
      console.error("Error updating patient name:", error);
    } finally {
      setUpdatingName(false);
    }
  };

  const handleUpdateDOB = async () => {
    if (!tempDOB.trim() || !patientId) return;

    const birthDate = new Date(tempDOB);
    const today = new Date();
    birthDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    if (birthDate > today) {
      alert("Date of birth cannot be in the future.");
      return;
    }

    let calculatedAge = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      calculatedAge--;
    }
    calculatedAge = Math.max(0, calculatedAge);

    setUpdatingDOB(true);
    try {
      const patientRef = doc(db, 'patients', patientId);
      await updateDoc(patientRef, { 
        dob: tempDOB,
        age: calculatedAge,
        updatedAt: new Date().toISOString()
      });
      setPatient((prev: any) => prev ? { 
        ...prev, 
        age: calculatedAge,
        medical: { ...(prev.medical || {}), dob: tempDOB, age: calculatedAge } 
      } : null);
      setIsEditingDOB(false);
    } catch (error) {
      console.error("Error updating patient DOB:", error);
      alert("Failed to update date of birth.");
    } finally {
      setUpdatingDOB(false);
    }
  };

  const handleUpdateWeight = async () => {
    const w = Number(tempWeight);
    if (isNaN(w) || w < 1 || w > 400 || !patientId) {
      alert("Weight must be a valid figure between 1 kg and 400 kg.");
      return;
    }
    setUpdatingWeight(true);
    try {
      const patientRef = doc(db, 'patients', patientId);
      await updateDoc(patientRef, { 
        weightKg: w,
        updatedAt: new Date().toISOString()
      });
      setPatient((prev: any) => prev ? { 
        ...prev, 
        weightKg: w,
        medical: { ...(prev.medical || {}), weightKg: w } 
      } : null);
      setIsEditingWeight(false);
    } catch (error) {
      console.error("Error updating patient weight:", error);
      alert("Failed to update patient weight.");
    } finally {
      setUpdatingWeight(false);
    }
  };

  const handleUpdatePregnancy = async () => {
    if (!tempPregnancy.trim() || !patientId) return;
    setUpdatingPregnancy(true);
    try {
      const patientRef = doc(db, 'patients', patientId);
      await updateDoc(patientRef, { 
        pregnancy_status: tempPregnancy,
        pregnancyStatus: tempPregnancy,
        updatedAt: new Date().toISOString()
      });
      setPatient((prev: any) => prev ? { 
        ...prev, 
        medical: { 
          ...(prev.medical || {}), 
          pregnancy_status: tempPregnancy,
          pregnancyStatus: tempPregnancy 
        } 
      } : null);
      setIsEditingPregnancy(false);
    } catch (error) {
      console.error("Error updating patient pregnancy status:", error);
    } finally {
      setUpdatingPregnancy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-slate-900 rounded-full"></div>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6">
        <h1 className="text-2xl font-black text-slate-800 mb-4 tracking-tighter uppercase italic">Protocol Breach: Record Missing</h1>
        <NavigationHeader />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 md:p-10 relative overflow-hidden">
      {/* Abstract Backgrounds */}
      <div className="absolute top-[-10%] right-[-10%] w-[600px] h-[600px] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] bg-teal-500/5 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="max-w-7xl mx-auto relative z-10">
        <NavigationHeader />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Identity Column (Col 4) */}
          <div className="lg:col-span-4 flex flex-col gap-8">
            
            {/* Main Profile Card */}
            <div className="bg-white/70 backdrop-blur-2xl border border-white/60 shadow-2xl rounded-[2.5rem] p-10 flex flex-col items-center text-center relative overflow-hidden group">
               <div className="absolute top-0 right-0 p-6">
                  <div className="px-3 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-black uppercase tracking-widest rounded-lg border border-indigo-100">
                    Live Record
                  </div>
               </div>

               <div className="relative mb-8 mt-4">
                  <div className="absolute inset-0 bg-indigo-500 rounded-full blur-2xl opacity-10 group-hover:opacity-30 transition-opacity"></div>
                  {patient.photoURL ? (
                    <img src={patient.photoURL} alt="Profile" className="relative w-40 h-40 rounded-[3rem] border-[6px] border-white shadow-2xl object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="relative w-40 h-40 rounded-[3rem] bg-indigo-100 text-indigo-600 flex items-center justify-center text-6xl font-black shadow-xl">
                      {patient.displayName?.charAt(0) || 'P'}
                    </div>
                  )}
                  <div className="absolute -bottom-3 -right-3 p-3 bg-teal-500 text-white rounded-2xl shadow-xl border-4 border-white">
                    <Shield size={24} />
                  </div>
               </div>

               {isEditingName ? (
                 <div className="w-full flex flex-col gap-2 mb-6">
                   <input 
                     type="text" 
                     value={tempName}
                     onChange={(e) => setTempName(e.target.value)}
                     className="w-full px-4 py-3 bg-slate-50 border-2 border-indigo-500 rounded-xl text-lg font-black text-slate-800 outline-none uppercase italic"
                     autoFocus
                   />
                   <div className="flex gap-2">
                     <button 
                       onClick={handleUpdateName}
                       disabled={updatingName}
                       className="flex-1 py-2 bg-indigo-600 text-white text-[10px] font-black rounded-lg uppercase tracking-widest disabled:opacity-50"
                     >
                       {updatingName ? 'Saving...' : 'Save Name'}
                     </button>
                     <button 
                       onClick={() => setIsEditingName(false)}
                       className="flex-1 py-2 bg-slate-100 text-slate-600 text-[10px] font-black rounded-lg uppercase tracking-widest"
                     >
                       Cancel
                     </button>
                   </div>
                 </div>
               ) : (
                 <div className="flex items-center gap-3 mb-2 group/name" onClick={() => {
                   if (userProfile?.role === 'doctor' || userProfile?.role === 'admin') {
                     setTempName(patient.displayName || '');
                     setIsEditingName(true);
                   }
                 }}>
                   <h1 className="text-3xl font-black text-slate-800 tracking-tighter uppercase italic leading-none">{patient.displayName || 'UNNAMED_NODE'}</h1>
                   {(userProfile?.role === 'doctor' || userProfile?.role === 'admin') && (
                     <div className="p-1.5 bg-slate-100 text-slate-400 rounded-lg group-hover/name:bg-indigo-600 group-hover/name:text-white transition-all cursor-pointer">
                       <Plus size={14} className="rotate-45" />
                     </div>
                   )}
                 </div>
               )}
               <p className="text-slate-400 font-bold uppercase tracking-[0.2em] text-[10px] mb-10">{patient.email}</p>

               <div className="w-full grid grid-cols-2 gap-4">
                  <div className="bg-slate-50/80 p-5 rounded-3xl border border-slate-100 text-left cursor-pointer hover:bg-white transition-colors" onClick={() => {
                    if (userProfile?.role === 'doctor' || userProfile?.role === 'admin') {
                      setTempDOB(patient.medical?.dob || '');
                      setIsEditingDOB(true);
                    }
                  }}>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Date of Birth</p>
                    {isEditingDOB ? (
                      <div className="flex flex-col gap-2">
                        <input 
                          type="date"
                          max={new Date().toISOString().split('T')[0]}
                          min="1900-01-01"
                          value={tempDOB}
                          onChange={(e) => setTempDOB(e.target.value)}
                          className="w-full px-2 py-1 bg-white border border-indigo-200 rounded-lg text-sm font-bold outline-none"
                          onClick={(e) => e.stopPropagation()}
                        />
                        <div className="flex gap-1">
                          <button onClick={(e) => { e.stopPropagation(); handleUpdateDOB(); }} className="px-2 py-1 bg-indigo-600 text-white text-[8px] font-black rounded uppercase">Save</button>
                          <button onClick={(e) => { e.stopPropagation(); setIsEditingDOB(false); }} className="px-2 py-1 bg-slate-200 text-slate-600 text-[8px] font-black rounded uppercase">X</button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xl font-black text-slate-800 tracking-tighter">{patient.medical?.dob || 'UNSET'}</p>
                    )}
                  </div>
                  <div className="bg-slate-50/80 p-5 rounded-3xl border border-slate-100 text-left">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Age Payload</p>
                    <p className="text-2xl font-black text-slate-800 tracking-tighter">{patient.medical?.age || '--'}</p>
                  </div>
                  <div className="bg-slate-50/80 p-5 rounded-3xl border border-slate-100 text-left">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Gender</p>
                    <p className="text-2xl font-black text-slate-800 tracking-tighter uppercase">{patient.medical?.gender || 'N/A'}</p>
                  </div>
                  <div 
                    className={`bg-slate-50/80 p-5 rounded-3xl border border-slate-100 text-left cursor-pointer hover:bg-white transition-colors ${patient.medical?.gender?.toLowerCase() === 'male' ? 'col-span-2' : ''}`}
                    onClick={() => {
                      if (userProfile?.role === 'doctor' || userProfile?.role === 'admin') {
                        setTempWeight(patient.medical?.weightKg?.toString() || '');
                        setIsEditingWeight(true);
                      }
                    }}
                  >
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Weight Metrics</p>
                    {isEditingWeight ? (
                      <div className="flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
                        <input 
                          type="number"
                          min="1"
                          max="400"
                          step="0.1"
                          placeholder="Weight in kg"
                          value={tempWeight}
                          onChange={(e) => setTempWeight(e.target.value)}
                          className="w-full px-2 py-1 bg-white border border-teal-200 rounded-lg text-sm font-bold outline-none"
                        />
                        <div className="flex gap-1">
                          <button onClick={handleUpdateWeight} disabled={updatingWeight} className="px-2 py-1 bg-teal-600 text-white text-[8px] font-black rounded uppercase">
                            {updatingWeight ? 'Saving...' : 'Save'}
                          </button>
                          <button onClick={() => setIsEditingWeight(false)} className="px-2 py-1 bg-slate-200 text-slate-600 text-[8px] font-black rounded uppercase">X</button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-2xl font-black text-teal-600 tracking-tighter">{patient.medical?.weightKg || '--'} <span className="text-sm">KG</span></p>
                    )}
                  </div>
                  {patient.medical?.gender?.toLowerCase() !== 'male' && (
                    <div 
                      className="bg-pink-50/80 p-5 rounded-3xl border border-pink-200/80 text-left col-span-2 cursor-pointer hover:bg-pink-100/80 transition-colors relative group/preg"
                      onClick={() => {
                        if (userProfile?.role === 'doctor' || userProfile?.role === 'admin') {
                          setTempPregnancy(patient.medical?.pregnancy_status || patient.medical?.pregnancyStatus || 'Not Pregnant');
                          setIsEditingPregnancy(true);
                        }
                      }}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <p className="text-[10px] font-black text-pink-600 uppercase tracking-widest flex items-center gap-1.5">
                          <Baby size={12} className="text-pink-600" /> Pregnancy / Maternal Status
                        </p>
                        {!isEditingPregnancy && (userProfile?.role === 'doctor' || userProfile?.role === 'admin') && (
                          <span className="text-[9px] font-bold text-pink-500 group-hover/preg:text-pink-800">Edit</span>
                        )}
                      </div>
                      {isEditingPregnancy ? (
                        <div className="flex flex-col gap-2 mt-2" onClick={(e) => e.stopPropagation()}>
                          <select
                            value={tempPregnancy}
                            onChange={(e) => setTempPregnancy(e.target.value)}
                            className="w-full px-3 py-1.5 bg-white border border-pink-300 rounded-xl text-xs font-bold outline-none"
                          >
                            <option value="Not Pregnant">Not Pregnant</option>
                            <option value="1st Trimester">1st Trimester</option>
                            <option value="2nd Trimester">2nd Trimester</option>
                            <option value="3rd Trimester">3rd Trimester</option>
                            <option value="Lactating">Lactating</option>
                            <option value="Not Applicable">Not Applicable</option>
                          </select>
                          <div className="flex gap-2">
                            <button disabled={updatingPregnancy} onClick={handleUpdatePregnancy} className="px-3 py-1 bg-pink-600 text-white text-[9px] font-black rounded-lg uppercase tracking-wider">
                              {updatingPregnancy ? 'Saving...' : 'Save'}
                            </button>
                            <button onClick={() => setIsEditingPregnancy(false)} className="px-3 py-1 bg-slate-200 text-slate-700 text-[9px] font-black rounded-lg uppercase tracking-wider">
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xl font-black text-pink-950 tracking-tight uppercase">
                          {patient.medical?.pregnancy_status || patient.medical?.pregnancyStatus || 'Not Pregnant'}
                        </p>
                      )}
                    </div>
                  )}
               </div>
            </div>

            {/* Safety Protocol Summary */}
            {(patient.medical?.knownAllergies?.length > 0 || (patient.medical?.medicalConditions?.length || 0) > 2) && (
              <div className="bg-rose-600 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-rose-900/40 relative overflow-hidden group">
                 <div className="absolute top-[-20%] right-[-10%] opacity-10 group-hover:scale-125 transition-transform duration-1000">
                    <Shield size={200} />
                 </div>
                 <h3 className="text-xl font-black tracking-tighter italic uppercase mb-6 flex items-center gap-3">
                    <AlertTriangle size={24} className="text-white animate-pulse" />
                    Clinical Safety Alert
                 </h3>
                 <p className="text-xs font-bold text-rose-100 uppercase tracking-widest mb-6 leading-relaxed">
                   High-risk profile detected. Verify all prescriptions against allergy history and existing pathological conditions.
                 </p>
                 <div className="flex flex-col gap-2">
                    {patient.medical?.knownAllergies?.slice(0, 3).map((a: string, i: number) => (
                      <div key={i} className="flex items-center gap-3 bg-white/10 p-3 rounded-xl border border-white/10">
                        <div className="w-1.5 h-1.5 rounded-full bg-rose-300"></div>
                        <span className="font-bold text-[10px] uppercase tracking-widest">{a}</span>
                      </div>
                    ))}
                 </div>
              </div>
            )}

            {/* Quick Actions */}
            <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-slate-900/40 relative overflow-hidden group">
               <div className="absolute top-[-20%] right-[-10%] opacity-10 group-hover:scale-125 transition-transform duration-1000">
                  <Activity size={200} />
               </div>
               <h3 className="text-xl font-black tracking-tighter italic uppercase mb-6 flex items-center gap-3">
                  <Activity size={24} className="text-teal-400" />
                  Terminal Actions
               </h3>
               <div className="space-y-4">
                  <button className="w-full bg-white/10 hover:bg-white/20 border border-white/10 p-4 rounded-2xl flex items-center justify-between transition-all group/btn">
                    <span className="font-bold text-xs uppercase tracking-widest group-hover/btn:text-teal-400 transition-colors">Start Consultation</span>
                    <ChevronRight size={18} />
                  </button>
                  <button className="w-full bg-white/10 hover:bg-white/20 border border-white/10 p-4 rounded-2xl flex items-center justify-between transition-all group/btn">
                    <span className="font-bold text-xs uppercase tracking-widest group-hover/btn:text-indigo-400 transition-colors">Write E-Prescription</span>
                    <ChevronRight size={18} />
                  </button>
                  <button 
                    onClick={() => {
                      setIsDictationModalOpen(true);
                      startDictation('transcript');
                    }}
                    className="w-full bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/30 p-4 rounded-2xl flex items-center justify-between transition-all group/btn text-teal-300"
                  >
                    <div className="flex items-center gap-2">
                      <Mic size={18} className="animate-pulse text-teal-400" />
                      <span className="font-bold text-xs uppercase tracking-widest group-hover/btn:text-teal-200 transition-colors">Dictate Notes</span>
                    </div>
                    <ChevronRight size={18} />
                  </button>
               </div>
            </div>

          </div>

          {/* Clinical Data (Col 8) */}
          <div className="lg:col-span-8 flex flex-col gap-8">
            
            {/* Record Navigation Tabs */}
            <div className="flex flex-wrap items-center bg-white/80 backdrop-blur-md p-2 rounded-[2rem] border border-white/60 shadow-lg gap-2">
              <button
                onClick={() => setRecordTab('overview')}
                className={`px-5 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
                  recordTab === 'overview' ? 'bg-slate-900 text-white shadow-xl shadow-slate-900/20' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
              >
                <ClipboardList size={14} className="inline mr-2" /> Full EHR Record
              </button>

              {isFemaleOrNonMale && (
                <button
                  onClick={() => setRecordTab('pregnancy')}
                  className={`px-5 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
                    recordTab === 'pregnancy' ? 'bg-pink-600 text-white shadow-xl shadow-pink-600/20' : 'text-slate-500 hover:text-pink-600 hover:bg-pink-50/80'
                  }`}
                >
                  <Baby size={14} className="inline mr-2" /> Pregnancy & Maternal
                </button>
              )}

              {isPediatric && (
                <button
                  onClick={() => setRecordTab('pediatric')}
                  className={`px-5 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
                    recordTab === 'pediatric' ? 'bg-amber-500 text-white shadow-xl shadow-amber-500/20' : 'text-slate-500 hover:text-amber-600 hover:bg-amber-50/80'
                  }`}
                >
                  <Baby size={14} className="inline mr-2" /> Pediatric Protocol
                </button>
              )}

              <button
                onClick={() => setRecordTab('consultations')}
                className={`px-5 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
                  recordTab === 'consultations' ? 'bg-slate-900 text-white shadow-xl shadow-slate-900/20' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
              >
                <Video size={14} className="inline mr-2" /> Consultations ({consultations.length})
              </button>

              <button
                onClick={() => setRecordTab('prescriptions')}
                className={`px-5 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
                  recordTab === 'prescriptions' ? 'bg-slate-900 text-white shadow-xl shadow-slate-900/20' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
              >
                <FileText size={14} className="inline mr-2" /> Prescriptions ({prescriptions.length})
              </button>

              <button
                onClick={() => setRecordTab('notes')}
                className={`px-5 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
                  recordTab === 'notes' ? 'bg-slate-900 text-white shadow-xl shadow-slate-900/20' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
              >
                <FileText size={14} className="inline mr-2" /> Clinical Notes ({clinicalNotes.length})
              </button>
            </div>

            {/* TAB CONTENT: PREGNANCY */}
            {recordTab === 'pregnancy' && isFemaleOrNonMale && (
              <div className="bg-white/70 backdrop-blur-2xl border border-pink-200/60 shadow-xl rounded-[2.5rem] p-10 flex flex-col space-y-6">
                <div className="flex items-center justify-between pb-6 border-b border-pink-100">
                  <div className="flex items-center gap-4">
                    <div className="p-4 bg-pink-100 text-pink-600 rounded-2xl">
                      <Baby size={28} />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic">Maternal & Teratogenicity Protocol</h2>
                      <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">Gestational Age & Fetal Exposure Safety Node</p>
                    </div>
                  </div>
                  <div className="px-4 py-2 bg-pink-50 text-pink-700 rounded-xl text-xs font-black uppercase tracking-widest border border-pink-200">
                    Status: {patient.medical?.pregnancy_status || patient.medical?.pregnancyStatus || 'Not Pregnant'}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-pink-50/50 p-6 rounded-3xl border border-pink-100">
                    <h3 className="text-xs font-black text-pink-900 uppercase tracking-widest mb-3 flex items-center gap-2">
                      <ShieldCheck size={16} className="text-pink-600" /> Active Gestational Status
                    </h3>
                    <p className="text-2xl font-black text-slate-800 tracking-tight mb-4">
                      {patient.medical?.pregnancy_status || patient.medical?.pregnancyStatus || 'Not Pregnant'}
                    </p>
                    {(userProfile?.role === 'doctor' || userProfile?.role === 'admin') && (
                      <div className="space-y-3 pt-3 border-t border-pink-200/60">
                        <label className="text-[10px] font-black text-pink-700 uppercase tracking-widest block">Update Maternal Status</label>
                        <div className="flex gap-2">
                          <select
                            value={tempPregnancy || (patient.medical?.pregnancy_status || 'Not Pregnant')}
                            onChange={(e) => setTempPregnancy(e.target.value)}
                            className="flex-1 px-3 py-2 bg-white border border-pink-300 rounded-xl text-xs font-bold outline-none"
                          >
                            <option value="Not Pregnant">Not Pregnant</option>
                            <option value="1st Trimester">1st Trimester (0-12 Weeks)</option>
                            <option value="2nd Trimester">2nd Trimester (13-27 Weeks)</option>
                            <option value="3rd Trimester">3rd Trimester (28-40+ Weeks)</option>
                            <option value="Lactating">Lactating / Breastfeeding</option>
                            <option value="Not Applicable">Not Applicable</option>
                          </select>
                          <button
                            disabled={updatingPregnancy}
                            onClick={handleUpdatePregnancy}
                            className="px-4 py-2 bg-pink-600 text-white text-xs font-black rounded-xl uppercase tracking-widest hover:bg-pink-700 transition-colors disabled:opacity-50"
                          >
                            {updatingPregnancy ? 'Saving...' : 'Save'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-3 flex items-center gap-2">
                      <AlertTriangle size={16} className="text-amber-500" /> Clinical Teratogenicity Directives
                    </h3>
                    <ul className="space-y-2 text-xs font-bold text-slate-600">
                      <li className="flex items-start gap-2">
                        <span className="text-pink-500 font-black">•</span> Avoid Category D & X medications during organogenesis (1st Trimester).
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-pink-500 font-black">•</span> Avoid NSAIDs in 3rd Trimester due to premature closure of ductus arteriosus.
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-pink-500 font-black">•</span> Monitor renal clearance adjustments for lactating patients.
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: PEDIATRIC */}
            {recordTab === 'pediatric' && isPediatric && (
              <div className="bg-white/70 backdrop-blur-2xl border border-amber-200/60 shadow-xl rounded-[2.5rem] p-10 flex flex-col space-y-6">
                <div className="flex items-center justify-between pb-6 border-b border-amber-100">
                  <div className="flex items-center gap-4">
                    <div className="p-4 bg-amber-100 text-amber-600 rounded-2xl">
                      <Baby size={28} />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic">Pediatric Dosing & Clearance Protocol</h2>
                      <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">Weight-Based Milligram Calculation & Toxicity Ceilings</p>
                    </div>
                  </div>
                  <div className="px-4 py-2 bg-amber-50 text-amber-800 rounded-xl text-xs font-black uppercase tracking-widest border border-amber-200">
                    Pediatric Cohort: {patientAge < 2 ? 'Infant' : (patientAge < 12 ? 'Child' : 'Adolescent')}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-amber-50/50 p-6 rounded-3xl border border-amber-100">
                    <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest mb-1">Patient Age</p>
                    <p className="text-3xl font-black text-slate-800 tracking-tight">{patientAge} <span className="text-sm text-slate-500">Years</span></p>
                    <p className="text-[10px] font-bold text-amber-600 uppercase mt-2">
                      {patientAge < 2 ? 'Infant (<2 Yrs)' : (patientAge < 12 ? 'Child (2-11 Yrs)' : 'Adolescent (12-17 Yrs)')}
                    </p>
                  </div>

                  <div className="bg-teal-50/50 p-6 rounded-3xl border border-teal-100">
                    <p className="text-[10px] font-black text-teal-700 uppercase tracking-widest mb-1">Body Weight</p>
                    <p className="text-3xl font-black text-teal-700 tracking-tight">{patient.medical?.weightKg || '--'} <span className="text-sm text-teal-500">KG</span></p>
                    <p className="text-[10px] font-bold text-teal-600 uppercase mt-2">Dosing Baseline</p>
                  </div>

                  <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Standard Safety Ceiling</p>
                    <p className="text-3xl font-black text-slate-800 tracking-tight">
                      {patient.medical?.weightKg ? (patient.medical.weightKg * 15).toFixed(0) : '--'} <span className="text-sm text-slate-500">mg/dose</span>
                    </p>
                    <p className="text-[10px] font-bold text-slate-500 uppercase mt-2">Paracetamol 15mg/kg Max</p>
                  </div>
                </div>

                <div className="bg-amber-500/10 p-6 rounded-3xl border border-amber-500/20">
                  <h3 className="text-xs font-black text-amber-900 uppercase tracking-widest mb-2 flex items-center gap-2">
                    <AlertTriangle size={16} className="text-amber-600" /> Pediatric Dosage Limit Directives
                  </h3>
                  <ul className="space-y-1.5 text-xs font-bold text-amber-900/80">
                    <li>• <strong>Paracetamol/Acetaminophen:</strong> 10-15 mg/kg per dose every 4-6 hours (Max 60 mg/kg/day).</li>
                    <li>• <strong>Ibuprofen:</strong> 5-10 mg/kg per dose every 6-8 hours (Max 40 mg/kg/day).</li>
                    <li>• <strong>Amoxicillin:</strong> 20-40 mg/kg/day divided q8h or 45-90 mg/kg/day for otitis media.</li>
                    <li>• <strong>Absolute Ceiling:</strong> Single dose should not exceed standard adult single dose limits regardless of weight.</li>
                  </ul>
                </div>
              </div>
            )}
            
            {/* TAB CONTENT: OVERVIEW SECTIONS */}
            {(recordTab === 'overview') && (
              <>
                {/* Real-Time Vitals Tracking Visualizer (Recharts) */}
                <div className="bg-white/80 backdrop-blur-2xl border border-white/80 shadow-2xl rounded-[2.5rem] p-8 md:p-10 flex flex-col space-y-8 group hover:shadow-indigo-500/5 transition-all relative overflow-hidden">
                  
                  {/* Header & Controls */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-100">
                    <div className="flex items-start gap-4">
                      <div className="p-3.5 bg-rose-50 text-rose-600 rounded-2xl border border-rose-100 shadow-inner relative">
                        <Activity size={26} className="animate-pulse" />
                        {isLiveMonitorActive && (
                          <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 border-2 border-white"></span>
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-3 flex-wrap">
                          <h2 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic">
                            Real-Time Vitals Tracking Visualizer
                          </h2>
                          {isLiveMonitorActive ? (
                            <span className="px-3 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase tracking-widest rounded-lg border border-emerald-200 flex items-center gap-1.5 animate-pulse">
                              <Zap size={12} className="fill-emerald-500" /> Live Telemetry Stream
                            </span>
                          ) : (
                            <span className="px-3 py-1 bg-slate-100 text-slate-600 text-[10px] font-black uppercase tracking-widest rounded-lg border border-slate-200">
                              Historical Mode
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">
                          Continuous Blood Pressure (Systolic/Diastolic) & Heart Rate Trend Telemetry
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                      <button
                        onClick={() => setIsLiveMonitorActive(!isLiveMonitorActive)}
                        className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 border transition-all active:scale-95 ${
                          isLiveMonitorActive
                            ? 'bg-rose-600 text-white border-rose-700 shadow-lg shadow-rose-200'
                            : 'bg-slate-900 text-white border-slate-800 hover:bg-black shadow-lg shadow-slate-200'
                        }`}
                      >
                        {isLiveMonitorActive ? (
                          <>
                            <Pause size={14} /> Stop Telemetry
                          </>
                        ) : (
                          <>
                            <Play size={14} className="fill-white" /> Start Live Stream
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => setIsVitalsModalOpen(true)}
                        className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-black uppercase tracking-widest border border-teal-500 shadow-lg shadow-teal-200 transition-all flex items-center gap-2 active:scale-95"
                      >
                        <Plus size={14} /> Log Vitals
                      </button>

                      {vitalsList.length === 0 && (
                        <button
                          onClick={handleSeedVitals}
                          className="px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-200 transition-all flex items-center gap-2"
                        >
                          <RefreshCw size={14} /> Seed Baseline Data
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Vitals Summary Stat Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {/* BP Stat Card */}
                    <div className="bg-slate-50/80 p-5 rounded-3xl border border-slate-100 flex flex-col justify-between relative group/vcard hover:bg-white hover:border-rose-200 transition-all">
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Blood Pressure</span>
                          {latestVital && (
                            <span className={`px-2 py-0.5 text-[9px] font-black rounded uppercase tracking-wider border ${getBPStatus(Number(latestVital.systolic), Number(latestVital.diastolic)).color}`}>
                              {getBPStatus(Number(latestVital.systolic), Number(latestVital.diastolic)).label}
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-black text-slate-800 tracking-tighter">
                            {latestVital ? `${latestVital.systolic}/${latestVital.diastolic}` : '120/80'}
                          </span>
                          <span className="text-xs font-black text-slate-400">mmHg</span>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-500">
                        <span>Pulse Press: {latestVital ? Number(latestVital.systolic) - Number(latestVital.diastolic) : 40} mmHg</span>
                        {previousVital && (
                          <span className="flex items-center gap-0.5 text-rose-500 font-black">
                            {Number(latestVital.systolic) >= Number(previousVital.systolic) ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                            {Math.abs(Number(latestVital.systolic) - Number(previousVital.systolic))}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Heart Rate Stat Card */}
                    <div className="bg-slate-50/80 p-5 rounded-3xl border border-slate-100 flex flex-col justify-between relative group/vcard hover:bg-white hover:border-emerald-200 transition-all">
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Heart Rate</span>
                          {latestVital && (
                            <span className={`px-2 py-0.5 text-[9px] font-black rounded uppercase tracking-wider border ${getHRStatus(Number(latestVital.heartRate)).color}`}>
                              {getHRStatus(Number(latestVital.heartRate)).label}
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-3xl font-black text-emerald-600 tracking-tighter">
                            {latestVital ? latestVital.heartRate : 72}
                          </span>
                          <span className="text-xs font-black text-slate-400">BPM</span>
                          <Heart size={16} className="text-rose-500 fill-rose-500 animate-pulse ml-auto" />
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-500">
                        <span>Resting Rhythm</span>
                        {previousVital && (
                          <span className="flex items-center gap-0.5 text-emerald-600 font-black">
                            {Number(latestVital.heartRate) >= Number(previousVital.heartRate) ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                            {Math.abs(Number(latestVital.heartRate) - Number(previousVital.heartRate))} BPM
                          </span>
                        )}
                      </div>
                    </div>

                    {/* MAP Card */}
                    <div className="bg-slate-50/80 p-5 rounded-3xl border border-slate-100 flex flex-col justify-between relative group/vcard hover:bg-white hover:border-indigo-200 transition-all">
                      <div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Mean Arterial Press.</span>
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-black text-indigo-600 tracking-tighter">
                            {latestVital ? Math.round((Number(latestVital.systolic) + 2 * Number(latestVital.diastolic)) / 3) : 93}
                          </span>
                          <span className="text-xs font-black text-slate-400">mmHg</span>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 text-[10px] font-bold text-slate-500">
                        Target Range: 70 - 100 mmHg
                      </div>
                    </div>

                    {/* Oxygen & Temp Card */}
                    <div className="bg-slate-50/80 p-5 rounded-3xl border border-slate-100 flex flex-col justify-between relative group/vcard hover:bg-white hover:border-teal-200 transition-all">
                      <div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">SpO2 & Temperature</span>
                        <div className="flex items-baseline gap-3">
                          <div className="flex items-baseline gap-1">
                            <span className="text-2xl font-black text-teal-600 tracking-tighter">
                              {latestVital?.spo2 || 98}%
                            </span>
                            <Wind size={12} className="text-teal-500" />
                          </div>
                          <div className="flex items-baseline gap-1 border-l border-slate-200 pl-3">
                            <span className="text-xl font-black text-slate-800 tracking-tighter">
                              {latestVital?.temperature || 36.8}°C
                            </span>
                            <Thermometer size={12} className="text-amber-500" />
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 text-[10px] font-bold text-slate-500">
                        Normal Pulse Oximetry
                      </div>
                    </div>
                  </div>

                  {/* Chart Filters & Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50/80 p-3 rounded-2xl border border-slate-100">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2">Timeframe:</span>
                      {[
                        { id: '24h', label: '24 Hours' },
                        { id: '7d', label: '7 Days' },
                        { id: '30d', label: '30 Days' },
                        { id: 'all', label: 'All History' }
                      ].map(t => (
                        <button
                          key={t.id}
                          onClick={() => setVitalsTimeframe(t.id as any)}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                            vitalsTimeframe === t.id
                              ? 'bg-slate-900 text-white shadow-md'
                              : 'text-slate-500 hover:bg-slate-200/60 hover:text-slate-900'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2">Display Mode:</span>
                      {[
                        { id: 'all', label: 'All Vitals' },
                        { id: 'bp', label: 'Blood Pressure Only' },
                        { id: 'hr', label: 'Heart Rate Only' }
                      ].map(m => (
                        <button
                          key={m.id}
                          onClick={() => setVitalsMetricFilter(m.id as any)}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                            vitalsMetricFilter === m.id
                              ? 'bg-indigo-600 text-white shadow-md'
                              : 'text-slate-500 hover:bg-slate-200/60 hover:text-slate-900'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Recharts LineChart */}
                  <div className="w-full h-[360px] pt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={filteredVitalsData} margin={{ top: 10, right: 30, left: 10, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="timeLabel"
                          stroke="#94a3b8"
                          fontSize={10}
                          fontWeight="bold"
                          tickLine={false}
                          dy={10}
                        />
                        <YAxis
                          yAxisId="bp"
                          domain={[40, 200]}
                          stroke="#ef4444"
                          fontSize={10}
                          fontWeight="bold"
                          tickLine={false}
                          unit=" mmHg"
                          hide={vitalsMetricFilter === 'hr'}
                        />
                        <YAxis
                          yAxisId="hr"
                          orientation="right"
                          domain={[40, 160]}
                          stroke="#10b981"
                          fontSize={10}
                          fontWeight="bold"
                          tickLine={false}
                          unit=" BPM"
                          hide={vitalsMetricFilter === 'bp'}
                        />
                        <RechartsTooltip content={<CustomVitalsTooltip />} />
                        <Legend
                          verticalAlign="top"
                          align="right"
                          wrapperStyle={{ paddingBottom: '20px', fontSize: '11px', fontWeight: '900', textTransform: 'uppercase' }}
                        />

                        {/* Reference lines for BP guidelines */}
                        {(vitalsMetricFilter === 'all' || vitalsMetricFilter === 'bp') && (
                          <>
                            <ReferenceLine
                              yAxisId="bp"
                              y={140}
                              stroke="#f43f5e"
                              strokeDasharray="4 4"
                              label={{ value: 'Stage 2 HTN (140)', fill: '#f43f5e', fontSize: 9, fontWeight: 'bold', position: 'insideTopRight' }}
                            />
                            <ReferenceLine
                              yAxisId="bp"
                              y={120}
                              stroke="#10b981"
                              strokeDasharray="4 4"
                              label={{ value: 'Normal Sys (120)', fill: '#10b981', fontSize: 9, fontWeight: 'bold', position: 'insideBottomRight' }}
                            />
                          </>
                        )}

                        {/* Systolic BP Line */}
                        {(vitalsMetricFilter === 'all' || vitalsMetricFilter === 'bp') && (
                          <Line
                            yAxisId="bp"
                            type="monotone"
                            dataKey="systolic"
                            name="Systolic BP (mmHg)"
                            stroke="#ef4444"
                            strokeWidth={3}
                            dot={{ r: 4, fill: '#ef4444', strokeWidth: 2, stroke: '#ffffff' }}
                            activeDot={{ r: 8, stroke: '#ef4444', strokeWidth: 2, fill: '#ffffff' }}
                            isAnimationActive={true}
                          />
                        )}

                        {/* Diastolic BP Line */}
                        {(vitalsMetricFilter === 'all' || vitalsMetricFilter === 'bp') && (
                          <Line
                            yAxisId="bp"
                            type="monotone"
                            dataKey="diastolic"
                            name="Diastolic BP (mmHg)"
                            stroke="#3b82f6"
                            strokeWidth={3}
                            dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#ffffff' }}
                            activeDot={{ r: 8, stroke: '#3b82f6', strokeWidth: 2, fill: '#ffffff' }}
                            isAnimationActive={true}
                          />
                        )}

                        {/* Heart Rate Line */}
                        {(vitalsMetricFilter === 'all' || vitalsMetricFilter === 'hr') && (
                          <Line
                            yAxisId="hr"
                            type="monotone"
                            dataKey="heartRate"
                            name="Heart Rate (BPM)"
                            stroke="#10b981"
                            strokeWidth={3}
                            strokeDasharray={vitalsMetricFilter === 'all' ? '4 4' : undefined}
                            dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#ffffff' }}
                            activeDot={{ r: 8, stroke: '#10b981', strokeWidth: 2, fill: '#ffffff' }}
                            isAnimationActive={true}
                          />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Bento Grid Tier 1 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                   {/* Allergies - HIGH VISIBILITY */}
                   <div className="bg-white/70 backdrop-blur-2xl border border-white/60 shadow-xl rounded-[2.5rem] p-8 flex flex-col group hover:shadow-2xl transition-all">
                      <div className="flex items-center gap-4 mb-8">
                        <div className="p-3 bg-rose-100 text-rose-600 rounded-2xl group-hover:rotate-6 transition-transform">
                          <AlertTriangle size={24} />
                        </div>
                        <div>
                          <h2 className="text-xl font-black text-slate-800 tracking-tighter uppercase italic">Immunology</h2>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mt-1">Known Allergies Protocol</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {patient.medical?.knownAllergies?.length > 0 ? (
                          patient.medical.knownAllergies.map((a: string, i: number) => (
                            <div key={i} className="px-4 py-2 bg-rose-50 text-rose-700 text-xs font-black rounded-xl border border-rose-100 uppercase tracking-tight">
                              {a}
                            </div>
                          ))
                        ) : (
                          <div className="p-8 w-full border-2 border-dashed border-slate-100 rounded-[2rem] flex flex-col items-center justify-center text-slate-300">
                             <div className="w-12 h-12 bg-slate-50 flex items-center justify-center rounded-xl mb-3">
                               <CheckCircle2 size={24} className="opacity-20" />
                             </div>
                             <p className="text-[10px] font-black uppercase tracking-widest">No Alerts Flagged</p>
                          </div>
                        )}
                      </div>
                   </div>

                   {/* Medications */}
                   <div className="bg-white/70 backdrop-blur-2xl border border-white/60 shadow-xl rounded-[2.5rem] p-8 flex flex-col group hover:shadow-2xl transition-all">
                      <div className="flex items-center gap-4 mb-8">
                        <div className="p-3 bg-teal-100 text-teal-600 rounded-2xl group-hover:rotate-6 transition-transform">
                          <Pill size={24} />
                        </div>
                        <div>
                          <h2 className="text-xl font-black text-slate-800 tracking-tighter uppercase italic">Therapeutics</h2>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mt-1">Active Drug Stream</p>
                        </div>
                      </div>
                      <div className="space-y-3">
                        {patient.medical?.currentMedications?.length > 0 ? (
                          patient.medical.currentMedications.map((m: string, i: number) => (
                            <div key={i} className="p-4 bg-slate-50/80 border border-slate-100 rounded-2xl flex items-center gap-4 hover:bg-white transition-all">
                              <div className="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></div>
                              <p className="text-xs font-black text-slate-700 uppercase tracking-tight">{m}</p>
                            </div>
                          ))
                        ) : (
                          <div className="p-8 w-full border-2 border-dashed border-slate-100 rounded-[2rem] flex flex-col items-center justify-center text-slate-300">
                             <p className="text-[10px] font-black uppercase tracking-widest italic">Zero Active Prescriptions</p>
                          </div>
                        )}
                      </div>
                   </div>
                </div>

                {/* Medical History - FULL WIDTH BENTO CARD */}
                <div className="bg-white/70 backdrop-blur-2xl border border-white/60 shadow-xl rounded-[2.5rem] p-10 flex flex-col group hover:shadow-2xl transition-all">
                   <div className="flex items-center justify-between mb-10">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-indigo-100 text-indigo-600 rounded-2xl group-hover:rotate-6 transition-transform">
                          <ClipboardList size={24} />
                        </div>
                        <div>
                          <h2 className="text-xl font-black text-slate-800 tracking-tighter uppercase italic">Pathology & Conditions</h2>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mt-1">Clinical Diagnostic History</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => setShowEHR(true)}
                          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest border border-indigo-500 shadow-lg shadow-indigo-200 transition-all active:scale-95"
                        >
                          <Database size={14} /> View Full EHR
                        </button>
                        <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest border border-slate-200">
                          {patient.medical?.medicalConditions?.length || 0} Registered Entries
                        </div>
                      </div>
                   </div>

                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     {patient.medical?.medicalConditions?.length > 0 ? (
                       patient.medical.medicalConditions.map((c: string, i: number) => (
                         <div key={i} className="group/card relative p-6 bg-slate-50/50 border border-slate-100 rounded-3xl hover:bg-white hover:border-indigo-200 transition-all">
                            <div className="flex items-center gap-4">
                               <div className="w-10 h-10 bg-white border border-slate-100 rounded-xl flex items-center justify-center text-indigo-600 group-hover/card:scale-110 transition-transform">
                                 <Heart size={20} />
                               </div>
                               <p className="font-black text-slate-800 uppercase tracking-tight">{c}</p>
                            </div>
                         </div>
                       ))
                     ) : (
                        <div className="col-span-2 p-12 text-center border-2 border-dashed border-slate-100 rounded-[2.5rem]">
                           <p className="text-sm font-bold text-slate-400 uppercase tracking-[0.2em] italic">No Diagnostic Records Transmitted</p>
                        </div>
                     )}
                   </div>
                </div>
              </>
            )}

            {/* Past CONSULTATIONS - NEW SECTION */}
            {(recordTab === 'overview' || recordTab === 'consultations') && (
              <div className="bg-white/70 backdrop-blur-2xl border border-white/60 shadow-xl rounded-[2.5rem] p-10 group hover:shadow-2xl transition-all">
                 <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-indigo-100 text-indigo-600 rounded-2xl group-hover:rotate-6 transition-transform">
                        <Video size={24} />
                      </div>
                      <div>
                        <h2 className="text-xl font-black text-slate-800 tracking-tighter uppercase italic">Consultation History</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mt-1">Telemedicine Session Archive</p>
                      </div>
                    </div>
                    <div className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-[10px] font-black uppercase tracking-widest border border-indigo-100">
                      {consultations.length} Sessions
                    </div>
                 </div>

                 <div className="space-y-4">
                    {consultations.length > 0 ? (
                      consultations.map((session) => (
                        <div key={session.id} className="p-6 bg-slate-50/80 border border-slate-100 rounded-3xl hover:bg-white hover:border-indigo-200 transition-all group/session">
                          <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-3">
                               <div className="w-8 h-8 rounded-lg bg-white border border-slate-100 flex items-center justify-center text-indigo-600">
                                 <Clock size={16} />
                               </div>
                               <div>
                                 <p className="text-xs font-black text-slate-800 uppercase tracking-tight">Session #{session.id.slice(0, 8)}</p>
                                 <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                                   {session.scheduledAt ? new Date(session.scheduledAt).toLocaleString() : (session.createdAt?.toDate ? new Date(session.createdAt.toDate()).toLocaleString() : 'N/A')}
                                 </p>
                               </div>
                            </div>
                            <span className={`px-3 py-1 text-[9px] font-black rounded-lg uppercase tracking-widest ${
                              session.status === 'completed' ? 'bg-green-100 text-green-700' : 
                              session.status === 'scheduled' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-700'
                            }`}>
                              {session.status}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-4 mt-2 pt-4 border-t border-slate-100">
                             <div>
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Doctor Involved</p>
                                <p className="text-xs font-bold text-slate-700 uppercase">{session.doctorName || 'Medical Professional'}</p>
                             </div>
                             <div>
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Duration Payload</p>
                                <p className="text-xs font-bold text-slate-700">{session.duration || '20-30'} mins</p>
                             </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-12 text-center border-2 border-dashed border-slate-100 rounded-[2.5rem]">
                         <p className="text-sm font-bold text-slate-400 uppercase tracking-[0.2em] italic">No Consultation History Logged</p>
                      </div>
                    )}
                 </div>
              </div>
            )}

            {/* Digital Prescription History */}
            {(recordTab === 'overview' || recordTab === 'prescriptions') && (
              <div className="bg-white/70 backdrop-blur-2xl border border-white/60 shadow-xl rounded-[2.5rem] p-10 group hover:shadow-2xl transition-all">
                 <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-violet-100 text-violet-600 rounded-2xl group-hover:rotate-6 transition-transform">
                        <FileText size={24} />
                      </div>
                      <div>
                        <h2 className="text-xl font-black text-slate-800 tracking-tighter uppercase italic">Prescription Archive</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mt-1">E-Script Audit Trail</p>
                      </div>
                    </div>
                    <div className="px-4 py-2 bg-violet-50 text-violet-600 rounded-xl text-[10px] font-black uppercase tracking-widest border border-violet-100">
                      {prescriptions.length} Records
                    </div>
                 </div>

                 <div className="space-y-4">
                    {prescriptions.length > 0 ? (
                      prescriptions.map((px) => (
                        <div key={px.id} className="p-6 bg-slate-50/80 border border-slate-100 rounded-3xl hover:bg-white hover:border-violet-200 transition-all group/px">
                          <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-3">
                               <div className="w-8 h-8 rounded-lg bg-white border border-slate-100 flex items-center justify-center text-violet-600">
                                 <Pill size={16} />
                               </div>
                               <div>
                                 <p className="text-xs font-black text-slate-800 uppercase tracking-tight">Script #{px.id.slice(0, 8)}</p>
                                 <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">DR. {px.doctorName}</p>
                               </div>
                            </div>
                            <span className={`px-3 py-1 text-[9px] font-black rounded-lg uppercase tracking-widest ${
                              px.status === 'filled' || px.status === 'fulfilled' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                              {px.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                             {px.medications?.map((m: any, i: number) => (
                               <div key={i} className="px-3 py-1 bg-white border border-slate-100 rounded-lg text-[10px] font-bold text-slate-600">
                                 {m.name} {m.dosage}
                               </div>
                             ))}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-12 text-center border-2 border-dashed border-slate-100 rounded-[2.5rem]">
                         <p className="text-sm font-bold text-slate-400 uppercase tracking-[0.2em] italic">No Digital Prescriptions Transmitted</p>
                      </div>
                    )}
                 </div>
              </div>
            )}

            {/* Diagnostic Exam Results (Mocked for user request) */}
            {(recordTab === 'overview') && (
              <div className="bg-white/70 backdrop-blur-2xl border border-white/60 shadow-xl rounded-[2.5rem] p-10 group hover:shadow-2xl transition-all">
                 <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-teal-100 text-teal-600 rounded-2xl group-hover:rotate-6 transition-transform">
                        <Database size={24} />
                      </div>
                      <div>
                        <h2 className="text-xl font-black text-slate-800 tracking-tighter uppercase italic">Exam Diagnostic Node</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mt-1">Laboratory & Imaging Payloads</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => setIsExamModalOpen(true)}
                      className="flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest border border-teal-500 shadow-lg shadow-teal-200 transition-all active:scale-95"
                    >
                      <Plus size={14} /> Log Result
                    </button>
                 </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {examResults.length > 0 ? (
                      examResults.map((exam) => (
                        <div key={exam.id} className="p-6 bg-slate-50/50 border border-slate-100 rounded-3xl hover:bg-white hover:border-teal-200 transition-all group/exam relative overflow-hidden">
                          <div className="absolute top-0 right-0 p-4">
                             <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest ${
                               exam.status === 'Normal' ? 'bg-green-100 text-green-600 border border-green-200' :
                               exam.status === 'Critical' ? 'bg-rose-100 text-rose-600 border border-rose-200 animate-pulse' :
                               'bg-amber-100 text-amber-600 border border-amber-200'
                             }`}>
                               {exam.status}
                             </span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">{exam.datePerformed}</p>
                          <h4 className="font-black text-slate-800 uppercase tracking-tight mb-4">{exam.testName}</h4>
                          <div className="flex items-baseline gap-1">
                             <span className="text-2xl font-black text-slate-900 tracking-tighter">{exam.resultValue}</span>
                             <span className="text-xs font-bold text-slate-400 uppercase">{exam.unit}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-2 p-12 text-center border-2 border-dashed border-slate-100 rounded-[2.5rem]">
                         <p className="text-xs font-black text-slate-400 uppercase tracking-widest italic">No Examination Data Logged</p>
                      </div>
                    )}
                 </div>
              </div>
            )}

            {/* Structured Clinical Notes (SOAP Archive) */}
            {(recordTab === 'overview' || recordTab === 'notes') && (
              <div className="bg-white/70 backdrop-blur-2xl border border-white/60 shadow-xl rounded-[2.5rem] p-10 group hover:shadow-2xl transition-all">
                 <div className="flex items-center justify-between mb-8">
                    <h3 className="text-xl font-black tracking-tighter italic uppercase flex items-center gap-3 text-slate-800">
                      <Clock size={24} className="text-slate-400" />
                      Clinical Note Stream
                    </h3>
                    <div className="flex items-center gap-3">
                      <button 
                        onClick={() => {
                          setIsDictationModalOpen(true);
                          startDictation('transcript');
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-teal-500/20 transition-all active:scale-95"
                      >
                        <Mic size={14} className="animate-pulse" /> Dictate Notes
                      </button>
                      <button 
                        onClick={() => setIsNoteHistoryModalOpen(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest border border-slate-200 transition-all active:scale-95"
                      >
                        <ClipboardList size={14} /> View History
                      </button>
                      <button 
                        onClick={() => setIsNoteModalOpen(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest border border-indigo-500 shadow-lg shadow-indigo-200 transition-all active:scale-95"
                      >
                        <Plus size={14} /> Add SOAP Note
                      </button>
                    </div>
                 </div>

                 <div className="space-y-6">
                    {clinicalNotes.length > 0 ? (
                      clinicalNotes.map((note) => (
                        <div key={note.id} className="p-6 bg-slate-50/80 border border-slate-100 rounded-3xl hover:bg-white transition-all group/visit border-l-4 border-l-indigo-500">
                          <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-4">
                               <div className="flex flex-col items-center">
                                  <p className="text-[10px] font-black text-slate-400 uppercase leading-none">
                                    {note.createdAt?.toDate ? new Date(note.createdAt.toDate()).toLocaleDateString(undefined, { month: 'short' }) : '...'}
                                  </p>
                                  <p className="text-2xl font-black text-slate-800 leading-none">
                                    {note.createdAt?.toDate ? new Date(note.createdAt.toDate()).toLocaleDateString(undefined, { day: 'numeric' }) : '--'}
                                  </p>
                               </div>
                               <div className="h-10 w-px bg-slate-100 mx-2"></div>
                               <div>
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                                      note.category === 'Subjective' ? 'bg-blue-100 text-blue-600' :
                                      note.category === 'Objective' ? 'bg-teal-100 text-teal-600' :
                                      note.category === 'Assessment' ? 'bg-amber-100 text-amber-600' :
                                      'bg-rose-100 text-rose-600'
                                    }`}>
                                      {note.category}
                                    </span>
                                    {note.clinicalTime && (
                                      <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-100 flex items-center gap-1">
                                        <Clock size={10} />
                                        {new Date(note.clinicalTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                      </span>
                                    )}
                                    <p className="font-black text-slate-800 uppercase tracking-tight">Clinical Entry</p>
                                  </div>
                                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">DR. {note.doctorName}</p>
                                  {note.category === 'Assessment' && note.diagnosis && (
                                    <div className="mt-2 flex items-center gap-2">
                                      <span className="text-[8px] font-black text-white bg-slate-800 px-2 py-0.5 rounded uppercase tracking-widest">Diagnosis</span>
                                      <span className="text-[10px] font-black text-slate-700 uppercase tracking-tight">{note.diagnosis}</span>
                                    </div>
                                  )}
                               </div>
                            </div>
                          </div>
                          <div className="bg-white/50 p-4 rounded-2xl border border-slate-100 shadow-inner">
                             <p className="text-xs font-medium text-slate-600 leading-relaxed italic">
                               "{note.content}"
                             </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-12 text-center border-2 border-dashed border-slate-100 rounded-[2.5rem]">
                         <p className="text-sm font-bold text-slate-400 uppercase tracking-[0.2em] italic">No Clinical Notes Recorded</p>
                      </div>
                    )}
                 </div>
              </div>
            )}

          </div>

        </div>
      </div>

      {/* Full EHR Modal Overlay */}
      <AnimatePresence>
        {showEHR && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-10">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowEHR(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl"
            ></motion.div>

            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-6xl h-full max-h-[90vh] bg-white rounded-[3rem] shadow-2xl flex flex-col overflow-hidden"
            >
              {/* EHR Header */}
              <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-4 bg-indigo-600 text-white rounded-2xl shadow-xl shadow-indigo-200">
                    <ShieldCheck size={32} />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-slate-800 tracking-tighter uppercase italic">Electronic Health Record (EHR)</h2>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Master Authority Node</span>
                      <div className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse"></div>
                      <span className="text-[10px] font-black text-teal-600 uppercase tracking-widest italic">{patient.displayName} // CID-{patient.uid.slice(0, 8).toUpperCase()}</span>
                    </div>
                  </div>
                </div>
                <button 
                  onClick={() => setShowEHR(false)}
                  className="p-3 bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-900 rounded-2xl transition-all active:scale-90"
                >
                  <X size={24} />
                </button>
              </div>

              {/* EHR Content (Scrollable) */}
              <div className="flex-1 overflow-y-auto p-8 md:p-12 space-y-12 custom-scrollbar">
                
                {/* Section: Comprehensive Diagnostic Stream */}
                <section>
                  <div className="flex items-center gap-4 mb-8">
                     <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center font-black">01</div>
                     <h3 className="text-xl font-black text-slate-800 uppercase italic tracking-tighter">Clinical Diagnostic Matrix</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {patient.medical?.medicalConditions?.length > 0 ? (
                      patient.medical.medicalConditions.map((c: string, i: number) => (
                        <div key={i} className="p-6 bg-slate-50 border border-slate-100 rounded-3xl group hover:bg-white hover:border-indigo-200 transition-all">
                           <div className="flex items-center gap-4 mb-4">
                              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl group-hover:rotate-6 transition-transform">
                                <Activity size={18} />
                              </div>
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Identified Condition</span>
                           </div>
                           <p className="text-lg font-black text-slate-800 uppercase tracking-tight">{c}</p>
                           <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-4">Status: Persistent // Monitoring Active</p>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-3 py-12 text-center bg-slate-50 border-2 border-dashed border-slate-100 rounded-[2.5rem]">
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest italic">No Pathological Records Detected in Stream</p>
                      </div>
                    )}
                  </div>
                </section>

                {/* Section: Historical Therapeutic Archive */}
                <section>
                  <div className="flex items-center gap-4 mb-8">
                     <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-600 flex items-center justify-center font-black">02</div>
                     <h3 className="text-xl font-black text-slate-800 uppercase italic tracking-tighter">Prescription History & Timeline</h3>
                  </div>
                  <div className="space-y-4">
                    {prescriptions.length > 0 ? (
                      prescriptions.map((px, i) => (
                        <div key={px.id} className="p-8 bg-slate-50 border border-slate-100 rounded-[2.5rem] flex flex-col md:flex-row justify-between items-start md:items-center gap-8 hover:bg-white hover:border-teal-200 transition-all">
                           <div className="flex items-center gap-6">
                              <div className="h-10 w-10 bg-white shadow-sm border border-slate-100 rounded-xl flex items-center justify-center text-teal-600 font-black">
                                {prescriptions.length - i}
                              </div>
                              <div>
                                 <p className="text-xs font-black text-slate-800 uppercase tracking-tight">Script Node: {px.id.slice(0, 12)}</p>
                                 <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Transmitted by DR. {px.doctorName} // {new Date(px.createdAt).toLocaleDateString()}</p>
                              </div>
                           </div>
                           <div className="flex flex-wrap gap-2">
                              {px.medications?.map((m: any, j: number) => (
                                <div key={j} className="px-4 py-2 bg-white border border-slate-100 rounded-xl text-[10px] font-black text-slate-600 uppercase tracking-widest">
                                  {m.name} // {m.dosage}
                                </div>
                              ))}
                           </div>
                           <div className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest ${
                              px.status === 'filled' || px.status === 'fulfilled' ? 'bg-teal-100 text-teal-700' : 'bg-amber-100 text-amber-700'
                           }`}>
                             {px.status}
                           </div>
                        </div>
                      ))
                    ) : (
                      <div className="py-12 text-center bg-slate-50 border-2 border-dashed border-slate-100 rounded-[2.5rem]">
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest italic">Zero Prescription Payloads Logged</p>
                      </div>
                    )}
                  </div>
                </section>

                {/* Section: Visit Log & Consultation Metadata */}
                <section>
                  <div className="flex items-center gap-4 mb-8">
                     <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center font-black">03</div>
                     <h3 className="text-xl font-black text-slate-800 uppercase italic tracking-tighter">Consultation Log & Visit Summaries</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {clinicalNotes.length > 0 ? (
                      clinicalNotes.map((note) => (
                        <div key={note.id} className="p-8 bg-slate-50 border border-slate-100 rounded-[2.5rem] hover:bg-white transition-all">
                           <div className="flex justify-between items-start mb-6">
                              <div>
                                 <p className="text-xl font-black text-slate-800 uppercase tracking-tighter italic">Clinical Event: {note.category}</p>
                                 <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                                   {note.createdAt?.toDate ? new Date(note.createdAt.toDate()).toLocaleString() : 'Processing Node...'}
                                 </p>
                              </div>
                              <div className="px-3 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-black uppercase tracking-widest rounded-lg">Verified</div>
                           </div>
                           <p className="text-xs font-medium text-slate-600 leading-relaxed italic border-l-2 border-indigo-200 pl-4">
                             "{note.content}"
                           </p>
                           <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-4">Transmitted by DR. {note.doctorName}</p>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-2 p-12 text-center bg-slate-50 border-2 border-dashed border-slate-100 rounded-[2.5rem]">
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest italic">Zero Consultation Payloads Logged</p>
                      </div>
                    )}
                  </div>
                </section>

                {/* Section: Diagnostic Lab Archive (NEW in EHR) */}
                <section>
                  <div className="flex items-center gap-4 mb-8">
                     <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-600 flex items-center justify-center font-black">04</div>
                     <h3 className="text-xl font-black text-slate-800 uppercase italic tracking-tighter">Diagnostic Lab Archive</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {examResults.length > 0 ? (
                      examResults.map((exam) => (
                        <div key={exam.id} className="p-6 bg-slate-50 border border-slate-100 rounded-3xl hover:bg-white hover:border-teal-200 transition-all group/exam relative overflow-hidden">
                           <div className="absolute top-0 right-0 p-4">
                              <span className={`px-2 py-0.5 rounded text-[7px] font-black uppercase tracking-widest ${
                                exam.status === 'Normal' ? 'bg-green-100 text-green-600 border border-green-200' :
                                exam.status === 'Critical' ? 'bg-rose-100 text-rose-600 border border-rose-200 animate-pulse' :
                                'bg-amber-100 text-amber-600 border border-amber-200'
                              }`}>
                                {exam.status}
                              </span>
                           </div>
                           <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest mb-1">{exam.datePerformed}</p>
                           <h4 className="font-black text-slate-800 uppercase tracking-tight mb-4 text-xs leading-tight">{exam.testName}</h4>
                           <div className="flex items-baseline gap-1">
                              <span className="text-xl font-black text-slate-900 tracking-tighter">{exam.resultValue}</span>
                              <span className="text-[9px] font-bold text-slate-400 uppercase">{exam.unit}</span>
                           </div>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-4 p-12 text-center bg-slate-50 border-2 border-dashed border-slate-100 rounded-[2.5rem]">
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest italic">Zero Examination Payloads Logged</p>
                      </div>
                    )}
                  </div>
                </section>

                {/* Section: Biometric Benchmarks (Mocked for EHR) */}
                <section>
                   <div className="bg-slate-900 rounded-[3rem] p-10 text-white relative overflow-hidden group">
                      <div className="absolute top-[-20%] right-[-10%] opacity-10 group-hover:scale-125 transition-transform duration-1000">
                        <Activity size={300} />
                      </div>
                      <div className="relative z-10">
                        <div className="flex items-center gap-4 mb-10">
                           <div className="w-8 h-8 rounded-lg bg-white/10 text-white flex items-center justify-center font-black">05</div>
                           <h3 className="text-xl font-black tracking-tighter uppercase italic">Biometric Analytics & Benchmarks</h3>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                           <div>
                              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Blood Type</p>
                              <p className="text-4xl font-black italic tracking-tighter text-teal-400">O+</p>
                           </div>
                           <div>
                              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Height Node</p>
                              <p className="text-4xl font-black italic tracking-tighter text-indigo-400">178 <span className="text-sm">CM</span></p>
                           </div>
                           <div>
                              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Base Heart Rate</p>
                              <p className="text-4xl font-black italic tracking-tighter text-rose-400">72 <span className="text-sm">BPM</span></p>
                           </div>
                           <div>
                              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Oxygen Baseline</p>
                              <p className="text-4xl font-black italic tracking-tighter text-teal-400">98%</p>
                           </div>
                        </div>
                      </div>
                   </div>
                </section>

                {/* Section: Historical Vitals Trends */}
                <section>
                  <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center font-black">06</div>
                      <h3 className="text-xl font-black text-slate-800 uppercase italic tracking-tighter">Historical Vitals Trends</h3>
                    </div>
                    {availableTestNames.length > 0 && (
                      <select 
                        value={selectedChartTest || availableTestNames[0]} 
                        onChange={(e) => setSelectedChartTest(e.target.value)}
                        className="bg-white border-2 border-slate-100 rounded-xl px-4 py-2 text-xs font-black text-slate-700 uppercase tracking-widest outline-none focus:border-indigo-500/30 transition-all"
                      >
                        {availableTestNames.map(test => (
                          <option key={test} value={test}>{test}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="p-8 bg-white border border-slate-100 rounded-[2.5rem] shadow-sm">
                    {chartData.length > 0 ? (
                      <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis 
                              dataKey="date" 
                              tickFormatter={(val) => new Date(val).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                              tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                              axisLine={false}
                              tickLine={false}
                              dy={10}
                            />
                            <YAxis 
                              tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                              axisLine={false}
                              tickLine={false}
                              dx={-10}
                            />
                            <RechartsTooltip 
                              contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)', padding: '12px 16px' }}
                              labelStyle={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#94a3b8', marginBottom: '4px' }}
                              itemStyle={{ fontSize: '14px', fontWeight: 900, color: '#0f172a' }}
                            />
                            <Line 
                              type="monotone" 
                              dataKey="value" 
                              stroke="#4f46e5" 
                              strokeWidth={3}
                              dot={{ r: 4, fill: '#4f46e5', strokeWidth: 0 }}
                              activeDot={{ r: 6, fill: '#4f46e5', stroke: '#e0e7ff', strokeWidth: 4 }}
                              name={selectedChartTest || availableTestNames[0]}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="h-72 flex flex-col items-center justify-center text-center text-slate-400">
                        <Activity size={48} className="opacity-20 mb-4" />
                        <p className="text-xs font-black uppercase tracking-widest italic">No Chartable Data</p>
                        <p className="text-[10px] font-bold mt-2">Log exam results with numeric values to render trends.</p>
                      </div>
                    )}
                  </div>
                </section>
              </div>

              {/* EHR Footer */}
              <div className="p-8 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Shield size={20} className="text-indigo-600" />
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">End-to-End Encrypted Medical Archive Access</p>
                </div>
                <button className="flex items-center gap-2 px-6 py-3 bg-slate-900 hover:bg-black text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl shadow-slate-900/20 active:scale-95">
                  <FileText size={16} /> Export Record (PDF)
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Clinical Note History Modal */}
      <AnimatePresence>
        {isNoteHistoryModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsNoteHistoryModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl"
            ></motion.div>

            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-4xl max-h-[85vh] bg-white rounded-[3rem] shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-10 py-8 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-200">
                    <ClipboardList size={24} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic">Clinical Note History</h3>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Audit Trail for {patient.displayName}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsNoteHistoryModalOpen(false)}
                  className="p-2 bg-slate-100 rounded-xl hover:bg-slate-200 text-slate-400 hover:text-slate-900 transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Sorting Controls */}
              <div className="px-10 py-4 border-b border-slate-100 bg-white flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest italic">Protocol Sort:</span>
                  <div className="flex bg-slate-100 p-1 rounded-xl">
                    <button 
                      onClick={() => setNoteSort({ ...noteSort, field: 'createdAt' })}
                      className={`px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${noteSort.field === 'createdAt' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                      Date
                    </button>
                    <button 
                      onClick={() => setNoteSort({ ...noteSort, field: 'category' })}
                      className={`px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${noteSort.field === 'category' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                      Category
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setNoteSort({ ...noteSort, order: noteSort.order === 'asc' ? 'desc' : 'asc' })}
                    className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-slate-600 hover:border-indigo-200 transition-all flex items-center gap-2 text-[9px] font-black uppercase tracking-widest"
                  >
                    {noteSort.order === 'asc' ? 'Ascending' : 'Descending'}
                  </button>
                </div>
              </div>

              {/* Content Grid */}
              <div className="flex-1 overflow-y-auto p-10 custom-scrollbar bg-slate-50/20">
                <div className="grid grid-cols-1 gap-4">
                  {[...clinicalNotes]
                    .sort((a, b) => {
                      if (noteSort.field === 'createdAt') {
                        const timeA = a.createdAt?.seconds || 0;
                        const timeB = b.createdAt?.seconds || 0;
                        return noteSort.order === 'asc' ? timeA - timeB : timeB - timeA;
                      } else {
                        const catA = a.category || '';
                        const catB = b.category || '';
                        return noteSort.order === 'asc' ? catA.localeCompare(catB) : catB.localeCompare(catA);
                      }
                    })
                    .map((note) => (
                      <div key={note.id} className="p-6 bg-white border border-slate-100 rounded-[2rem] shadow-sm hover:shadow-md transition-all border-l-4 border-l-indigo-500">
                        <div className="flex justify-between items-start mb-4">
                           <div className="flex items-center gap-4">
                              <div className="flex flex-col items-center min-w-[50px]">
                                 <p className="text-[10px] font-black text-slate-400 uppercase leading-none">
                                   {note.createdAt?.toDate ? new Date(note.createdAt.toDate()).toLocaleDateString(undefined, { month: 'short' }) : '...'}
                                 </p>
                                 <p className="text-xl font-black text-slate-800 leading-none">
                                   {note.createdAt?.toDate ? new Date(note.createdAt.toDate()).toLocaleDateString(undefined, { day: 'numeric' }) : '--'}
                                 </p>
                                 <p className="text-[9px] font-bold text-slate-300 mt-0.5">
                                   {note.createdAt?.toDate ? new Date(note.createdAt.toDate()).getFullYear() : ''}
                                 </p>
                              </div>
                              <div className="h-10 w-px bg-slate-100 mx-2"></div>
                              <div>
                                  <div className="flex items-center gap-2 mb-1">
                                   <span className={`px-2 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-widest ${
                                     note.category === 'Subjective' ? 'bg-blue-100 text-blue-600' :
                                     note.category === 'Objective' ? 'bg-teal-100 text-teal-600' :
                                     note.category === 'Assessment' ? 'bg-amber-100 text-amber-600' :
                                     note.category === 'Plan' ? 'bg-rose-100 text-rose-600' :
                                     'bg-indigo-100 text-indigo-600'
                                   }`}>
                                     {note.category}
                                   </span>
                                   {note.clinicalTime && (
                                    <span className="text-[8px] font-black text-indigo-500 uppercase tracking-widest bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 flex items-center gap-1">
                                      <Clock size={8} />
                                      {new Date(note.clinicalTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                  )}
                                   <p className="text-xs font-black text-slate-800 uppercase tracking-tight">Entry ID: {note.id.slice(0, 8)}</p>
                                 </div>
                                 <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Authenticated by DR. {note.doctorName}</p>
                                 {note.category === 'Assessment' && note.diagnosis && (
                                  <div className="mt-2 flex items-center gap-2">
                                    <span className="text-[7px] font-black text-white bg-slate-800 px-1.5 py-0.5 rounded uppercase tracking-widest">Diagnosis</span>
                                    <span className="text-[9px] font-black text-slate-700 uppercase tracking-tight">{note.diagnosis}</span>
                                  </div>
                                )}
                              </div>
                           </div>
                        </div>
                        <div className={`p-6 rounded-2xl border transition-colors ${note.category === 'Comprehensive SOAP' ? 'bg-indigo-50/30 border-indigo-100' : 'bg-slate-50/50 border-slate-100'}`}>
                           <p className="text-sm font-medium text-slate-600 leading-relaxed italic whitespace-pre-wrap">
                             {note.content}
                           </p>
                        </div>
                      </div>
                    ))}
                  {clinicalNotes.length === 0 && (
                    <div className="py-20 text-center border-2 border-dashed border-slate-100 rounded-[2.5rem] bg-white">
                      <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">No Clinical Archive Found</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="px-10 py-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Historical clinical events are immutable</p>
                <div className="flex items-center gap-2 text-indigo-600 text-[10px] font-black uppercase">
                  <Shield size={14} /> HIPAA COMPLIANT ACCESS
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* New Clinical Note Modal */}
      <AnimatePresence>
        {isNoteModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsNoteModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl"
            ></motion.div>

            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[3rem] shadow-2xl p-10 flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg">
                    <FileText size={24} />
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic">Structured SOAP Note</h3>
                </div>
                <button 
                  onClick={() => setIsNoteModalOpen(false)}
                  className="p-2 bg-slate-100 rounded-xl hover:bg-slate-200 text-slate-400 hover:text-slate-900 transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddNote} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Documentation Category</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {['Subjective', 'Objective', 'Assessment', 'Plan', 'Comprehensive SOAP'].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setNewNote({ ...newNote, category: cat })}
                          className={`py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest border-2 transition-all ${
                            newNote.category === cat 
                              ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-200' 
                              : 'bg-slate-50 border-transparent text-slate-500 hover:border-indigo-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Clinical Execution Time</label>
                    <input 
                      type="datetime-local"
                      value={newNote.time}
                      onChange={(e) => setNewNote({ ...newNote, time: e.target.value })}
                      className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-2xl text-sm font-bold shadow-inner outline-none transition-all"
                    />
                  </div>
                </div>

                {newNote.category === 'Assessment' && (
                  <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Clinical Diagnosis Node</label>
                    <input 
                      type="text"
                      placeholder="e.g. Hypertension (ICD-10 I10)"
                      value={newNote.diagnosis}
                      onChange={(e) => setNewNote({ ...newNote, diagnosis: e.target.value })}
                      className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-2xl text-sm font-bold shadow-inner outline-none transition-all placeholder:text-slate-300"
                    />
                  </div>
                )}

                {newNote.category === 'Comprehensive SOAP' ? (
                  <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Subjective</label>
                        <textarea 
                          rows={3}
                          placeholder="Patient's symptoms and history..."
                          className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-2xl text-xs font-bold shadow-inner outline-none transition-all"
                          onChange={(e) => setNewNote({ ...newNote, soap: { ...newNote.soap, subjective: e.target.value } })}
                        ></textarea>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Objective</label>
                        <textarea 
                          rows={3}
                          placeholder="Vital signs, physical exam and lab results..."
                          className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-2xl text-xs font-bold shadow-inner outline-none transition-all"
                          onChange={(e) => setNewNote({ ...newNote, soap: { ...newNote.soap, objective: e.target.value } })}
                        ></textarea>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Assessment</label>
                        <textarea 
                          rows={3}
                          placeholder="Diagnosis and clinical reasoning..."
                          className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-2xl text-xs font-bold shadow-inner outline-none transition-all"
                          onChange={(e) => setNewNote({ ...newNote, soap: { ...newNote.soap, assessment: e.target.value } })}
                        ></textarea>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Plan</label>
                        <textarea 
                          rows={3}
                          placeholder="Future treatments and follow-up data..."
                          className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-2xl text-xs font-bold shadow-inner outline-none transition-all"
                          onChange={(e) => setNewNote({ ...newNote, soap: { ...newNote.soap, plan: e.target.value } })}
                        ></textarea>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Clinical Observation Content</label>
                      <button
                        type="button"
                        onClick={() => {
                          if (isListening) {
                            stopDictation();
                          } else {
                            startDictation('soapNote');
                          }
                        }}
                        className={`px-3 py-1 text-[9px] font-black uppercase tracking-widest rounded-lg flex items-center gap-1.5 transition-all ${
                          isListening ? 'bg-rose-500 text-white animate-pulse' : 'bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100'
                        }`}
                      >
                        {isListening ? <MicOff size={12} /> : <Mic size={12} />}
                        {isListening ? 'Stop Dictation' : 'Dictate Speech'}
                      </button>
                    </div>
                    <textarea
                      required
                      rows={6}
                      className="w-full px-6 py-5 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-3xl text-sm font-bold shadow-inner outline-none transition-all placeholder:text-slate-300"
                      placeholder="Transcribe findings, patient responses, and clinical paths..."
                      value={newNote.content}
                      onChange={(e) => setNewNote({ ...newNote, content: e.target.value })}
                    ></textarea>
                  </div>
                )}

                <div className="pt-4">
                  <button 
                    type="submit"
                    disabled={savingNote}
                    className="w-full py-5 bg-slate-900 text-white rounded-3xl font-black uppercase tracking-[0.2em] italic flex items-center justify-center gap-3 hover:bg-black transition-all shadow-xl shadow-slate-900/20 active:scale-95 disabled:opacity-50"
                  >
                    {savingNote ? <Loader2 className="animate-spin" size={20} /> : <CheckCircle2 size={20} />}
                    Commit Record to Node
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* New Exam Result Modal */}
      <AnimatePresence>
        {isExamModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsExamModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl"
            ></motion.div>

            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[3rem] shadow-2xl p-10 flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-teal-600 text-white rounded-2xl shadow-lg">
                    <Database size={24} />
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic">Log Exam Payload</h3>
                </div>
                <button 
                  onClick={() => setIsExamModalOpen(false)}
                  className="p-2 bg-slate-100 rounded-xl hover:bg-slate-200 text-slate-400 hover:text-slate-900 transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddExam} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Test Designation</label>
                    <input
                      required
                      type="text"
                      className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-teal-500/20 focus:bg-white rounded-2xl text-sm font-bold shadow-inner outline-none transition-all placeholder:text-slate-300"
                      placeholder="e.g. Hemoglobin A1c"
                      value={newExam.testName}
                      onChange={(e) => setNewExam({ ...newExam, testName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Timestamp</label>
                    <input
                      required
                      type="date"
                      className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-teal-500/20 focus:bg-white rounded-2xl text-sm font-bold shadow-inner outline-none transition-all"
                      value={newExam.datePerformed}
                      onChange={(e) => setNewExam({ ...newExam, datePerformed: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Metric Value</label>
                    <input
                      required
                      type="text"
                      className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-teal-500/20 focus:bg-white rounded-2xl text-sm font-bold shadow-inner outline-none transition-all placeholder:text-slate-300"
                      placeholder="e.g. 5.7"
                      value={newExam.resultValue}
                      onChange={(e) => setNewExam({ ...newExam, resultValue: e.target.value })}
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Unit Protocol</label>
                    <input
                      type="text"
                      className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-teal-500/20 focus:bg-white rounded-2xl text-sm font-bold shadow-inner outline-none transition-all placeholder:text-slate-300"
                      placeholder="e.g. % or mg/dL"
                      value={newExam.unit}
                      onChange={(e) => setNewExam({ ...newExam, unit: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Diagnostic Status</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {['Normal', 'Critical', 'Pending', 'Requires Review'].map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setNewExam({ ...newExam, status })}
                        className={`py-3 rounded-xl text-[9px] font-black uppercase tracking-widest border-2 transition-all ${
                          newExam.status === status 
                            ? 'bg-teal-600 border-teal-600 text-white shadow-lg shadow-teal-200' 
                            : 'bg-slate-50 border-transparent text-slate-500 hover:border-teal-200'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-4">
                  <button 
                    type="submit"
                    disabled={savingExam}
                    className="w-full py-5 bg-teal-900 text-white rounded-3xl font-black uppercase tracking-[0.2em] italic flex items-center justify-center gap-3 hover:bg-black transition-all shadow-xl shadow-teal-900/20 active:scale-95 disabled:opacity-50"
                  >
                    {savingExam ? <Loader2 className="animate-spin" size={20} /> : <CheckCircle2 size={20} />}
                    Inject Result to Stream
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Log Vitals Modal */}
      <AnimatePresence>
        {isVitalsModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsVitalsModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl"
            ></motion.div>

            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-xl bg-white rounded-[3rem] shadow-2xl p-8 md:p-10 flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-rose-600 text-white rounded-2xl shadow-lg">
                    <Activity size={24} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic">Log Vitals Record</h3>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">Real-Time Telemetry Input Node</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsVitalsModalOpen(false)}
                  className="p-2 bg-slate-100 rounded-xl hover:bg-slate-200 text-slate-400 hover:text-slate-900 transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddVital} className="space-y-5">
                <BloodPressureInput 
                  value={`${newVital.systolic || 120}/${newVital.diastolic || 80}`}
                  onChange={(_, sys, dia) => {
                    if (sys && dia) {
                      setNewVital({ ...newVital, systolic: sys, diastolic: dia });
                    }
                  }}
                  required
                />

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Heart Rate (BPM)</label>
                    <input
                      required
                      type="number"
                      min="30"
                      max="220"
                      className="w-full px-5 py-3.5 bg-slate-50 border-2 border-transparent focus:border-emerald-500/20 focus:bg-white rounded-2xl text-sm font-black shadow-inner outline-none transition-all"
                      value={newVital.heartRate}
                      onChange={(e) => setNewVital({ ...newVital, heartRate: Number(e.target.value) })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">SpO2 Oxygen (%)</label>
                    <input
                      required
                      type="number"
                      min="50"
                      max="100"
                      className="w-full px-5 py-3.5 bg-slate-50 border-2 border-transparent focus:border-teal-500/20 focus:bg-white rounded-2xl text-sm font-black shadow-inner outline-none transition-all"
                      value={newVital.spo2}
                      onChange={(e) => setNewVital({ ...newVital, spo2: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Body Temp (°C)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="30"
                      max="45"
                      className="w-full px-5 py-3.5 bg-slate-50 border-2 border-transparent focus:border-amber-500/20 focus:bg-white rounded-2xl text-sm font-black shadow-inner outline-none transition-all"
                      value={newVital.temperature}
                      onChange={(e) => setNewVital({ ...newVital, temperature: Number(e.target.value) })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Respiratory Rate</label>
                    <input
                      type="number"
                      min="5"
                      max="60"
                      className="w-full px-5 py-3.5 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-2xl text-sm font-black shadow-inner outline-none transition-all"
                      value={newVital.respiratoryRate}
                      onChange={(e) => setNewVital({ ...newVital, respiratoryRate: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Clinical Note / Context</label>
                  <input
                    type="text"
                    className="w-full px-5 py-3.5 bg-slate-50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-2xl text-xs font-bold shadow-inner outline-none transition-all"
                    placeholder="e.g. Resting, Post-walk, Post-antihypertensive medication"
                    value={newVital.note}
                    onChange={(e) => setNewVital({ ...newVital, note: e.target.value })}
                  />
                </div>

                <div className="pt-4">
                  <button 
                    type="submit"
                    disabled={savingVital}
                    className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black uppercase tracking-[0.2em] italic flex items-center justify-center gap-3 hover:bg-black transition-all shadow-xl shadow-slate-900/20 active:scale-95 disabled:opacity-50"
                  >
                    {savingVital ? <Loader2 className="animate-spin" size={20} /> : <CheckCircle2 size={20} />}
                    Record Vitals Telemetry
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Voice Dictation Modal (Web Speech API) */}
      <AnimatePresence>
        {isDictationModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                stopDictation();
                setIsDictationModalOpen(false);
              }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl"
            ></motion.div>

            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[3rem] shadow-2xl p-8 md:p-10 flex flex-col overflow-hidden border border-slate-100"
            >
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-4">
                  <div className={`p-3.5 rounded-2xl shadow-lg transition-all ${isListening ? 'bg-rose-600 text-white animate-pulse' : 'bg-teal-600 text-white'}`}>
                    {isListening ? <Mic size={24} /> : <MicOff size={24} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic">Voice Dictation Engine</h3>
                      <span className="px-2.5 py-0.5 bg-teal-50 text-teal-700 font-extrabold text-[9px] uppercase tracking-wider rounded-full border border-teal-200">
                        Web Speech API
                      </span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                      {isListening ? '🎙️ Listening & Transcribing Live Audio...' : 'Click start dictating to record observations'}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    stopDictation();
                    setIsDictationModalOpen(false);
                  }}
                  className="p-2 bg-slate-100 rounded-xl hover:bg-slate-200 text-slate-400 hover:text-slate-900 transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              {!speechSupported ? (
                <div className="p-4 mb-4 bg-amber-50 rounded-2xl border border-amber-200 text-amber-800 text-xs font-medium space-y-1">
                  <p className="font-bold flex items-center gap-2">
                    <AlertTriangle size={16} /> Web Speech API Not Supported in this browser environment
                  </p>
                  <p className="text-[10px]">Speech recognition requires standard Web Speech API support. You can still type clinical observations directly below.</p>
                </div>
              ) : null}

              <form onSubmit={handleSaveDictatedNote} className="space-y-6">
                {/* Audio Pulse Waveform Display */}
                <div className="p-4 bg-slate-900 rounded-2xl flex items-center justify-between text-white border border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${isListening ? 'bg-rose-500 animate-ping' : 'bg-slate-600'}`} />
                    <span className="text-xs font-black uppercase tracking-widest">
                      {isListening ? 'Microphone Active' : 'Microphone Ready'}
                    </span>
                  </div>

                  {isListening && (
                    <div className="flex items-center gap-1.5 h-5">
                      <span className="w-1 bg-teal-400 h-full rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                      <span className="w-1 bg-teal-400 h-2/3 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
                      <span className="w-1 bg-teal-400 h-full rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                      <span className="w-1 bg-teal-400 h-1/2 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    {isListening ? (
                      <button
                        type="button"
                        onClick={stopDictation}
                        className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 shadow-md"
                      >
                        <Square size={14} /> Stop Dictating
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startDictation('transcript')}
                        className="px-4 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 shadow-md"
                      >
                        <Mic size={14} /> Start Dictating
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">Note Category</label>
                    <select
                      value={dictationCategory}
                      onChange={(e) => setDictationCategory(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Dictated Observation">Dictated Observation</option>
                      <option value="Subjective">Subjective (S)</option>
                      <option value="Objective">Objective (O)</option>
                      <option value="Assessment">Assessment (A)</option>
                      <option value="Plan">Plan (P)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">Clinical Time</label>
                    <input
                      type="datetime-local"
                      value={dictationTime}
                      onChange={(e) => setDictationTime(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {dictationCategory === 'Assessment' && (
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">Diagnosis</label>
                    <input
                      type="text"
                      placeholder="e.g. Acute Bronchitis (ICD-10 J20.9)"
                      value={dictationDiagnosis}
                      onChange={(e) => setDictationDiagnosis(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Live Transcribed Observation</label>
                    {transcript && (
                      <button
                        type="button"
                        onClick={() => setTranscript('')}
                        className="text-[10px] font-bold text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        Clear Text
                      </button>
                    )}
                  </div>
                  <textarea
                    required
                    rows={6}
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    placeholder="Speak clinical observations clearly... or type notes directly here."
                    className="w-full px-5 py-4 bg-slate-50 border-2 border-slate-200 focus:border-indigo-500 focus:bg-white rounded-2xl text-xs font-medium leading-relaxed shadow-inner outline-none transition-all"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      stopDictation();
                      setIsDictationModalOpen(false);
                    }}
                    className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingDictatedNote || !transcript.trim()}
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2 disabled:opacity-50"
                  >
                    {savingDictatedNote ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                    Save Note to Record
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
