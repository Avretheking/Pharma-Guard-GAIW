import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { LogOut, Clock, XCircle } from 'lucide-react';
import PatientDashboard from '../components/dashboards/PatientDashboard';
import DoctorDashboard from '../components/dashboards/DoctorDashboard';
import PharmacistDashboard from '../components/dashboards/PharmacistDashboard';
import AdminDashboard from '../components/dashboards/AdminDashboard';
import Layout from '../components/Layout';

export default function Dashboard() {
  const { userProfile, logout } = useAuth();

  const renderDashboard = () => {
    if (userProfile?.status === 'pending') {
      return (
        <div className="max-w-md mx-auto my-16 bg-white dark:bg-[#111a2c] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 rounded-lg flex items-center justify-center mx-auto">
            <Clock size={24} />
          </div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
            Account verification in progress
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            An administrator is reviewing your submitted credentials. Restricted clinical views will unlock once approved.
          </p>
          <button
            onClick={logout}
            className="mt-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg text-sm font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
          >
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
        </div>
      );
    }

    if (userProfile?.status === 'rejected') {
      return (
        <div className="max-w-md mx-auto my-16 bg-white dark:bg-[#111a2c] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 rounded-lg flex items-center justify-center mx-auto">
            <XCircle size={24} />
          </div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
            Verification declined
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            The submitted credentials could not be verified. Please contact an administrator or sign out to switch accounts.
          </p>
          <button
            onClick={logout}
            className="mt-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-rose-600 text-white rounded-lg text-sm font-medium hover:bg-rose-700 transition-colors cursor-pointer"
          >
            <span>Sign out</span>
          </button>
        </div>
      );
    }

    switch (userProfile?.role) {
      case 'doctor':
        return <DoctorDashboard />;
      case 'pharmacist':
        return <PharmacistDashboard />;
      case 'admin':
        return <AdminDashboard />;
      case 'patient':
      default:
        return <PatientDashboard />;
    }
  };

  return <Layout>{renderDashboard()}</Layout>;
}
