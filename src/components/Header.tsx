import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  LogOut,
  User,
  Settings,
  Bell,
  Sun,
  Moon,
  CheckCircle2,
  ShieldAlert,
  X,
  Menu,
} from 'lucide-react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import GlobalSearch from './GlobalSearch';
import { subscribeToNotifications, markNotificationAsRead, AppNotification } from '../utils/notificationService';

interface HeaderProps {
  onOpenMenu?: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/doctor-panel': 'Clinical Panel',
  '/telemedicine': 'Telemedicine',
  '/scanner': 'Label Scanner',
  '/safety-engine': 'Safety Engine',
  '/emergency': 'Emergency Hub',
  '/pharmacy': 'Pharmacies',
  '/pharmacies': 'Pharmacies',
  '/prescriptions': 'Prescriptions',
  '/family-link': 'Family Link',
  '/medications': 'Medications',
  '/health-passport': 'Health Passport',
  '/hospitals': 'Hospitals',
  '/labs': 'Lab Diagnostics',
  '/appointments': 'Appointments',
  '/symptom-checker': 'Symptom Checker',
  '/inventory': 'Inventory',
  '/procurement': 'Procurement',
  '/prescription-queue': 'Prescription Queue',
  '/onboarding': 'Account Settings',
};

export default function Header({ onOpenMenu }: HeaderProps) {
  const { currentUser, userProfile, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!currentUser || !userProfile) return;
    const unsubscribe = subscribeToNotifications(
      currentUser.uid,
      userProfile.role,
      (items) => setNotifications(items)
    );
    return () => unsubscribe();
  }, [currentUser, userProfile]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const pageTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/patient/')
      ? 'Patient Record'
      : location.pathname.startsWith('/consultation/')
      ? 'Consultation Room'
      : 'Overview');

  if (!userProfile) return null;

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#111a2c]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 transition-colors duration-200">
      {/* Zone 1: Menu toggle (mobile) + Page breadcrumb */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        {onOpenMenu && (
          <button
            onClick={onOpenMenu}
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>
        )}
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-400 dark:text-slate-500 capitalize whitespace-nowrap">
            {userProfile.role}
          </span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-600" aria-hidden="true">
            /
          </span>
          <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate whitespace-nowrap">
            {pageTitle}
          </h1>
        </div>
      </div>

      {/* Zone 2: Global Search */}
      <div className="flex-1 max-w-md hidden md:block">
        <GlobalSearch />
      </div>

      {/* Zone 3: Actions & Profile */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setIsNotifOpen((prev) => !prev)}
            className="relative p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Notifications"
            title="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-[16px] px-1 bg-rose-600 text-white text-[10px] font-semibold rounded-full tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute top-full mt-2 right-0 w-80 sm:w-96 bg-white dark:bg-[#111a2c] border border-slate-200 dark:border-slate-800 shadow-lg rounded-xl p-4 z-50 text-left">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-3">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Notifications
                  </p>
                  {unreadCount > 0 && (
                    <span className="text-xs text-rose-600 dark:text-rose-400 tabular-nums">
                      · {unreadCount} unread
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setIsNotifOpen(false)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {notifications.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
                    You are all caught up.
                  </p>
                ) : (
                  notifications.map((notif) => (
                    <button
                      key={notif.id}
                      onClick={() => notif.id && markNotificationAsRead(notif.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        notif.read
                          ? 'bg-slate-50/60 dark:bg-slate-900/40 border-slate-100 dark:border-slate-800 opacity-75'
                          : 'bg-teal-50/50 dark:bg-teal-950/30 border-teal-200/70 dark:border-teal-800/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {notif.type === 'account_approved' && (
                            <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                          )}
                          {notif.type === 'professional_registered' && (
                            <ShieldAlert size={14} className="text-amber-600 shrink-0" />
                          )}
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {notif.title}
                          </p>
                        </div>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums shrink-0">
                          {new Date(notif.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {notif.message}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          {theme === 'dark' ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} />}
        </button>

        <div className="h-6 w-px bg-slate-200 dark:bg-slate-800 mx-1 hidden sm:block" />

        {/* Profile */}
        <Link
          to="/onboarding"
          className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Account settings"
        >
          {userProfile.photoURL ? (
            <img
              src={userProfile.photoURL}
              alt={userProfile.displayName || 'Profile'}
              className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center border border-slate-200 dark:border-slate-700">
              <User size={15} />
            </div>
          )}
          <div className="hidden xl:block text-left leading-tight">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap max-w-[140px] truncate">
              {userProfile.displayName || 'Account'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize whitespace-nowrap">
              {userProfile.status === 'pending' ? 'Pending review' : userProfile.role}
            </p>
          </div>
          <Settings size={14} className="text-slate-400 hidden xl:block" />
        </Link>

        {/* Sign Out */}
        <button
          onClick={async () => {
            await logout();
            navigate('/login');
          }}
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
