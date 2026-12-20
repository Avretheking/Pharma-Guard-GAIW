import React, { useState, useEffect, useRef } from 'react';
import { Search, Loader2, User, Pill, Calendar, ArrowRight, X } from 'lucide-react';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

interface SearchResult {
  id: string;
  type: 'patient' | 'prescription' | 'appointment';
  title: string;
  subtitle: string;
  path: string;
}

export default function GlobalSearch() {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!term || term.length < 2) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    const performSearch = async () => {
      setLoading(true);
      setIsOpen(true);
      const searchResults: SearchResult[] = [];

      try {
        const lowerTerm = term.toLowerCase();

        // 1. Search Patients (Doctors/Pharmacists/Admins only)
        if (userProfile?.role === 'doctor' || userProfile?.role === 'pharmacist' || userProfile?.role === 'admin') {
          const q = query(
            collection(db, 'users'),
            where('role', '==', 'patient'),
            limit(20)
          );
          const snap = await getDocs(q);
          const patients = snap.docs
            .map(doc => ({ id: doc.id, ...doc.data() } as any))
            .filter(p => 
              p.displayName?.toLowerCase().includes(lowerTerm) || 
              p.email?.toLowerCase().includes(lowerTerm)
            )
            .map(p => ({
              id: p.id,
              type: 'patient' as const,
              title: p.displayName || 'Unnamed Patient',
              subtitle: p.email || 'No email',
              path: `/patient/${p.id}`
            }));
          searchResults.push(...patients);
        }

        // 2. Search Prescriptions (Filtered by role)
        let rxQ;
        if (userProfile?.role === 'admin' || userProfile?.role === 'pharmacist') {
          rxQ = query(collection(db, 'prescriptions'), limit(50));
        } else if (userProfile?.role === 'doctor') {
          rxQ = query(collection(db, 'prescriptions'), where('doctorId', '==', userProfile.uid), limit(50));
        } else {
          rxQ = query(collection(db, 'prescriptions'), where('patientId', '==', userProfile?.uid), limit(50));
        }
        
        const rxSnap = await getDocs(rxQ);
        const prescriptions = rxSnap.docs
          .map(doc => {
            const data = doc.data() as object;
            return { id: doc.id, ...data } as any;
          })
          .filter(rx => 
            rx.medications?.some((m: any) => m.name?.toLowerCase().includes(lowerTerm)) ||
            rx.patientName?.toLowerCase().includes(lowerTerm)
          )
          .map(rx => ({
            id: rx.id,
            type: 'prescription' as const,
            title: rx.medications?.[0]?.name || 'Prescription',
            subtitle: `For ${rx.patientName || 'Patient'}`,
            path: userProfile?.role === 'patient' ? '/' : (userProfile?.role === 'pharmacist' ? '/inventory' : `/patient/${rx.patientId}`)
          }));
        searchResults.push(...prescriptions);

        // 3. Search Appointments (Filtered by role)
        let aptQ;
        if (userProfile?.role === 'admin') {
          aptQ = query(collection(db, 'appointments'), limit(50));
        } else if (userProfile?.role === 'doctor') {
          aptQ = query(collection(db, 'appointments'), where('doctorId', '==', userProfile.uid), limit(50));
        } else {
          aptQ = query(collection(db, 'appointments'), where('patientId', '==', userProfile?.uid), limit(50));
        }

        const aptSnap = await getDocs(aptQ);
        const appointments = aptSnap.docs
          .map(doc => {
            const data = doc.data() as object;
            return { id: doc.id, ...data } as any;
          })
          .filter(apt => 
            apt.patientName?.toLowerCase().includes(lowerTerm) || 
            apt.doctorName?.toLowerCase().includes(lowerTerm) ||
            apt.type?.toLowerCase().includes(lowerTerm)
          )
          .map(apt => ({
            id: apt.id,
            type: 'appointment' as const,
            title: `${apt.type} Appointment`,
            subtitle: `${apt.patientName} • ${apt.date}`,
            path: userProfile?.role === 'doctor' ? '/doctor-panel' : '/appointments'
          }));
        searchResults.push(...appointments);

        // Limit total results and deduplicate if necessary (though they are from diff collections)
        setResults(searchResults.slice(0, 10));
      } catch (error) {
        console.error("Search failed:", error);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(performSearch, 500);
    return () => clearTimeout(timer);
  }, [term, userProfile]);

  const handleSelect = (result: SearchResult) => {
    navigate(result.path);
    setTerm('');
    setIsOpen(false);
  };

  return (
    <div className="relative w-full max-w-md" ref={dropdownRef}>
      <div className="relative group">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-teal-600 dark:group-focus-within:text-teal-400 transition-colors" size={16} />
        <input
          type="text"
          placeholder="Search patients, medications, appointments..."
          className="w-full h-9 pl-10 pr-9 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-teal-500/20 focus:bg-white dark:focus:bg-slate-900 focus:border-teal-500 dark:focus:border-teal-400 transition-colors text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onFocus={() => term.length >= 2 && setIsOpen(true)}
        />
        {term && (
          <button
            type="button"
            onClick={() => setTerm('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden z-[100]">
          <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Search results</span>
            {loading && <Loader2 size={14} className="animate-spin text-teal-600 dark:text-teal-400" />}
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {results.length > 0 ? (
              results.map((result) => (
                <button
                  key={`${result.type}-${result.id}`}
                  type="button"
                  onClick={() => handleSelect(result)}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors text-left group/result cursor-pointer"
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    result.type === 'patient' ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300' :
                    result.type === 'prescription' ? 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300' :
                    'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300'
                  }`}>
                    {result.type === 'patient' ? <User size={15} /> :
                     result.type === 'prescription' ? <Pill size={15} /> :
                     <Calendar size={15} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate group-hover/result:text-teal-700 dark:group-hover/result:text-teal-300 transition-colors">{result.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{result.subtitle}</p>
                  </div>
                  <ArrowRight size={14} className="text-slate-300 dark:text-slate-600 opacity-0 group-hover/result:opacity-100 group-hover/result:translate-x-0.5 transition-all shrink-0" />
                </button>
              ))
            ) : term.length >= 2 && !loading ? (
              <div className="py-10 px-6 text-center">
                <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center mx-auto mb-3 text-slate-400 dark:text-slate-500">
                  <Search size={18} />
                </div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">No matching records found.</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Try searching a different name or medication.</p>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
