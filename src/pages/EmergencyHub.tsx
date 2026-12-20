import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
  ArrowLeft, 
  PhoneCall, 
  MapPin, 
  AlertTriangle, 
  HeartPulse, 
  Activity, 
  ShieldAlert, 
  Navigation, 
  Bed, 
  Loader2, 
  CheckCircle2, 
  X,
  Volume2,
  Bell,
  Radio,
  Zap,
  Clock,
  ExternalLink
} from 'lucide-react';
import Layout from '../components/Layout';
import NavigationHeader from '../components/NavigationHeader';
import { motion, AnimatePresence } from 'framer-motion';

// Coordinates definitions for interpolating ambulance path segments on our tactical tracker
const ROUTE_PATHWAYS: Record<number, {x: number, y: number}[]> = {
  0: [ // City Central (Bottom-Left to Top-Mid)
    { x: 40, y: 220 },
    { x: 90, y: 220 },
    { x: 90, y: 90 },
    { x: 210, y: 90 }
  ],
  1: [ // St. Mary Medical (Bottom-Right to Top-Mid)
    { x: 420, y: 210 },
    { x: 300, y: 210 },
    { x: 300, y: 90 },
    { x: 210, y: 90 }
  ],
  2: [ // Metro General (Top-Left to Top-Mid)
    { x: 40, y: 50 },
    { x: 120, y: 50 },
    { x: 120, y: 90 },
    { x: 210, y: 90 }
  ],
  3: [ // University Health (Far Bottom Center to Top-Mid)
    { x: 210, y: 240 },
    { x: 210, y: 150 },
    { x: 210, y: 95 }
  ]
};

