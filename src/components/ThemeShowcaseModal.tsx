import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Palette, Sparkles, Check, X, Eye, Monitor, Moon, Sun, Layers, Shield, Zap, CheckCircle2, ZoomIn } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface ThemePreset {
  id: string;
  name: string;
  category: 'Dark' | 'Light';
  description: string;
  badge: string;
  primaryBg: string;
  cardBg: string;
  accentColor: string;
  accentText: string;
  textColor: string;
  previewImg: string;
  features: string[];
}

const THEMES: ThemePreset[] = [
  {
    id: 'midnight-sapphire',
    name: 'Midnight Sapphire & Teal',
    category: 'Dark',
    description: 'High-contrast medical dark theme featuring deep sapphire navy, electric teal highlights, and silver glassmorphic borders.',
    badge: 'Current Default',
    primaryBg: '#070e20',
    cardBg: '#0f1c3d',
    accentColor: '#14b8a6',
    accentText: 'text-teal-400',
    textColor: '#f8fafc',
    previewImg: '/theme-previews/sapphire.jpg',
    features: ['Eye-safe nighttime clinical view', 'High contrast WCAG AAA accessibility', 'Electric teal status indicators']
  },
  {
    id: 'emerald-biotech',
    name: 'Emerald & Obsidian Biotech',
    category: 'Dark',
    description: 'Cyber-biotech dark theme with matte obsidian charcoal background, vibrant neon emerald buttons, and mint diagnostic cards.',
    badge: 'Option 1',
    primaryBg: '#0b0f19',
    cardBg: '#111827',
    accentColor: '#10b981',
    accentText: 'text-emerald-400',
    textColor: '#f3f4f6',
    previewImg: '/theme-previews/emerald.jpg',
    features: ['Cyberpunk biotech aesthetic', 'High visibility neon data badges', 'Ultra-dense data layout']
  },
  {
    id: 'swiss-clinical',
    name: 'Modern Swiss Clinical',
    category: 'Light',
    description: 'Pristine light theme with warm white canvas, deep royal blue headings, mint green status pills, and generous negative space.',
    badge: 'Option 2',
    primaryBg: '#f8fafc',
    cardBg: '#ffffff',
    accentColor: '#1e3a8a',
    accentText: 'text-blue-900',
    textColor: '#0f172a',
    previewImg: '/theme-previews/swiss.jpg',
    features: ['Clinical hospital grade clarity', 'Deep royal blue typographic hierarchy', 'Crisp high-legibility light cards']
  },
  {
    id: 'sand-sage',
    name: 'Warm Sand & Sage Healing',
    category: 'Light',
    description: 'Calming holistic healthcare layout with soft cream sand canvas, forest sage headers, and warm terra-cotta action buttons.',
    badge: 'Option 3',
    primaryBg: '#fbf9f5',
    cardBg: '#ffffff',
    accentColor: '#2d5a27',
    accentText: 'text-emerald-900',
    textColor: '#1c1917',
    previewImg: '/theme-previews/swiss.jpg',
    features: ['Soothing holistic palette', 'Soft warm neutral background', 'Reduced eye strain in daylight']
  }
];

interface ThemeShowcaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ThemeShowcaseModal({ isOpen, onClose }: ThemeShowcaseModalProps) {
  const { theme, toggleTheme } = useTheme();
  const [selectedThemeId, setSelectedThemeId] = useState<string>('midnight-sapphire');
  const [previewImageZoom, setPreviewImageZoom] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'gallery' | 'interactive'>('gallery');
  const [appliedToast, setAppliedToast] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentPreset = THEMES.find(t => t.id === selectedThemeId) || THEMES[0];

  const handleApplyTheme = () => {
    if (currentPreset.category === 'Dark' && theme === 'light') {
      toggleTheme();
    } else if (currentPreset.category === 'Light' && theme === 'dark') {
      toggleTheme();
    }
    setAppliedToast(`Applied "${currentPreset.name}" mode!`);
    setTimeout(() => {
      setAppliedToast(null);
      onClose();
    }, 1200);
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-lg animate-in fade-in overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-slate-900 border-2 border-slate-700/80 rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]">
        
