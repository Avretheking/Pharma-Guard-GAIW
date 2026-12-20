import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Pill, Shield, ZoomIn, X } from 'lucide-react';
import officialLogo from '../assets/images/pharmasaar_official_logo_1785739826240.jpg';

interface PharmasaarLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  allowZoom?: boolean;
}

export default function PharmasaarLogo({ 
  className = '', 
  size = 'md', 
  showText = false,
  allowZoom = true
}: PharmasaarLogoProps) {
  const [imgError, setImgError] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);

  const dimensions = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12',
    lg: 'w-20 h-20 sm:w-24 sm:h-24',
    xl: 'w-28 h-28 sm:w-36 sm:h-36',
  }[size];

  const iconSizes = {
    sm: 18,
    md: 24,
    lg: 38,
    xl: 56,
  }[size];

  return (
    <>
      <div className={`flex items-center gap-2.5 ${className}`}>
        <div
          onClick={() => allowZoom && setIsZoomed(true)}
          className={`${dimensions} rounded-lg overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xs p-0.5 flex items-center justify-center shrink-0 relative group ${allowZoom ? 'cursor-pointer hover:border-teal-500 dark:hover:border-teal-400 transition-colors' : ''}`}
          title={allowZoom ? "Click to enlarge logo" : undefined}
        >
          {!imgError ? (
            <img
              src={officialLogo || "/logo.png"}
              alt="PHARMASAAR Logo"
              onError={() => setImgError(true)}
              className="w-full h-full object-contain rounded-md transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full bg-teal-700 dark:bg-teal-600 rounded-md flex items-center justify-center text-white relative">
              <Pill size={iconSizes} className="text-white" />
              <Shield size={Math.round(iconSizes * 0.55)} className="text-teal-200 absolute bottom-0.5 right-0.5" />
            </div>
          )}

          {allowZoom && (
            <div className="absolute inset-0 bg-slate-950/35 opacity-0 group-hover:opacity-100 transition-opacity rounded-md flex items-center justify-center text-white">
              <ZoomIn size={16} className="text-white" />
            </div>
          )}
        </div>

        {showText && (
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
              PHARMASAAR
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-tight mt-0.5">
              AI Drug Safety & Clinical EHR
            </p>
          </div>
        )}
      </div>

      {/* Magnified Logo Lightbox Modal */}
      {isZoomed && createPortal(
        <div className="fixed inset-0 z-[100000] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 shadow-2xl flex flex-col items-center text-center">
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              aria-label="Close expanded logo"
              className="absolute top-3.5 right-3.5 p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
            <div className="w-56 h-56 sm:w-72 sm:h-72 max-w-full bg-white rounded-xl p-4 border border-slate-200 shadow-xs mb-4 overflow-hidden flex items-center justify-center">
              <img src={officialLogo || "/logo.png"} alt="PHARMASAAR Expanded Logo" className="w-full h-full object-contain rounded-lg" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white tracking-tight">PHARMASAAR Emblem</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Integrated Drug Safety & Clinical Engine</p>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