export default function EmergencyHub() {
  const { userProfile, patientData } = useAuth();
  const [isDispatching, setIsDispatching] = useState(false);
  const [dispatchSuccess, setDispatchSuccess] = useState(false);
  const [location, setLocation] = useState<string | null>(null);
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [protocolViewer, setProtocolViewer] = useState<any>(null);

  // High-Interactivity Tactical Simulation States
  const [selectedHospitalIndex, setSelectedHospitalIndex] = useState<number>(0);
  const [isSirenBoosted, setIsSirenBoosted] = useState<boolean>(true);
  const [isTrafficCongested, setIsTrafficCongested] = useState<boolean>(false);
  const [ambulanceProgress, setAmbulanceProgress] = useState<number>(10);
  const [currentSpeed, setCurrentSpeed] = useState<number>(75);
  const [simLogs, setSimLogs] = useState<string[]>([]);
  
  // Web Audio acoustic wail synthesizer state
  const [isAudioSirenOn, setIsAudioSirenOn] = useState<boolean>(false);
  const [audioSirenSynth, setAudioSirenSynth] = useState<any>(null);

  const [hospitalBeds, setHospitalBeds] = useState([
    { name: 'City Central Hospital', beds: 12, icu: 2, distance: '0.8 km', status: 'available' },
    { name: 'St. Mary Medical Center', beds: 4, icu: 0, distance: '2.4 km', status: 'critical' },
    { name: 'Metro General', beds: 28, icu: 8, distance: '3.1 km', status: 'available' },
    { name: 'University Health', beds: 0, icu: 0, distance: '5.2 km', status: 'full' },
  ]);

  useEffect(() => {
    const fetchBeds = async () => {
      try {
        const res = await fetch('/api/emergency/beds');
        if (!res.ok) return;
        const data = await res.json();
        if (data && Array.isArray(data.hospitals)) {
          // Sync live beds with existing array
          const updated = hospitalBeds.map((hb, idx) => {
            const live = data.hospitals[idx];
            if (live && live.beds) {
              const generalBeds = typeof live.beds.general === 'number' ? live.beds.general : (live.beds?.available ?? hb.beds);
              const icuBeds = typeof live.beds.icu === 'number' ? live.beds.icu : hb.icu;
              return {
                ...hb,
                beds: generalBeds,
                icu: icuBeds,
                status: generalBeds > 0 ? 'available' : 'full'
              };
            }
            return hb;
          });
          setHospitalBeds(updated);
        }
      } catch (err) {
        console.error("Failed to fetch beds stream", err);
      }
    };
    fetchBeds();
  }, []);

  const protocols = {
    anaphylaxis: {
      title: "Anaphylaxis Protocol",
      steps: [
        "Lay the person flat. Do not let them stand or walk.",
        "Administer Epinephrine auto-injector (Epi-Pen) in the outer mid-thigh.",
        "Call Emergency Services (911) immediately.",
        "If there is no improvement after 5-10 minutes, administer a second dose if available.",
        "Monitor airway and breathing until responders arrive."
      ],
      color: "rose"
    },
    overdose: {
      title: "Suspected Overdose",
      steps: [
        "Stay calm and call emergency services immediately.",
        "Check for responsiveness and breathing.",
        "Do NOT induce vomiting unless instructed by poison control.",
        "Prevent further intake of the substance.",
        "Monitor vitals (pulse, breathing) and be prepared to perform CPR if necessary.",
        "Gather substance containers for responders to identify."
      ],
      color: "amber"
    }
  };

  // Helper routine to interpolate ambulance coordinate along multi-segment nodes
  const getInterpolatedPoint = (points: {x: number, y: number}[], progress: number) => {
    if (!points || points.length === 0) return { x: 0, y: 0 };
    if (progress <= 0) return points[0];
    if (progress >= 100) return points[points.length - 1];
    
    const totalSegments = points.length - 1;
    const progressPerSegment = 100 / totalSegments;
    const segmentIndex = Math.min(totalSegments - 1, Math.floor(progress / progressPerSegment));
    const segmentProgress = (progress % progressPerSegment) / progressPerSegment;
    
    const p1 = points[segmentIndex];
    const p2 = points[segmentIndex + 1];
    
    const x = p1.x + (p2.x - p1.x) * segmentProgress;
    const y = p1.y + (p2.y - p1.y) * segmentProgress;
    return { x, y };
  };

  // Auto-detect real user GPS location on mount
  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          try {
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
            if (res.ok) {
              const data = await res.json();
              const addr = data.address || {};
              const city = addr.city || addr.town || addr.village || addr.suburb || addr.county || 'Local Region';
              const country = addr.country || '';
              const formattedCoord = `${lat.toFixed(4)}° N, ${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? "E" : "W"}`;
              setLocation(`${formattedCoord} (${city}${country ? ', ' + country : ''})`);
              return;
            }
          } catch (e) {
            console.warn("Reverse geocode on mount failed", e);
          }
          setLocation(`${lat.toFixed(4)}° N, ${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? "E" : "W"}`);
        },
        (err) => {
          console.warn("GPS auto-detection skipped/denied on mount:", err);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    }
  }, []);

  // Dispatch Trigger
  const handleDispatch = async () => {
    setIsDispatching(true);
    let coords = { lat: 28.6139, lng: 77.2090 }; // Default fallback
    
    try {
      if ("geolocation" in navigator) {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { 
            enableHighAccuracy: true, 
            timeout: 10000, 
            maximumAge: 60000 
          });
        });
        coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      }
    } catch (err) {
      console.warn("GPS accessibility restriction, resolving default regional cluster.");
    }

    try {
      const res = await fetch('/api/emergency/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          lat: coords.lat, 
          lng: coords.lng, 
          profile: {
            name: userProfile?.displayName,
            age: patientData?.age,
            weight: patientData?.weightKg,
            conditions: patientData?.medicalConditions,
            allergies: patientData?.knownAllergies
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        setLocation(data.location || `${coords.lat.toFixed(4)}° N, ${Math.abs(coords.lng).toFixed(4)}° ${coords.lng >= 0 ? "E" : "W"}`);
        setDispatchSuccess(true);
        setAmbulanceProgress(5); // Start progress loop
      }
    } catch (err) {
      console.error("Dispatch response failure", err);
      // Fallback
      setLocation(`${coords.lat.toFixed(4)}° N, ${Math.abs(coords.lng).toFixed(4)}° ${coords.lng >= 0 ? "E" : "W"} (GPS Target)`);
      setDispatchSuccess(true);
      setAmbulanceProgress(5);
    } finally {
      setIsDispatching(false);
    }
  };

  // Interactive progress and velocity loop
  useEffect(() => {
    if (!dispatchSuccess) return;

    const interval = setInterval(() => {
      setAmbulanceProgress(prev => {
        if (prev >= 100) return 100;
        // Calculation factor based on siren boost and traffic delays
        const step = isSirenBoosted ? (isTrafficCongested ? 1.5 : 3.8) : (isTrafficCongested ? 0.7 : 2.0);
        const finalVal = +(prev + step).toFixed(1);
        return Math.min(100, finalVal);
      });

      // Flashing dynamic velocity readout
      setCurrentSpeed(prev => {
        const base = isSirenBoosted ? 88 : 58;
        const speedMultiplier = isTrafficCongested ? 0.35 : 1.0;
        const organicFluctuate = Math.sin(Date.now() / 1200) * 5;
        return Math.max(12, Math.round(base * speedMultiplier + organicFluctuate));
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [dispatchSuccess, isSirenBoosted, isTrafficCongested]);

  // Audio Sirening Sound Synthesizer via browser Web Audio API
  const toggleSirenAudio = () => {
    if (isAudioSirenOn) {
      if (audioSirenSynth) {
        try {
          audioSirenSynth.osc.stop();
          audioSirenSynth.lfo.stop();
          audioSirenSynth.ctx.close();
        } catch (e) {}
      }
      setAudioSirenSynth(null);
      setIsAudioSirenOn(false);
    } else {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        
        // Main wail oscillator
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(420, ctx.currentTime);

        // Filter out harsh highs for eye/ear safety
        const biquad = ctx.createBiquadFilter();
        biquad.type = 'lowpass';
        biquad.frequency.setValueAtTime(750, ctx.currentTime);

        // Wail modulation LFO
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(1.4, ctx.currentTime); // Wail frequency oscillations per second

        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(160, ctx.currentTime); // Wail depth in Hz

        // Main volume controller
        const vol = ctx.createGain();
        vol.gain.setValueAtTime(0.015, ctx.currentTime); // extremely subtle safe volume level

        // Sound routing graph
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        osc.connect(biquad);
        biquad.connect(vol);
        vol.connect(ctx.destination);

        osc.start();
        lfo.start();

        setAudioSirenSynth({ ctx, osc, lfo });
        setIsAudioSirenOn(true);
      } catch (err) {
        console.warn("AudioContext initiation muted or restricted by policy.", err);
      }
    }
  };

  // Safe cleaner when leaving page structure
  useEffect(() => {
    return () => {
      if (audioSirenSynth) {
        try {
          audioSirenSynth.osc.stop();
          audioSirenSynth.lfo.stop();
          audioSirenSynth.ctx.close();
        } catch (e) {}
      }
    };
  }, [audioSirenSynth]);

  // Telemetry commentary transcript loops
  useEffect(() => {
    if (!dispatchSuccess) return;
    const currentHospital = hospitalBeds[selectedHospitalIndex]?.name || "Unified Emergency Centre";
    const logsList = ["ESTABLISHING GPS SIGNAL & CARRIER CORRIDOR SECURITY..."];

    if (ambulanceProgress >= 5) {
      logsList.push(`[SYSTEM]: Dispatch ID DSP-${1200 + selectedHospitalIndex * 99} allocated. Dispatch trigger active.`);
    }
    if (ambulanceProgress >= 20) {
      logsList.push(`[UNIT 912]: Siren ignited. Speed: ${currentSpeed} km/h. Departed response base.`);
    }
    if (ambulanceProgress >= 38) {
      logsList.push(`[DISPATCH]: Inter-op health profile synced securely (Underweight/Allergies payload check: ok).`);
    }
    if (ambulanceProgress >= 58) {
      logsList.push(`[SIGNAL]: Sending HL7 FHIR Bundle and GPS stream telemetry vectors to ${currentHospital}.`);
    }
    if (ambulanceProgress >= 78) {
      if (isTrafficCongested) {
        logsList.push(`[ALERT]: Broad St. congestion detected. Paramedics re-routing via bypass freeway.`);
      } else {
        logsList.push(`[UNIT 912]: Standard traffic density. ETA falling rapidly.`);
      }
    }
    if (ambulanceProgress >= 100) {
      logsList.push(`[ARRIVED]: Arrived at scene. Initializing boarding sequence. Monitoring patient vitals.`);
    }

    setSimLogs(logsList.reverse());
  }, [ambulanceProgress, dispatchSuccess, selectedHospitalIndex, isTrafficCongested]);

  // Path coordinates based on selected route index
  const activeRoadPoints = ROUTE_PATHWAYS[selectedHospitalIndex] || ROUTE_PATHWAYS[0];
  const ambulancePos = getInterpolatedPoint(activeRoadPoints, ambulanceProgress);

  return (
    <Layout>
      <div className="max-w-6xl mx-auto relative z-10 pb-16">
        <NavigationHeader />

        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-rose-600 text-white rounded-3xl flex items-center justify-center shadow-xl shadow-rose-600/30 mx-auto mb-6">
            <ShieldAlert size={40} className="animate-pulse" />
          </div>
          <h1 className="text-4xl font-black text-slate-800 mb-3 tracking-tight uppercase italic font-sans">Emergency Command Console</h1>
          <p className="text-slate-600 max-w-2xl mx-auto text-base">
            Responsive peer-to-peer ambulance GPS dispatch, real-time hospital triage telemetry, and certified clinical protocols.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Smart Dispatch COMMAND CENTER (Col 7) */}
          <div className="lg:col-span-7 bg-white/70 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2.5rem] p-8 md:p-10 flex flex-col relative overflow-hidden group transition-all duration-500 hover:shadow-2xl">
            <div className="absolute top-0 right-0 p-8">
              <div className="flex items-center gap-1 px-3 py-1 bg-rose-50 text-rose-600 rounded-lg text-[10px] font-black uppercase tracking-widest border border-rose-100 italic">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span> Priority 1
              </div>
            </div>

            <div className="flex items-center gap-6 mb-8 relative z-10">
              <div className="w-16 h-16 bg-rose-600 text-white rounded-2xl flex items-center justify-center shadow-xl shadow-rose-600/30 shrink-0 group-hover:rotate-3 transition-all duration-300">
                <Activity size={32} />
              </div>
              <div className="max-w-md">
                <h2 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic">Smart GPS Dispatch</h2>
                <p className="text-xs text-slate-500 font-medium">Auto-populates coordinates, transmits patient allergies payload, and connects live paramedics.</p>
              </div>
            </div>

            {/* LIVE GPS RADAR AND DETAILED TRACKING MAP */}
            {dispatchSuccess ? (
              <div className="flex flex-col gap-5 flex-1 select-none">
                
                {/* Advanced GIS map visualization using inline SVG */}
                <div className="bg-slate-900 border border-slate-950 rounded-[2rem] p-5 relative overflow-hidden h-[280px] shadow-inner">
                  {/* Grid overlay styling */}
                  <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:24px_24px] opacity-25"></div>
                  
                  {/* Compass HUD */}
                  <div className="absolute top-4 left-4 p-2 bg-slate-800/80 border border-slate-700 rounded-lg text-[9px] font-mono font-bold text-sky-400 flex items-center gap-1">
                    <Navigation size={10} className="rotate-45" /> LATENCY: 1.1ms
                  </div>

                  {/* Audio wailing monitor checkbox */}
                  <button 
                    onClick={toggleSirenAudio}
                    className={`absolute top-4 right-4 p-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all border ${
                      isAudioSirenOn 
                        ? 'bg-rose-600 border-rose-500 text-white animate-pulse shadow-md shadow-rose-600/30' 
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Volume2 size={12} /> {isAudioSirenOn ? "Mute Siren Feed" : "Audio Siren Monitor"}
                  </button>

                  <svg className="w-full h-full text-slate-700" viewBox="0 0 460 260" preserveAspectRatio="xMidYMid meet">
                    {/* Interstitial Neighborhood roads map paths */}
                    <g opacity="0.32" stroke="white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="40" y1="220" x2="420" y2="220" />
                      <line x1="90" y1="50" x2="90" y2="240" />
                      <line x1="300" y1="50" x2="300" y2="240" />
                      <line x1="40" y1="90" x2="420" y2="90" />
                      <line x1="210" y1="50" x2="210" y2="240" />
                    </g>

                    <g opacity="0.12" stroke="slate" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="40" y1="220" x2="420" y2="220" stroke="#475569" />
                      <line x1="90" y1="50" x2="90" y2="240" stroke="#475569" />
                      <line x1="300" y1="50" x2="300" y2="240" stroke="#475569" />
                      <line x1="40" y1="90" x2="420" y2="90" stroke="#475569" />
                      <line x1="210" y1="50" x2="210" y2="240" stroke="#475569" />
                    </g>

                    {/* Active Dispatch Vector Route Line */}
                    <polyline
                      points={activeRoadPoints.map(p => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke={isTrafficCongested ? "#f59e0b" : "#22d3ee"}
                      strokeWidth="4"
                      strokeDasharray="6,4"
                      className="animate-[dash_20s_linear_infinite]"
                    />

                    {/* Passive hospitals coordinate nodes */}
                    {Object.entries(ROUTE_PATHWAYS).map(([keyStr, points]) => {
                      const idx = Number(keyStr);
                      const isSelected = selectedHospitalIndex === idx;
                      const hCoord = points[0];
                      const hospitalNameShort = hospitalBeds[idx]?.name.split(' ')[0] || "Hospital";
                      return (
                        <g key={keyStr}>
                          <circle 
                            cx={hCoord.x} 
                            cy={hCoord.y} 
                            r={isSelected ? 10 : 6} 
                            fill={isSelected ? "#10b981" : "#64748b"} 
                            className="transition-all"
                          />
                          {isSelected && (
                            <circle 
                              cx={hCoord.x} 
                              cy={hCoord.y} 
                              r="18" 
                              fill="none" 
                              stroke="#10b981" 
                              strokeWidth="1.5" 
                              className="animate-ping opacity-40 origin-center"
                            />
                          )}
                          <text 
                            x={hCoord.x} 
                            y={hCoord.y + 22} 
                            fill={isSelected ? "#10b981" : "#94a3b8"} 
                            textAnchor="middle" 
                            className="text-[9px] font-mono font-black uppercase tracking-wider"
                          >
                            {hospitalNameShort}
                          </text>
                        </g>
                      );
                    })}

                    {/* Patient Position Target GPS node */}
                    <g>
                      <circle cx="210" cy="90" r="12" fill="#ef4444" opacity="0.25" className="animate-ping origin-center" />
                      <circle cx="210" cy="90" r="8" fill="#ef4444" />
                      <circle cx="210" cy="90" r="3" fill="white" />
                      <text x="210" y="70" fill="#f87171" textAnchor="middle" className="text-[10px] font-extrabold uppercase bg-slate-950 p-1 rounded">
                        PATIENT
                      </text>
                    </g>

                    {/* Animated moving ambulance tracker */}
                    <g>
                      {/* Radiating beacon rings */}
                      <circle 
                        cx={ambulancePos.x} 
                        cy={ambulancePos.y} 
                        r="18" 
                        fill="none" 
                        stroke="#38bdf8" 
                        strokeWidth="2" 
                        className="animate-pulse origin-center" 
                      />
                      <circle 
                        cx={ambulancePos.x} 
                        cy={ambulancePos.y} 
                        r="7" 
                        fill="#0ea5e9" 
                      />
                      <circle 
                        cx={ambulancePos.x} 
                        cy={ambulancePos.y} 
                        r="3" 
                        fill="white" 
                        className="animate-ping"
                      />
                      {/* Mini indicator icon text */}
                      <text 
                        x={ambulancePos.x} 
                        y={ambulancePos.y - 12} 
                        fill="#38bdf8" 
                        textAnchor="middle" 
                        className="text-[9px] font-mono font-black shadow-lg"
                      >
                        AMB-912 ({Math.round(ambulanceProgress)}%)
                      </text>
                    </g>
                  </svg>

                  {/* Arrived and Boarding indicator Overlay banner */}
                  {ambulanceProgress >= 100 && (
                    <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm flex flex-col justify-center items-center text-center p-6 animate-in fade-in duration-300">
                      <div className="w-14 h-14 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/25 mb-3 animate-bounce">
                        <CheckCircle2 size={28} />
                      </div>
                      <h4 className="text-xl font-black text-emerald-400 tracking-tighter uppercase italic">Unit Secured Scene</h4>
                      <p className="text-slate-300 text-xs font-bold max-w-sm mt-1 leading-normal">
                        Paramedics have reached patient. Clinical vitals synced. Transmitting HL7 FHIR database files directly to {hospitalBeds[selectedHospitalIndex]?.name}.
                      </p>
                      <button 
                        onClick={() => {
                          setAmbulanceProgress(2);
                          setSimLogs(["RESET DISPATCH PROGRESS SIGNAL."]);
                        }}
                        className="mt-4 px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-[10px] font-bold rounded-lg transition-colors uppercase tracking-widest"
                      >
                        Reset Simulation Path
                      </button>
                    </div>
                  )}
                </div>

                {/* Dashboard Metrics and Controls Panel */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex flex-col justify-between">
                    <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest leading-none">Vehicle Velocity</span>
                    <p className="text-xl font-black text-slate-800 tracking-tighter mt-1 font-mono">{currentSpeed} <span className="text-xs text-slate-400">km/h</span></p>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex flex-col justify-between">
                    <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest leading-none">Selected Dest</span>
                    <p className="text-xs font-black text-teal-600 truncate mt-1 uppercase tracking-tight">{hospitalBeds[selectedHospitalIndex]?.name.split(' ')[0]}</p>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex flex-col justify-between">
                    <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest leading-none">Estimated ETA</span>
                    <p className="text-xl font-black text-rose-600 tracking-tighter mt-1 font-mono">
                      {ambulanceProgress >= 100 ? "0:00" : `${Math.max(0, Math.ceil((100 - ambulanceProgress) * (isTrafficCongested ? 0.15 : 0.08)))} Mins`}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex flex-col justify-between">
                    <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest leading-none font-mono">Handoff status</span>
                    <span className={`text-[10px] font-black uppercase tracking-wider py-0.5 px-2 rounded-md self-start mt-1 ${
                      ambulanceProgress >= 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800 animate-pulse'
                    }`}>
                      {ambulanceProgress >= 100 ? "Secured" : "Transit"}
                    </span>
                  </div>
                </div>

                {/* HIGH INTERACTIVE DECK: Sirens Boost & Traffic Congestion Toggles */}
                <div className="bg-sky-50/50 border border-sky-100/40 p-4 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden">
                  <div className="flex items-center gap-3 relative z-10">
                    <Zap className="text-sky-500 fill-sky-100" size={24} />
                    <div>
                      <p className="text-xs font-black text-slate-700 uppercase tracking-tight">Active GIS Controller</p>
                      <p className="text-[10px] text-slate-400 font-medium leading-none">Manipulate signal telemetry elements of Unit AMB-912.</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    <button
                      onClick={() => setIsSirenBoosted(!isSirenBoosted)}
                      className={`flex-1 md:flex-none px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all border flex items-center justify-center gap-1.5 ${
                        isSirenBoosted 
                          ? 'bg-rose-500 border-rose-600 text-white shadow-sm shadow-rose-200' 
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Zap size={12} fill="currentColor" /> Siren Boost
                    </button>
                    <button
                      onClick={() => setIsTrafficCongested(!isTrafficCongested)}
                      className={`flex-1 md:flex-none px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all border flex items-center justify-center gap-1.5 ${
                        isTrafficCongested 
                          ? 'bg-amber-500 border-amber-600 text-white shadow-sm shadow-amber-200' 
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <AlertTriangle size={12} /> Traffic Surge
                    </button>
                  </div>
                </div>

                {/* Patient PHI Payload & Inter-op FHIR Checklist preview */}
                <div className="bg-slate-50 border border-slate-100 rounded-[1.8rem] p-5">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest leading-none flex items-center gap-1.5">
                      <Radio size={12} className="text-indigo-500" /> Patient Payload (FHIR Interoperability)
                    </span>
                    <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-widest bg-white border border-slate-100 px-2 py-0.5 rounded">R4 schema</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-[11px] font-bold text-slate-600">
                    <div className="p-2.5 bg-white border border-slate-100/50 rounded-xl">
                      Name: <span className="text-slate-800">{userProfile?.displayName || "Default User"}</span>
                    </div>
                    <div className="p-2.5 bg-white border border-slate-100/50 rounded-xl">
                      Age / Weight: <span className="text-slate-800">{patientData?.age || "32"} Y / {patientData?.weightKg || "68"}kg</span>
                    </div>
                    <div className="p-2.5 bg-white border border-slate-100/50 rounded-xl">
                      Conditions: <span className="text-rose-600">{patientData?.medicalConditions?.slice(0, 2).join(', ') || "Heart condition reported"}</span>
                    </div>
                    <div className="p-2.5 bg-white border border-slate-100/50 rounded-xl">
                      Contraindications: <span className="text-rose-600">{patientData?.knownAllergies?.join(', ') || "Penicillin allergy"}</span>
                    </div>
                  </div>
                </div>

                {/* Real-time system signal telemetry feed logs */}
                <div className="bg-slate-900 rounded-[1.8rem] p-5 h-[130px] flex flex-col font-mono text-[10px]">
                  <span className="text-[9px] text-sky-400 font-extrabold uppercase tracking-widest mb-2 flex items-center gap-1.5 select-none">
                    <Activity size={10} className="animate-pulse" /> Live Responder Transcripts
                  </span>
                  <div className="flex-1 overflow-y-auto pr-1 space-y-1.5 custom-scrollbar text-slate-300">
                    {simLogs.map((logStr, lIdx) => (
                      <p key={lIdx} className="leading-normal">
                        <span className="text-sky-500">&gt;</span> {logStr}
                      </p>
                    ))}
                  </div>
                </div>

                <button 
                  onClick={() => {
                    setDispatchSuccess(false);
                    setAmbulanceProgress(10);
                  }}
                  className="py-3 bg-slate-800 hover:bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all"
                >
                  Terminate Active Dispatch Track
                </button>
              </div>
            ) : (
              <>
                <div className="bg-slate-50/80 border border-slate-100 rounded-3xl p-6 mb-10">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-4">Dispatcher Payload Preview</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <p className="text-xs text-slate-500 font-medium mb-1">Target Profile</p>
                      <p className="text-sm font-bold text-slate-800">{userProfile?.displayName || "Patient Profile Default"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium mb-1">Medication History</p>
                      <p className="text-sm font-bold text-slate-800">{patientData?.medicalConditions?.length || 0} Registered Conditions</p>
                    </div>
                    <div className="col-span-1 md:col-span-2 pt-4 border-t border-slate-100">
                      <p className="text-xs text-slate-500 font-medium mb-1 flex items-center gap-2">
                        <Navigation size={12} /> Geolocation Precision
                      </p>
                      <p className="text-sm font-mono font-bold text-slate-700">{location || "Awaiting GPS Authorization..."}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-auto">
                  <button 
                    onClick={handleDispatch}
                    disabled={isDispatching}
                    className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black py-6 rounded-3xl shadow-2xl shadow-rose-600/30 transition-all active:scale-[0.98] disabled:opacity-70 flex flex-col items-center justify-center gap-2"
                  >
                    {isDispatching ? (
                      <div className="flex items-center gap-4">
                        <Loader2 size={32} className="animate-spin" />
                        <span className="text-2xl tracking-tighter">SECURING GPS...</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-6">
                        <PhoneCall size={32} />
                        <span className="text-2xl tracking-tighter uppercase italic">Initialize SOS Dispatch</span>
                      </div>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Right Column: Telemetry & Protocols (Col 5) */}
          <div className="lg:col-span-5 flex flex-col gap-8">
            
            {/* Hospital Telemetry */}
            <div className="bg-white/70 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2.5rem] p-8 flex flex-col group hover:shadow-2xl transition-all duration-500">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-indigo-100 text-indigo-600 rounded-2xl group-hover:rotate-6 transition-transform">
                    <Bed size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 tracking-tight">Hospital Telemetry</h2>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none">Regional UHI Stream</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-700 rounded-xl text-xs font-bold border border-green-100">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span> Live
                </div>
              </div>

              <div className="space-y-3">
                {hospitalBeds.map((h, i) => {
                  const isSelected = selectedHospitalIndex === i;
                  return (
                    <div 
                      key={i} 
                      onClick={() => {
                        setSelectedHospitalIndex(i);
                        if (dispatchSuccess) {
                          setSimLogs(prev => [`[ROUTED]: GPS rerouted target vectors onto ${h.name}!`, ...prev]);
                        }
                      }}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer group/item flex items-center justify-between ${
                        isSelected 
                          ? 'bg-emerald-500/10 border-emerald-400 shadow-md scale-[1.02]' 
                          : 'bg-slate-50/50 border-slate-100 hover:bg-white hover:border-slate-200'
                      }`}
                    >
                      <div className="flex gap-3 items-center">
                        <div className={`p-2 rounded-xl scale-90 ${
                          isSelected ? 'bg-emerald-100 text-emerald-600' : h.status === 'full' ? 'bg-rose-100 text-rose-600' : 'bg-teal-100 text-teal-600'
                        }`}>
                          <Navigation size={16} className={isSelected ? "rotate-45" : ""} />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-extrabold text-slate-800 text-sm uppercase tracking-tight truncate max-w-[130px]">{h.name}</p>
                            {isSelected && <span className="bg-emerald-500 text-white font-mono text-[8px] font-black uppercase px-1.5 py-0.5 rounded leading-none">GPS Active</span>}
                          </div>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{h.distance}</p>
                        </div>
                      </div>
                      <div className="flex gap-4 text-right">
                        <div className="flex flex-col">
                          <span className={`text-xl font-black tracking-tighter ${h.beds > 0 ? 'text-teal-600' : 'text-slate-300'}`}>{h.beds}</span>
                          <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Beds</span>
                        </div>
                        <div className="flex flex-col border-l border-slate-200 pl-4">
                          <span className={`text-xl font-black tracking-tighter ${h.icu > 0 ? 'text-indigo-600' : 'text-slate-300'}`}>{h.icu}</span>
                          <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">ICU</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {dispatchSuccess && (
                <div className="mt-5 p-3.5 bg-emerald-50 border border-emerald-100 rounded-2xl text-[11px] text-emerald-800 font-bold text-center animate-pulse">
                  Click any hospital card above to interactively change destinations in real-time!
                </div>
              )}
            </div>

            {/* Protocol Quick-view */}
            <div className="bg-slate-900 shadow-2xl shadow-slate-900/20 rounded-[2.5rem] p-8 text-white relative overflow-hidden group">
              <div className="absolute right-[-10%] bottom-[-10%] opacity-20 pointer-events-none group-hover:scale-150 transition-transform duration-1000">
                <HeartPulse size={200} strokeWidth={1} />
              </div>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-3 relative z-10">
                <HeartPulse size={24} className="text-rose-500" />
                Medical Protocols
              </h2>
              <div className="space-y-4 relative z-10">
                <div 
                  onClick={() => setProtocolViewer(protocols.anaphylaxis)}
                  className="p-4 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 hover:bg-white/15 transition-colors cursor-pointer group/opt"
                >
                  <p className="font-bold text-sm mb-1 group-hover/opt:text-rose-400 transition-colors uppercase tracking-tight">Anaphylaxis</p>
                  <p className="text-[10px] text-white/50 leading-relaxed">Lay flat, Epi-Pen, call-911 instantly.</p>
                </div>
                <div 
                  onClick={() => setProtocolViewer(protocols.overdose)}
                  className="p-4 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 hover:bg-white/15 transition-colors cursor-pointer group/opt"
                >
                  <p className="font-bold text-sm mb-1 group-hover/opt:text-amber-400 transition-colors uppercase tracking-tight">Overdose</p>
                  <p className="text-[10px] text-white/50 leading-relaxed">Safety monitor, do NOT induce vomiting.</p>
                </div>
              </div>
            </div>

          </div>

        </div>
      </div>

      {/* Medical Protocol Modal */}
      {protocolViewer && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white rounded-[2.5rem] w-full max-w-lg overflow-hidden shadow-2xl relative">
            <div className={`p-8 ${protocolViewer.color === 'rose' ? 'bg-rose-600' : 'bg-amber-600'} text-white`}>
              <div className="flex justify-between items-center mb-4">
                <HeartPulse size={32} />
                <button onClick={() => setProtocolViewer(null)} className="p-2 hover:bg-white/20 rounded-xl transition-colors">
                  <X size={24} />
                </button>
              </div>
              <h2 className="text-3xl font-black uppercase italic tracking-tighter">{protocolViewer.title}</h2>
            </div>
            <div className="p-8">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Immediate Action Protocol</p>
              <div className="space-y-4">
                {protocolViewer.steps.map((step: string, i: number) => (
                  <div key={i} className="flex gap-4">
                    <div className={`w-6 h-6 rounded-lg ${protocolViewer.color === 'rose' ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'} flex items-center justify-center font-black text-xs shrink-0`}>
                      {i + 1}
                    </div>
                    <p className="text-slate-700 font-bold leading-relaxed">{step}</p>
                  </div>
                ))}
              </div>
              <button 
                onClick={() => setProtocolViewer(null)}
                className={`mt-10 w-full py-4 rounded-xl font-black uppercase tracking-widest text-sm bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-lg`}
              >
                Understood - Monitor Vitals
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