        {/* Toast Notification */}
        {appliedToast && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[100000] bg-teal-400 text-slate-950 font-black text-xs uppercase tracking-wider px-6 py-3 rounded-full shadow-2xl flex items-center gap-2 border border-teal-200 animate-bounce">
            <CheckCircle2 size={18} /> {appliedToast}
          </div>
        )}

        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between p-5 md:p-6 border-b border-slate-800 bg-slate-950/80 gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-teal-500/20 text-teal-400 rounded-2xl border border-teal-500/40">
              <Palette size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 bg-teal-500/20 text-teal-300 rounded-full border border-teal-500/30">
                  Visual Theme Studio
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Design Concepts</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black italic uppercase text-white tracking-tight">
                PHARMASAAR Design Concepts
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Gallery / Interactive Toggle */}
            <div className="flex bg-slate-800/90 p-1 rounded-xl border border-slate-700">
              <button
                onClick={() => setActiveTab('gallery')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                  activeTab === 'gallery' ? 'bg-teal-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers size={14} /> Mockup Gallery
              </button>
              <button
                onClick={() => setActiveTab('interactive')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                  activeTab === 'interactive' ? 'bg-teal-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Zap size={14} /> Interactive UI Test
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="p-5 md:p-8 overflow-y-auto flex-1 space-y-8">
          
          {/* Theme Selector Cards Grid */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-2">
              <Sparkles size={14} className="text-amber-400" /> Select A Visual Theme Concept to Preview:
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {THEMES.map((preset) => {
                const isSelected = selectedThemeId === preset.id;
                return (
                  <div
                    key={preset.id}
                    onClick={() => setSelectedThemeId(preset.id)}
                    className={`relative p-5 rounded-2xl border-2 transition-all cursor-pointer group flex flex-col justify-between ${
                      isSelected
                        ? 'border-teal-400 bg-slate-800/90 shadow-xl shadow-teal-500/10 scale-[1.02]'
                        : 'border-slate-800 bg-slate-950/40 hover:border-slate-700 hover:bg-slate-800/50'
                    }`}
                  >
                    <div>
                      {/* Color Palette Pill Preview */}
                      <div className="flex items-center justify-between mb-3">
                        <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                          preset.category === 'Dark'
                            ? 'bg-indigo-950 text-indigo-300 border-indigo-800'
                            : 'bg-amber-950/60 text-amber-300 border-amber-800'
                        }`}>
                          {preset.category} Mode
                        </span>

                        <div className="flex items-center gap-1.5">
                          <div className="w-4 h-4 rounded-full border border-white/20 shadow-inner" style={{ backgroundColor: preset.primaryBg }} title="Primary Canvas" />
                          <div className="w-4 h-4 rounded-full border border-white/20 shadow-inner" style={{ backgroundColor: preset.cardBg }} title="Card Background" />
                          <div className="w-4 h-4 rounded-full border border-white/20 shadow-inner" style={{ backgroundColor: preset.accentColor }} title="Accent Color" />
                        </div>
                      </div>

                      <h4 className="text-sm font-black text-white group-hover:text-teal-300 transition-colors">
                        {preset.name}
                      </h4>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                        {preset.description}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold text-slate-500 uppercase">{preset.badge}</span>
                      {isSelected && (
                        <span className="flex items-center gap-1 text-[10px] font-black text-teal-400 uppercase">
                          <Check size={12} /> Active
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Theme Preview Detail */}
          {activeTab === 'gallery' ? (
            <div className="bg-slate-950/90 rounded-3xl p-6 border-2 border-slate-800 space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 bg-teal-500/20 text-teal-300 text-[10px] font-black uppercase tracking-wider rounded-lg border border-teal-500/30">
                      Mockup Concept Preview
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-300">{currentPreset.name}</span>
                  </div>
                  <h4 className="text-lg font-black text-white mt-1">High-Definition Visual Design Example</h4>
                </div>

                <button
                  onClick={() => setPreviewImageZoom(currentPreset.previewImg)}
                  className="px-4 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-2 shadow-lg"
                >
                  <ZoomIn size={16} /> Enlarge Preview Image
                </button>
              </div>

              {/* Mockup Showcase Banner */}
              <div 
                onClick={() => setPreviewImageZoom(currentPreset.previewImg)}
                className="relative rounded-2xl overflow-hidden border-2 border-teal-500/30 bg-slate-950 p-2 group cursor-pointer shadow-2xl flex items-center justify-center min-h-[320px] max-h-[480px]"
              >
                <img
                  src={currentPreset.previewImg}
                  alt={currentPreset.name}
                  className="max-h-[440px] w-full object-contain rounded-xl group-hover:scale-[1.02] transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-xs">
                  <span className="text-xs font-black uppercase tracking-widest text-slate-950 flex items-center gap-2 bg-teal-400 px-6 py-3 rounded-2xl shadow-2xl">
                    <ZoomIn size={18} /> Click to View Full Screen
                  </span>
                </div>
              </div>

              {/* Theme Feature Highlights */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                {currentPreset.features.map((feat, idx) => (
                  <div key={idx} className="p-4 bg-slate-900/80 rounded-xl border border-slate-800 flex items-center gap-3">
                    <div className="p-2 bg-teal-500/10 text-teal-400 rounded-lg">
                      <Shield size={16} />
                    </div>
                    <span className="text-xs font-bold text-slate-300">{feat}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Interactive Live Test Drive Canvas */
            <div className="rounded-3xl p-6 space-y-6 border border-slate-800 transition-colors shadow-2xl" style={{ backgroundColor: currentPreset.primaryBg, color: currentPreset.textColor }}>
              <div className="flex justify-between items-center border-b border-white/10 pb-4">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 bg-teal-500/20 text-teal-300 rounded-lg">
                    Interactive UI Component Test Drive
                  </span>
                  <h4 className="text-lg font-black mt-2" style={{ color: currentPreset.textColor }}>
                    Live Preview: {currentPreset.name}
                  </h4>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-mono font-bold text-slate-400">Live Render</span>
                </div>
              </div>

              {/* Sample UI Cards Side by Side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Sample Card 1: Patient Drug Safety Monitor */}
                <div className="p-6 rounded-2xl border transition-all shadow-lg space-y-4" style={{ backgroundColor: currentPreset.cardBg, borderColor: 'rgba(255,255,255,0.1)' }}>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded bg-teal-500/20 text-teal-400">
                      Drug Interaction Check
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-400">Amoxicillin 500mg</span>
                  </div>

                  <h5 className="text-base font-black">Mupirocin Ointment 2% w/w</h5>
                  <p className="text-xs opacity-80 leading-relaxed">
                    Topical antibacterial ointment prescribed for localized staphylococcal skin infections. Safe to apply 2-3 times daily.
                  </p>

                  <div className="p-3 rounded-xl border flex items-center justify-between" style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }}>
                    <span className="text-xs font-bold">Safe with Current EHR Profile</span>
                    <Check size={16} className="text-emerald-400" />
                  </div>

                  <button 
                    className="w-full py-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all shadow-md"
                    style={{ backgroundColor: currentPreset.accentColor, color: '#ffffff' }}
                  >
                    Confirm Dose Schedule
                  </button>
                </div>

                {/* Sample Card 2: Lab OCR Report Summary */}
                <div className="p-6 rounded-2xl border transition-all shadow-lg space-y-4" style={{ backgroundColor: currentPreset.cardBg, borderColor: 'rgba(255,255,255,0.1)' }}>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded bg-indigo-500/20 text-indigo-400">
                      NABL Certified Diagnostic
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-400">Lab OCR</span>
                  </div>

                  <h5 className="text-base font-black">Metabolic & Blood Panel</h5>
                  
                  <div className="space-y-2 text-xs font-medium">
                    <div className="flex justify-between p-2 rounded bg-black/20">
                      <span>HbA1c (Glycated Hb)</span>
                      <span className="font-bold text-amber-400">6.8 % (High)</span>
                    </div>
                    <div className="flex justify-between p-2 rounded bg-black/20">
                      <span>Serum Creatinine</span>
                      <span className="font-bold text-emerald-400">0.9 mg/dL (Normal)</span>
                    </div>
                  </div>

                  <button 
                    className="w-full py-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all border border-white/20 hover:bg-white/10"
                  >
                    Export Health Passport PDF
                  </button>
                </div>

              </div>
            </div>
          )}

        </div>

        {/* Modal Footer / Actions */}
        <div className="p-5 md:p-6 border-t border-slate-800 bg-slate-950/80 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Monitor size={16} className="text-teal-400" />
            <span>Currently previewing: <strong className="text-white">{currentPreset.name}</strong></span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              onClick={onClose}
              className="flex-1 sm:flex-none px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-black text-xs uppercase tracking-wider rounded-xl transition-all"
            >
              Keep Existing Layout
            </button>

            <button
              onClick={handleApplyTheme}
              className="flex-1 sm:flex-none px-8 py-3 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <Check size={16} /> Apply {currentPreset.name}
            </button>
          </div>
        </div>

      </div>

      {/* Full Resolution Zoom Modal */}
      {previewImageZoom && (
        <div className="fixed inset-0 z-[100001] bg-slate-950/95 flex items-center justify-center p-4 animate-in fade-in">
          <div className="relative max-w-6xl w-full max-h-[95vh] flex flex-col items-center justify-center">
            <button
              onClick={() => setPreviewImageZoom(null)}
              className="absolute -top-12 right-0 px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-widest rounded-xl shadow-2xl flex items-center gap-2 border border-rose-400 cursor-pointer z-50"
            >
              <X size={18} /> Close Fullscreen Preview
            </button>
            <img
              src={previewImageZoom}
              alt="Full Resolution Mockup"
              className="max-h-[85vh] w-auto object-contain rounded-2xl shadow-2xl border-2 border-teal-500/60 p-1 bg-slate-900"
            />
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}

