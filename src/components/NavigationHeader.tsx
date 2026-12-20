import React from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const QUICK_LINKS = [
  { label: 'Overview', to: '/' },
  { label: 'Prescriptions', to: '/prescriptions' },
  { label: 'Medications', to: '/medications' },
  { label: 'Labs', to: '/labs' },
  { label: 'Pharmacies', to: '/pharmacies' },
  { label: 'Hospitals', to: '/hospitals' },
  { label: 'Family Link', to: '/family-link' },
];

export default function NavigationHeader() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-6 border-b border-slate-200 dark:border-slate-800">
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <ArrowLeft size={16} />
        <span>Back</span>
      </button>

      <nav className="flex items-center gap-5 overflow-x-auto pb-1 sm:pb-0" aria-label="Section links">
        {QUICK_LINKS.map((link) => {
          const active =
            link.to === '/' ? location.pathname === '/' : location.pathname.startsWith(link.to);
          return (
            <Link
              key={link.to}
              to={link.to}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 ${
                active
                  ? 'text-teal-700 dark:text-teal-400 border-b border-teal-600 dark:border-teal-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
