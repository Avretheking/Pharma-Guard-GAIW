import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import { onAuthStateChanged, User, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: 'patient' | 'doctor' | 'pharmacist' | 'admin' | 'unassigned';
  status: 'active' | 'pending' | 'rejected' | 'unassigned';
  createdAt: string;
  updatedAt?: string;
}

export interface PatientData {
  age?: number;
  dob?: string;
  weightKg?: number;
  heightCm?: number;
  weightUnit?: 'kg' | 'lbs';
  heightUnit?: 'cm' | 'in';
  gender?: string;
  pregnancy_status?: string;
  pregnancyStatus?: string;
  baselineBp?: string;
  medicalConditions?: string[];
  knownAllergies?: string[];
  currentMedications?: string[];
}

export interface ProfessionalData {
  licenseNumber?: string;
  verificationDocUrl?: string;
  specialization?: string;
  pharmacyName?: string;
  address?: string;
}

export const DEMO_USERS: Record<string, { user: User; profile: UserProfile; patientData?: PatientData }> = {
  patient: {
    user: {
      uid: 'demo-patient-001',
      email: 'patient.demo@pharmasaar.local',
      displayName: 'Sarah Connor',
      photoURL: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150',
      emailVerified: true,
      isAnonymous: false,
      metadata: {},
      providerData: [],
      refreshToken: '',
      tenantId: null,
      delete: async () => {},
      getIdToken: async () => 'demo-token',
      getIdTokenResult: async () => ({ token: 'demo-token', authTime: '', issuedAtTime: '', expirationTime: '', signInProvider: null, claims: {} }),
      reload: async () => {},
      toJSON: () => ({})
    } as unknown as User,
    profile: {
      uid: 'demo-patient-001',
      email: 'patient.demo@pharmasaar.local',
      displayName: 'Sarah Connor',
      photoURL: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150',
      role: 'patient',
      status: 'active',
      createdAt: new Date().toISOString()
    },
    patientData: {
      age: 34,
      dob: '1992-05-14',
      weightKg: 62,
      heightCm: 168,
      weightUnit: 'kg',
      heightUnit: 'cm',
      gender: 'Female',
      pregnancy_status: 'Not Pregnant',
      baselineBp: '118/76',
      knownAllergies: ['Penicillin', 'Sulfa drugs'],
      medicalConditions: ['Hypertension (Mild)', 'Seasonal Allergies'],
      currentMedications: ['Telmisartan 40mg', 'Cetirizine 10mg']
    }
  },
  doctor: {
    user: {
      uid: 'demo-doctor-001',
      email: 'dr.sharma@pharmasaar.local',
      displayName: 'Dr. Rajesh Sharma, MD',
      photoURL: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=150',
      emailVerified: true,
      isAnonymous: false,
      metadata: {},
      providerData: [],
      refreshToken: '',
      tenantId: null,
      delete: async () => {},
      getIdToken: async () => 'demo-token',
      getIdTokenResult: async () => ({ token: 'demo-token', authTime: '', issuedAtTime: '', expirationTime: '', signInProvider: null, claims: {} }),
      reload: async () => {},
      toJSON: () => ({})
    } as unknown as User,
    profile: {
      uid: 'demo-doctor-001',
      email: 'dr.sharma@pharmasaar.local',
      displayName: 'Dr. Rajesh Sharma, MD',
      photoURL: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=150',
      role: 'doctor',
      status: 'active',
      createdAt: new Date().toISOString()
    }
  },
  pharmacist: {
    user: {
      uid: 'demo-pharmacist-001',
      email: 'pharmacy@pharmasaar.local',
      displayName: 'Apollo Prime Pharmacy (Lead Dispenser)',
      photoURL: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=150',
      emailVerified: true,
      isAnonymous: false,
      metadata: {},
      providerData: [],
      refreshToken: '',
      tenantId: null,
      delete: async () => {},
      getIdToken: async () => 'demo-token',
      getIdTokenResult: async () => ({ token: 'demo-token', authTime: '', issuedAtTime: '', expirationTime: '', signInProvider: null, claims: {} }),
      reload: async () => {},
      toJSON: () => ({})
    } as unknown as User,
    profile: {
      uid: 'demo-pharmacist-001',
      email: 'pharmacy@pharmasaar.local',
      displayName: 'Apollo Prime Pharmacy (Lead Dispenser)',
      photoURL: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=150',
      role: 'pharmacist',
      status: 'active',
      createdAt: new Date().toISOString()
    }
  },
  admin: {
    user: {
      uid: 'admin-goyal-001',
      email: 'goyalelectrocare@gmail.com',
      displayName: 'Goyal ElectroCare (Admin)',
      photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      emailVerified: true,
      isAnonymous: false,
      metadata: {},
      providerData: [],
      refreshToken: '',
      tenantId: null,
      delete: async () => {},
      getIdToken: async () => 'demo-token',
      getIdTokenResult: async () => ({ token: 'demo-token', authTime: '', issuedAtTime: '', expirationTime: '', signInProvider: null, claims: {} }),
      reload: async () => {},
      toJSON: () => ({})
    } as unknown as User,
    profile: {
      uid: 'admin-goyal-001',
      email: 'goyalelectrocare@gmail.com',
      displayName: 'Goyal ElectroCare (Admin)',
      photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      role: 'admin',
      status: 'active',
      createdAt: new Date().toISOString()
    }
  }
};

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  patientData: PatientData | null;
  loading: boolean;
  isDemoSession: boolean;
  loginWithGoogle: () => Promise<void>;
  loginAsDemoRole: (role: 'patient' | 'doctor' | 'pharmacist' | 'admin') => void;
  logout: () => Promise<void>;
  updatePatientData: (data: Partial<PatientData>) => Promise<void>;
  updateUserProfile: (data: Partial<UserProfile>) => Promise<void>;
  updateProfessionalData: (role: 'doctor' | 'pharmacist', data: Partial<ProfessionalData>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [patientData, setPatientData] = useState<PatientData | null>(null);
  const [loading, setLoading] = useState(true);

  const isDemoSession = Boolean(
    currentUser && (currentUser.uid.startsWith('demo-') || currentUser.uid.startsWith('admin-goyal-'))
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        if (user) {
          const docRef = doc(db, 'users', user.uid);
          let docSnap = null;
          try {
            docSnap = await getDoc(docRef);
          } catch (err) {
            console.warn("[Auth] Could not fetch user profile document:", err);
          }
          
          let profile: UserProfile;
          
          if (docSnap && docSnap.exists()) {
            profile = docSnap.data() as UserProfile;
            // Force Admin upgrade for specific email if not already set
            if (user.email === 'goyalelectrocare@gmail.com' && profile.role !== 'admin') {
              profile.role = 'admin';
              profile.status = 'active';
              try {
                await updateDoc(docRef, { role: 'admin', status: 'active' });
              } catch (upErr) {
                console.warn("[Auth] Admin role auto-update note:", upErr);
              }
            }
            setUserProfile(profile);
          } else {
            // Bootstrap admin for specific email
            const isAdmin = user.email === 'goyalelectrocare@gmail.com';
            
            // Create initial profile
            profile = {
              uid: user.uid,
              email: user.email || `${user.uid}@placeholder.pharmasaar.local`,
              displayName: user.displayName || user.email?.split('@')[0] || 'User',
              photoURL: user.photoURL || '',
              role: isAdmin ? 'admin' : 'unassigned', 
              status: isAdmin ? 'active' : 'unassigned', // Patients get active on onboarding completion, professionals get pending
              createdAt: new Date().toISOString(),
            };
            try {
              await setDoc(docRef, profile);
            } catch (createErr) {
              console.warn("[Auth] Could not save new profile to Firestore:", createErr);
            }
            setUserProfile(profile);
          }
          
          // If patient, fetch patient data
          if (profile.role === 'patient' || profile.role === 'admin') {
            try {
              const patientRef = doc(db, 'patients', user.uid);
              const patientSnap = await getDoc(patientRef);
              if (patientSnap.exists()) {
                setPatientData(patientSnap.data() as PatientData);
              } else if (profile.role === 'patient') {
                const initialPatientData = { updatedAt: new Date().toISOString() };
                await setDoc(patientRef, initialPatientData);
                setPatientData(initialPatientData);
              }
            } catch (patErr) {
              console.warn("[Auth] Patient data sync note:", patErr);
            }
          }

          setCurrentUser(user);
        } else {
          // Check if user has an active demo session stored locally
          const savedRole = localStorage.getItem('pharmasaar_demo_role');
          if (savedRole && DEMO_USERS[savedRole]) {
            const demo = DEMO_USERS[savedRole];
            setCurrentUser(demo.user);
            setUserProfile(demo.profile);
            setPatientData(demo.patientData || null);
          } else {
            setCurrentUser(null);
            setUserProfile(null);
            setPatientData(null);
          }
        }
      } catch (authError) {
        console.error("[Auth] Unexpected error during auth state change:", authError);
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  // Sync patient data if role changes to patient dynamically
  useEffect(() => {
    async function syncPatientData() {
      if (currentUser && userProfile?.role === 'patient' && !patientData && !isDemoSession) {
        const patientRef = doc(db, 'patients', currentUser.uid);
        const patientSnap = await getDoc(patientRef);
        if (patientSnap.exists()) {
          setPatientData(patientSnap.data() as PatientData);
        }
      }
    }
    syncPatientData();
  }, [userProfile?.role, currentUser, isDemoSession]);

  const loginWithGoogle = useCallback(async () => {
    try {
      setLoading(true);
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      localStorage.removeItem('pharmasaar_demo_role');

      // Fetch or seed profile immediately to prevent race conditions
      const docRef = doc(db, 'users', user.uid);
      try {
        const docSnap = await getDoc(docRef);
        let profile: UserProfile;
        if (docSnap && docSnap.exists()) {
          profile = docSnap.data() as UserProfile;
          if (user.email === 'goyalelectrocare@gmail.com' && profile.role !== 'admin') {
            profile.role = 'admin';
            profile.status = 'active';
            await updateDoc(docRef, { role: 'admin', status: 'active' }).catch(() => {});
          }
          setUserProfile(profile);
        } else {
          const isAdmin = user.email === 'goyalelectrocare@gmail.com';
          profile = {
            uid: user.uid,
            email: user.email || `${user.uid}@placeholder.pharmasaar.local`,
            displayName: user.displayName || user.email?.split('@')[0] || 'User',
            photoURL: user.photoURL || '',
            role: isAdmin ? 'admin' : 'unassigned',
            status: isAdmin ? 'active' : 'unassigned',
            createdAt: new Date().toISOString()
          };
          await setDoc(docRef, profile).catch((e) => console.warn("[Auth] Initial profile write note:", e));
          setUserProfile(profile);
        }
      } catch (e) {
        console.warn("[Auth] Profile fetch note:", e);
      }

      setCurrentUser(user);
    } catch (error) {
      console.error("Error signing in with Google", error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  const loginAsDemoRole = useCallback((role: 'patient' | 'doctor' | 'pharmacist' | 'admin') => {
    const demo = DEMO_USERS[role];
    if (!demo) return;
    localStorage.setItem('pharmasaar_demo_role', role);
    setCurrentUser(demo.user);
    setUserProfile(demo.profile);
    setPatientData(demo.patientData || null);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      localStorage.removeItem('pharmasaar_demo_role');
      await signOut(auth);
    } catch (error) {
      console.error("Error signing out", error);
    } finally {
      setCurrentUser(null);
      setUserProfile(null);
      setPatientData(null);
    }
  }, []);

  const updatePatientData = useCallback(async (data: Partial<PatientData>) => {
    if (!currentUser) return;
    const updatedData = { ...data, updatedAt: new Date().toISOString() };
    setPatientData((prev) => ({ ...(prev || {}), ...updatedData }));
    if (!isDemoSession) {
      try {
        const docRef = doc(db, 'patients', currentUser.uid);
        await setDoc(docRef, updatedData, { merge: true });
      } catch (e) {
        console.warn("[Auth] Firestore updatePatientData note:", e);
      }
    }
  }, [currentUser, isDemoSession]);

  const updateProfessionalData = useCallback(async (role: 'doctor' | 'pharmacist', data: Partial<ProfessionalData>) => {
    if (!currentUser) return;
    if (!isDemoSession) {
      try {
        const collectionName = role === 'doctor' ? 'doctors' : 'pharmacies';
        const docRef = doc(db, collectionName, currentUser.uid);
        const updatedData = { ...data, updatedAt: new Date().toISOString() };
        await setDoc(docRef, updatedData, { merge: true });
      } catch (e) {
        console.warn("[Auth] Firestore updateProfessionalData note:", e);
      }
    }
  }, [currentUser, isDemoSession]);

  const updateUserProfile = useCallback(async (data: Partial<UserProfile>) => {
    if (!currentUser) return;
    const updatedData = { ...data, updatedAt: new Date().toISOString() };
    setUserProfile((prev) => ({ ...(prev || {}), ...updatedData } as UserProfile));
    if (!isDemoSession) {
      try {
        const docRef = doc(db, 'users', currentUser.uid);
        await setDoc(docRef, updatedData, { merge: true });
      } catch (e) {
        console.warn("[Auth] Firestore updateUserProfile note:", e);
      }
    }
  }, [currentUser, isDemoSession]);

  const authValue = useMemo(() => ({
    currentUser,
    userProfile,
    patientData,
    loading,
    isDemoSession,
    loginWithGoogle,
    loginAsDemoRole,
    logout,
    updatePatientData,
    updateUserProfile,
    updateProfessionalData
  }), [
    currentUser,
    userProfile,
    patientData,
    loading,
    isDemoSession,
    loginWithGoogle,
    loginAsDemoRole,
    logout,
    updatePatientData,
    updateUserProfile,
    updateProfessionalData
  ]);

  return (
    <AuthContext.Provider value={authValue}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
