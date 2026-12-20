import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Clock,
  Calendar,
  ShieldCheck,
  ScanLine,
  TestTube2,
  Building2,
  Store,
  QrCode,
  Users,
  Video,
  Package,
  Truck,
  ClipboardList,
  PhoneCall,
  Stethoscope,
  Settings,
  X,
  Palette,
  Activity,
} from 'lucide-react';
import Header from './Header';
import PharmasaarLogo from './PharmasaarLogo';
import ThemeShowcaseModal from './ThemeShowcaseModal';
import ErrorButton from './ErrorButton';
import { useAuth } from '../contexts/AuthContext';

interface LayoutProps {
  children: React.ReactNode;
}

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

export default function Layout({ children }: LayoutProps) {
  const { userProfile, updateUserProfile, isDemoSession } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const isDev = typeof window !== 'undefined' && window.location.hostname === 'localhost';

  const role = userProfile?.role || 'patient';

  const primaryNav: NavItem[] = (() => {
    if (role === 'doctor') {
      return [
        { label: 'Overview', to: '/', icon: LayoutDashboard },
        { label: 'Clinical Panel', to: '/doctor-panel', icon: Stethoscope },
        { label: 'Telemedicine', to: '/telemedicine', icon: Video },
        { label: 'Safety Engine', to: '/safety-engine', icon: ShieldCheck },
        { label: 'Label Scanner', to: '/scanner', icon: ScanLine },
        { label: 'Diagnostics', to: '/labs', icon: TestTube2 },
      ];
    }
    if (role === 'pharmacist') {
      return [
        { label: 'Overview', to: '/', icon: LayoutDashboard },
        { label: 'Rx Queue', to: '/prescription-queue', icon: ClipboardList },
        { label: 'Inventory', to: '/inventory', icon: Package },
        { label: 'Procurement', to: '/procurement', icon: Truck },
        { label: 'Safety Engine', to: '/safety-engine', icon: ShieldCheck },
        { label: 'Label Scanner', to: '/scanner', icon: ScanLine },
      ];
    }
    if (role === 'admin') {
      return [
        { label: 'Overview', to: '/', icon: LayoutDashboard },
        { label: 'Rx Queue', to: '/prescription-queue', icon: ClipboardList },
        { label: 'Inventory', to: '/inventory', icon: Package },
        { label: 'Safety Engine', to: '/safety-engine', icon: ShieldCheck },
        { label: 'Diagnostics', to: '/labs', icon: TestTube2 },
        { label: 'Emergency', to: '/emergency', icon: PhoneCall },
      ];
    }
    return [
      { label: 'Overview', to: '/', icon: LayoutDashboard },
      { label: 'Prescriptions', to: '/prescriptions', icon: FileText },
      { label: 'Medications', to: '/medications', icon: Clock },
      { label: 'Appointments', to: '/appointments', icon: Calendar },
      { label: 'Safety Engine', to: '/safety-engine', icon: ShieldCheck },
      { label: 'Symptom Check', to: '/symptom-checker', icon: Activity },
    ];
  })();

  const directoryNav: NavItem[] =
    role === 'pharmacist'
      ? [{ label: 'Settings', to: '/onboarding', icon: Settings }]
      : [
          { label: 'Label Scanner', to: '/scanner', icon: ScanLine },
          { label: 'Lab Hub', to: '/labs', icon: TestTube2 },
          { label: 'Hospitals', to: '/hospitals', icon: Building2 },
          { label: 'Pharmacies', to: '/pharmacies', icon: Store },
          { label: 'Health Passport', to: '/health-passport', icon: QrCode },
          { label: 'Family Link', to: '/family-link', icon: Users },
        ];

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#111a2c] border-r border-slate-200 dark:border-slate-800">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <Link
          to="/"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-3 min-w-0"
        >
          <PharmasaarLogo size="sm" allowZoom={false} />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap truncate">
            PharmaSaar
          </span>
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close navigation"
        >
          <X size={18} />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Main navigation">
        <div>
          <p className="px-3 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Workspace
          </p>
          <ul className="space-y-0.5">
            {primaryNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon
                      size={17}
                      className={active ? 'text-teal-600 dark:text-teal-400 shrink-0' : 'text-slate-400 dark:text-slate-500 shrink-0'}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <p className="px-3 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Services
          </p>
          <ul className="space-y-0.5">
            {directoryNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon
                      size={17}
                      className={active ? 'text-teal-600 dark:text-teal-400 shrink-0' : 'text-slate-400 dark:text-slate-500 shrink-0'}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Sidebar Footer: Role Switcher & Utilities */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
        {(role === 'admin' || isDev || isDemoSession) && (
          <div className="space-y-1.5">
            <p className="px-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Active role
            </p>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
              {(['patient', 'doctor', 'pharmacist', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    updateUserProfile({ role: r });
                    navigate('/');
                    setSidebarOpen(false);
                  }}
                  className={`px-2 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                    role === r
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <button
            onClick={() => setIsThemeModalOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <Palette size={15} className="text-slate-400 shrink-0" />
            <span>Appearance</span>
          </button>

          {(role === 'admin' || isDev) && (
            <ErrorButton className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer" />
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f8f9] dark:bg-[#0b1220] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10 shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <Header onOpenMenu={() => setSidebarOpen(true)} />
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
      </div>

      <ThemeShowcaseModal isOpen={isThemeModalOpen} onClose={() => setIsThemeModalOpen(false)} />
    </div>
  );
}
