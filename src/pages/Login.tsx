import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import {
  ShieldCheck,
  User,
  Stethoscope,
  Store,
  ChevronRight,
  ExternalLink,
  AlertCircle,
  Copy,
  Check,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import PharmasaarLogo from '../components/PharmasaarLogo';

export default function Login() {
  const { currentUser, loginWithGoogle, loginAsDemoRole, loading } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<{ code: string; message: string; domain?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const currentHostname = typeof window !== 'undefined' ? window.location.hostname : '';

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f6f8f9] dark:bg-[#0b1220] p-4">
        <Loader2 className="w-7 h-7 text-teal-600 animate-spin mb-3" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Checking session…</p>
      </div>
    );
  }

  if (currentUser) {
    return <Navigate to="/" replace />;
  }

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      console.error('[Login] Google SSO failure:', err);
      const errorCode = err?.code || 'unknown';
      let friendlyMessage = err?.message || 'Unable to complete Google Sign-In.';

      if (errorCode === 'auth/unauthorized-domain') {
        friendlyMessage = `This domain (${currentHostname}) is not yet authorized in your Firebase Authentication settings.`;
      } else if (errorCode === 'auth/popup-blocked') {
        friendlyMessage = 'The Google sign-in popup was blocked by your browser or the preview frame.';
      } else if (errorCode === 'auth/popup-closed-by-user') {
        friendlyMessage = 'Sign-in was cancelled before completion.';
      } else if (errorCode === 'auth/cancelled-popup-request') {
        friendlyMessage = 'A sign-in request is already in progress.';
      }

      setAuthError({
        code: errorCode,
        message: friendlyMessage,
        domain: currentHostname,
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  const copyDomain = () => {
    if (typeof navigator !== 'undefined' && currentHostname) {
      navigator.clipboard.writeText(currentHostname);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const openInNewTab = () => {
    if (typeof window !== 'undefined') {
      window.open(window.location.href, '_blank', 'noopener,noreferrer');
    }
  };

  const portals = [
    {
      id: 'patient' as const,
      title: 'Patient Portal',
      desc: 'Review prescriptions, medication schedules, safety checks, and upcoming appointments.',
      buttonLabel: 'Open Patient Portal',
      icon: User,
      iconStyle: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300',
    },
    {
      id: 'doctor' as const,
      title: 'Clinical Workspace',
      desc: 'Access patient records, send e-prescriptions, and run video consultations.',
      buttonLabel: 'Open Clinical Workspace',
      icon: Stethoscope,
      iconStyle: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300',
    },
    {
      id: 'pharmacist' as const,
      title: 'Pharmacy Console',
      desc: 'Manage inventory batches, review e-prescriptions, and handle dispensing.',
      buttonLabel: 'Open Pharmacy Console',
      icon: Store,
      iconStyle: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300',
    },
  ];

  return (
    <div className="min-h-screen bg-[#f6f8f9] dark:bg-[#0b1220] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean single-row top bar */}
      <header className="h-16 px-6 lg:px-10 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111a2c]">
        <div className="flex items-center gap-3">
          <PharmasaarLogo size="sm" allowZoom={false} />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            PharmaSaar
          </span>
        </div>

        <div className="flex items-center gap-4">
          {isInIframe && (
            <button
              onClick={openInNewTab}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <span>Open in full tab</span>
              <ExternalLink size={14} />
            </button>
          )}
          <button
            id="quick-admin-login-btn"
            onClick={() => loginAsDemoRole('admin')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ShieldCheck size={15} className="text-teal-600 dark:text-teal-400" />
            <span>Admin access</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 lg:px-10 py-12 lg:py-20 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left column: Value proposition + SSO */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-4">
              <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
                Clinical Medication Platform
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1]">
                Connected care for safer prescribing
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
                One workspace connecting patients, physicians, and pharmacies for e-prescriptions, drug interaction checks, and inventory tracking.
              </p>
            </div>

            {/* Auth Error Banner */}
            {authError && (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl text-left">
                <div className="flex items-start gap-3">
                  <AlertCircle size={18} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-2.5">
                    <p className="text-sm font-medium text-rose-900 dark:text-rose-200">
                      {authError.message}
                    </p>
                    {authError.code === 'auth/unauthorized-domain' && (
                      <div className="text-xs text-rose-800 dark:text-rose-300 space-y-2 bg-white/80 dark:bg-slate-900/60 p-3 rounded-lg border border-rose-200 dark:border-rose-800">
                        <p className="font-medium">
                          Add this domain under Firebase Console → Authentication → Settings → Authorized domains:
                        </p>
                        <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-slate-100">
                          <span className="truncate">{currentHostname}</span>
                          <button
                            onClick={copyDomain}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline shrink-0 cursor-pointer"
                          >
                            {copied ? <Check size={13} /> : <Copy size={13} />}
                            <span>{copied ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                    {authError.code === 'auth/popup-blocked' && (
                      <button
                        onClick={openInNewTab}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
                      >
                        <span>Open in new window</span>
                        <ExternalLink size={12} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="pt-2 space-y-3 max-w-sm">
              <button
                id="google-login-button"
                onClick={handleGoogleLogin}
                disabled={isSigningIn}
                className="w-full h-12 px-5 bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-between disabled:opacity-70 cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <span className="w-6 h-6 bg-white rounded flex items-center justify-center">
                    {isSigningIn ? (
                      <Loader2 size={14} className="text-slate-900 animate-spin" />
                    ) : (
                      <img
                        src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                        alt="Google"
                        className="w-4 h-4"
                      />
                    )}
                  </span>
                  <span>{isSigningIn ? 'Signing in…' : 'Continue with Google'}</span>
                </span>
                <ChevronRight size={16} className="opacity-70" />
              </button>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Or explore any role workspace directly using the options on the right.
              </p>
            </div>
          </div>

          {/* Right column: Portal cards */}
          <div className="lg:col-span-7 space-y-3">
            {portals.map((portal) => {
              const Icon = portal.icon;
              return (
                <div
                  key={portal.id}
                  className="bg-white dark:bg-[#111a2c] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                >
                  <div className="flex items-start gap-4">
                    <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${portal.iconStyle}`}>
                      <Icon size={20} />
                    </div>
                    <div className="space-y-1">
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                        {portal.title}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
                        {portal.desc}
                      </p>
                    </div>
                  </div>

                  <button
                    id={`launch-${portal.id}-btn`}
                    onClick={() => loginAsDemoRole(portal.id)}
                    className="sm:shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>{portal.buttonLabel}</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      <footer className="py-5 px-6 lg:px-10 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>© {new Date().getFullYear()} PharmaSaar</span>
        <span>Integrated Drug Safety &amp; Clinical EHR</span>
      </footer>
    </div>
  );
}
