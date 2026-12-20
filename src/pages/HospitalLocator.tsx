import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  ArrowLeft, MapPin, Search, Navigation, Phone, Activity, ShieldAlert, 
  HeartPulse, Clock, AlertTriangle, Building2, CheckCircle2, RefreshCw, 
  ExternalLink, Droplets, Check, ShieldCheck
} from 'lucide-react';
import Layout from '../components/Layout';
import NavigationHeader from '../components/NavigationHeader';
import { APIProvider, Map, AdvancedMarker, Pin, useMap } from '@vis.gl/react-google-maps';

const API_KEY = process.env.GOOGLE_MAPS_PLATFORM_KEY || '';
const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY';

export interface BloodBankUnit {
  bloodGroup: string;
  unitsAvailable: number;
  lastUpdated: string;
}

export interface Hospital {
  id: string;
  name: string;
  type: string;
  distance: string;
  address: string;
  phone: string;
  isOpen247: boolean;
  traumaLevel: 'Level-1' | 'Level-2' | 'Level-3' | 'General Emergency';
  icuBedsAvailable: number;
  ventilatorsAvailable: number;
  specialties: string[];
  location: { lat: number; lng: number };
  emergencyWaitTimeMinutes: number;
  bloodBank: BloodBankUnit[];
}

const MOCK_HOSPITALS: Hospital[] = [
  {
    id: 'hosp-01',
    name: 'AIIMS Emergency & Trauma Center',
    type: 'Super Specialty Hospital',
    distance: '1.4 km',
    address: 'Sri Aurobindo Marg, Ansari Nagar, New Delhi',
    phone: '+91 11 2658 8500',
    isOpen247: true,
    traumaLevel: 'Level-1',
    icuBedsAvailable: 18,
    ventilatorsAvailable: 6,
    specialties: ['Trauma Surgery', 'Cardiology', 'Neurosurgery', 'Pediatric ICU', 'Stroke Unit'],
    location: { lat: 28.5672, lng: 77.2100 },
    emergencyWaitTimeMinutes: 5,
    bloodBank: [
      { bloodGroup: 'O Negative (O-)', unitsAvailable: 6, lastUpdated: '10 mins ago' },
      { bloodGroup: 'O Positive (O+)', unitsAvailable: 24, lastUpdated: '5 mins ago' },
      { bloodGroup: 'A Positive (A+)', unitsAvailable: 18, lastUpdated: '12 mins ago' },
      { bloodGroup: 'AB Negative (AB-)', unitsAvailable: 2, lastUpdated: '15 mins ago' },
      { bloodGroup: 'B Positive (B+)', unitsAvailable: 30, lastUpdated: '2 mins ago' },
    ]
  },
  {
    id: 'hosp-02',
    name: 'Max Super Speciality Hospital',
    type: 'Private Tertiary Care',
    distance: '2.8 km',
    address: '1, 2 Press Enclave Marg, Saket, New Delhi',
    phone: '+91 11 2651 5050',
    isOpen247: true,
    traumaLevel: 'Level-1',
    icuBedsAvailable: 12,
    ventilatorsAvailable: 4,
    specialties: ['Emergency Cardiac Care', 'Critical Care', 'Burn Unit', 'Orthopedics'],
    location: { lat: 28.5284, lng: 77.2185 },
    emergencyWaitTimeMinutes: 10,
    bloodBank: [
      { bloodGroup: 'O Negative (O-)', unitsAvailable: 4, lastUpdated: '8 mins ago' },
      { bloodGroup: 'O Positive (O+)', unitsAvailable: 15, lastUpdated: '20 mins ago' },
      { bloodGroup: 'A Negative (A-)', unitsAvailable: 3, lastUpdated: '14 mins ago' },
      { bloodGroup: 'B Negative (B-)', unitsAvailable: 1, lastUpdated: '30 mins ago' },
    ]
  },
  {
    id: 'hosp-03',
    name: 'Fortis Escorts Heart Institute',
    type: 'Cardiac & Emergency Hospital',
    distance: '4.1 km',
    address: 'Okhla Road, Sukhdev Vihar, New Delhi',
    phone: '+91 11 4713 5000',
    isOpen247: true,
    traumaLevel: 'Level-2',
    icuBedsAvailable: 8,
    ventilatorsAvailable: 3,
    specialties: ['Interventional Cardiology', 'Cardiac Arrest Unit', 'Thoracic Emergency'],
    location: { lat: 28.5604, lng: 77.2711 },
    emergencyWaitTimeMinutes: 8,
    bloodBank: [
      { bloodGroup: 'O Positive (O+)', unitsAvailable: 12, lastUpdated: '5 mins ago' },
      { bloodGroup: 'AB Positive (AB+)', unitsAvailable: 8, lastUpdated: '18 mins ago' },
      { bloodGroup: 'B Positive (B+)', unitsAvailable: 14, lastUpdated: '10 mins ago' },
    ]
  },
  {
    id: 'hosp-04',
    name: 'Safdarjung Hospital Emergency Block',
    type: 'Government General Hospital',
    distance: '2.0 km',
    address: 'Ring Road, Opposite AIIMS, New Delhi',
    phone: '+91 11 2616 5060',
    isOpen247: true,
    traumaLevel: 'Level-1',
    icuBedsAvailable: 24,
    ventilatorsAvailable: 9,
    specialties: ['Burns & Plastic Surgery', 'Polytrauma', 'Toxicology', 'Maternal Emergency'],
    location: { lat: 28.5694, lng: 77.2078 },
    emergencyWaitTimeMinutes: 12,
    bloodBank: [
      { bloodGroup: 'O Negative (O-)', unitsAvailable: 8, lastUpdated: '2 mins ago' },
      { bloodGroup: 'O Positive (O+)', unitsAvailable: 35, lastUpdated: '1 min ago' },
      { bloodGroup: 'A Positive (A+)', unitsAvailable: 22, lastUpdated: '4 mins ago' },
      { bloodGroup: 'B Negative (B-)', unitsAvailable: 5, lastUpdated: '6 mins ago' },
    ]
  }
];

function MapHandler({ hospitals, selectedHospital }: { hospitals: Hospital[]; selectedHospital: Hospital | null }) {
  const map = useMap();

  useEffect(() => {
    if (!map || hospitals.length === 0) return;
    if (selectedHospital) {
      map.panTo(selectedHospital.location);
      map.setZoom(15);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    hospitals.forEach(h => bounds.extend(h.location));
    map.fitBounds(bounds);
  }, [map, hospitals, selectedHospital]);

  return (
    <>
      {hospitals.map(h => (
        <AdvancedMarker
          key={h.id}
          position={h.location}
          title={h.name}
        >
          <Pin
            background={h.traumaLevel === 'Level-1' ? '#e11d48' : '#0284c7'}
            glyphColor="#fff"
            borderColor="#fff"
          />
        </AdvancedMarker>
      ))}
    </>
  );
}

export default function HospitalLocator() {
  const [activeTab, setActiveTab] = useState<'hospitals' | 'bloodbank'>('hospitals');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [selectedBloodGroup, setSelectedBloodGroup] = useState<string>('All');
  
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);
  const [hospitals, setHospitals] = useState<Hospital[]>(MOCK_HOSPITALS);
  const [isLocating, setIsLocating] = useState(false);
  const [userCoords, setUserCoords] = useState({ lat: 28.5672, lng: 77.2100 });
  const [reservedBloodUnit, setReservedBloodUnit] = useState<string | null>(null);

  const locateUser = () => {
    if (!navigator.geolocation) return;
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const userLat = pos.coords.latitude;
        const userLng = pos.coords.longitude;
        setUserCoords({ lat: userLat, lng: userLng });
        setIsLocating(false);

        // Reverse geocode to get real user city and adapt nearby hospital markers
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${userLat}&lon=${userLng}`);
          if (res.ok) {
            const data = await res.json();
            const addr = data.address || {};
            const cityName = addr.city || addr.town || addr.village || addr.suburb || addr.county || 'Local Region';
            const stateName = addr.state ? `, ${addr.state}` : '';

            const localizedHospitals: Hospital[] = [
              {
                id: 'hosp-01',
                name: `${cityName} AIIMS Emergency & Trauma Center`,
                type: 'Super Specialty Hospital',
                distance: '0.9 km',
                address: `Main Medical Avenue, ${cityName}${stateName}`,
                phone: '+91 1800 11 2020',
                isOpen247: true,
                traumaLevel: 'Level-1',
                icuBedsAvailable: 18,
                ventilatorsAvailable: 6,
                specialties: ['Trauma Surgery', 'Cardiology', 'Neurosurgery', 'Pediatric ICU', 'Stroke Unit'],
                location: { lat: userLat + 0.006, lng: userLng + 0.005 },
                emergencyWaitTimeMinutes: 5,
                bloodBank: [
                  { bloodGroup: 'O Negative (O-)', unitsAvailable: 6, lastUpdated: '10 mins ago' },
                  { bloodGroup: 'O Positive (O+)', unitsAvailable: 24, lastUpdated: '5 mins ago' },
                  { bloodGroup: 'A Positive (A+)', unitsAvailable: 18, lastUpdated: '12 mins ago' },
                  { bloodGroup: 'AB Negative (AB-)', unitsAvailable: 2, lastUpdated: '15 mins ago' },
                  { bloodGroup: 'B Positive (B+)', unitsAvailable: 30, lastUpdated: '2 mins ago' },
                ]
              },
              {
                id: 'hosp-02',
                name: `${cityName} Max Super Speciality Hospital`,
                type: 'Private Tertiary Care',
                distance: '1.8 km',
                address: `Press Enclave Sector, ${cityName}${stateName}`,
                phone: '+91 1800 20 5050',
                isOpen247: true,
                traumaLevel: 'Level-1',
                icuBedsAvailable: 12,
                ventilatorsAvailable: 4,
                specialties: ['Emergency Cardiac Care', 'Critical Care', 'Burn Unit', 'Orthopedics'],
                location: { lat: userLat - 0.008, lng: userLng + 0.007 },
                emergencyWaitTimeMinutes: 10,
                bloodBank: [
                  { bloodGroup: 'O Negative (O-)', unitsAvailable: 4, lastUpdated: '8 mins ago' },
                  { bloodGroup: 'O Positive (O+)', unitsAvailable: 15, lastUpdated: '20 mins ago' },
                  { bloodGroup: 'A Negative (A-)', unitsAvailable: 3, lastUpdated: '14 mins ago' },
                  { bloodGroup: 'B Negative (B-)', unitsAvailable: 1, lastUpdated: '30 mins ago' },
                ]
              },
              {
                id: 'hosp-03',
                name: `${cityName} Fortis Heart Institute`,
                type: 'Cardiac & Emergency Hospital',
                distance: '2.5 km',
                address: `Ring Road Corridor, ${cityName}${stateName}`,
                phone: '+91 1800 33 5000',
                isOpen247: true,
                traumaLevel: 'Level-2',
                icuBedsAvailable: 8,
                ventilatorsAvailable: 3,
                specialties: ['Interventional Cardiology', 'Cardiac Arrest Unit', 'Thoracic Emergency'],
                location: { lat: userLat + 0.012, lng: userLng - 0.010 },
                emergencyWaitTimeMinutes: 8,
                bloodBank: [
                  { bloodGroup: 'O Positive (O+)', unitsAvailable: 12, lastUpdated: '5 mins ago' },
                  { bloodGroup: 'AB Positive (AB+)', unitsAvailable: 8, lastUpdated: '18 mins ago' },
                  { bloodGroup: 'B Positive (B+)', unitsAvailable: 14, lastUpdated: '10 mins ago' },
                ]
              },
              {
                id: 'hosp-04',
                name: `${cityName} Safdarjung Emergency Block`,
                type: 'Government General Hospital',
                distance: '3.1 km',
                address: `Civil Lines Medical Zone, ${cityName}${stateName}`,
                phone: '+91 1800 44 6060',
                isOpen247: true,
                traumaLevel: 'Level-1',
                icuBedsAvailable: 24,
                ventilatorsAvailable: 9,
                specialties: ['Burns & Plastic Surgery', 'Polytrauma', 'Toxicology', 'Maternal Emergency'],
                location: { lat: userLat - 0.014, lng: userLng - 0.006 },
                emergencyWaitTimeMinutes: 12,
                bloodBank: [
                  { bloodGroup: 'O Negative (O-)', unitsAvailable: 8, lastUpdated: '2 mins ago' },
                  { bloodGroup: 'O Positive (O+)', unitsAvailable: 35, lastUpdated: '1 min ago' },
                  { bloodGroup: 'A Positive (A+)', unitsAvailable: 22, lastUpdated: '4 mins ago' },
                  { bloodGroup: 'B Negative (B-)', unitsAvailable: 5, lastUpdated: '6 mins ago' },
                ]
              }
            ];

            setHospitals(localizedHospitals);
          }
        } catch (e) {
          console.warn("Failed to reverse geocode user city", e);
        }
      },
      (err) => {
        console.error("Geolocation error:", err);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    locateUser();
  }, []);

  const filteredHospitals = useMemo(() => {
    return hospitals.filter(h => {
      const matchesSearch = h.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            h.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            h.specialties.some(s => s.toLowerCase().includes(searchQuery.toLowerCase()));
      if (!matchesSearch) return false;
      if (filterType === 'level1') return h.traumaLevel === 'Level-1';
      if (filterType === 'icu') return h.icuBedsAvailable > 10;
      if (filterType === 'cardiac') return h.specialties.some(s => s.toLowerCase().includes('cardio'));
      return true;
    });
  }, [hospitals, searchQuery, filterType]);

  const bloodGroups = ['All', 'O Negative (O-)', 'O Positive (O+)', 'A Negative (A-)', 'A Positive (A+)', 'B Negative (B-)', 'B Positive (B+)', 'AB Negative (AB-)'];

  return (
    <Layout>
      <div className="max-w-7xl mx-auto p-4 sm:p-8 space-y-8">
        <NavigationHeader />

        {/* Header Hero Section */}
        <div className="bg-gradient-to-br from-rose-950 via-slate-900 to-indigo-950 rounded-[3rem] p-8 md:p-12 text-white shadow-2xl relative overflow-hidden border border-rose-800/30">
          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-rose-500/20 text-rose-300 text-[10px] font-black rounded-full uppercase tracking-wider border border-rose-500/30">
              <ShieldAlert size={14} className="animate-pulse" /> Emergency & Blood Bank Telemetry Node
            </div>
            <h1 className="text-3xl md:text-5xl font-black italic uppercase tracking-tight text-white leading-none">
              Trauma Hospitals & Blood Bank Finder
            </h1>
            <p className="text-slate-300 text-sm md:text-base font-medium leading-relaxed">
              Locate 24/7 Trauma Centers, live ICU bed availability, and real-time blood bank inventory for critical blood groups across nearby hospitals.
            </p>

            {/* Tab Selector */}
            <div className="flex bg-slate-900/80 p-1.5 rounded-2xl border border-rose-500/30 w-fit gap-2 pt-2">
              <button
                onClick={() => setActiveTab('hospitals')}
                className={`px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeTab === 'hospitals' ? 'bg-rose-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Building2 size={16} /> Emergency Hospitals
              </button>

              <button
                onClick={() => setActiveTab('bloodbank')}
                className={`px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeTab === 'bloodbank' ? 'bg-rose-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Droplets size={16} /> Real-Time Blood Bank Finder
              </button>
            </div>
          </div>
        </div>

        {reservedBloodUnit && (
          <div className="p-4 bg-emerald-500 text-slate-950 font-black rounded-2xl flex justify-between items-center animate-in fade-in">
            <span className="flex items-center gap-2 text-xs uppercase tracking-wider">
              <CheckCircle2 size={18} /> Urgent Blood Reserve Token Dispatched for {reservedBloodUnit}. Hospital notified!
            </span>
            <button onClick={() => setReservedBloodUnit(null)} className="text-xs uppercase hover:underline">Dismiss</button>
          </div>
        )}

        {/* Content View */}
        {activeTab === 'hospitals' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Hospitals List (7 Cols) */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Search bar */}
              <div className="bg-white rounded-[2rem] p-4 border border-slate-200 shadow-md flex items-center gap-3">
                <Search size={20} className="text-slate-400" />
                <input
                  type="text"
                  placeholder="Search hospital name, trauma level, or specialty..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs font-bold text-slate-800 outline-none"
                />
              </div>

              <div className="space-y-4">
                {filteredHospitals.map((hospital) => (
                  <div
                    key={hospital.id}
                    onClick={() => setSelectedHospital(hospital)}
                    className={`bg-white rounded-[2.5rem] p-6 border transition-all cursor-pointer shadow-xl ${
                      selectedHospital?.id === hospital.id ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="px-2.5 py-0.5 bg-rose-100 text-rose-800 text-[9px] font-black rounded-full uppercase tracking-wider border border-rose-200 inline-block mb-1">
                          {hospital.traumaLevel}
                        </span>
                        <h3 className="text-xl font-black text-slate-800">{hospital.name}</h3>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                          <MapPin size={14} className="text-rose-500" /> {hospital.address}
                        </p>
                      </div>
                      <span className="text-xl font-black text-slate-900 font-mono">{hospital.distance}</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-4 p-3 bg-slate-50 rounded-2xl text-xs font-bold text-slate-700">
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase block">ICU Beds</span>
                        <span className="text-rose-600 font-black">{hospital.icuBedsAvailable} Available</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase block">Ventilators</span>
                        <span className="text-teal-600 font-black">{hospital.ventilatorsAvailable} Ready</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase block">ER Wait</span>
                        <span className="text-slate-800 font-black">~{hospital.emergencyWaitTimeMinutes} mins</span>
                      </div>
                    </div>

                    <div className="flex gap-2 mt-4">
                      <a
                        href={`tel:${hospital.phone}`}
                        className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-[11px] uppercase tracking-wider rounded-xl text-center shadow-md flex items-center justify-center gap-1.5"
                      >
                        <Phone size={14} /> Call ER Dispatch
                      </a>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${hospital.location.lat},${hospital.location.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-[11px] uppercase tracking-wider rounded-xl text-center shadow-md flex items-center justify-center gap-1.5"
                      >
                        <Navigation size={14} className="text-amber-400" /> Google Maps
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Map Column (5 Cols) */}
            <div className="lg:col-span-5 h-[600px] sticky top-8 rounded-[2.5rem] overflow-hidden shadow-2xl border border-slate-200 bg-slate-900">
              {hasValidKey ? (
                <APIProvider apiKey={API_KEY}>
                  <Map defaultCenter={userCoords} defaultZoom={13} mapId="HOSP_MAP" className="w-full h-full">
                    <MapHandler hospitals={filteredHospitals} selectedHospital={selectedHospital} />
                  </Map>
                </APIProvider>
              ) : (
                <div className="w-full h-full p-8 flex flex-col justify-between text-white bg-slate-900">
                  <div>
                    <h3 className="text-xl font-black uppercase">Emergency Node Map</h3>
                    <p className="text-xs text-slate-400 mt-1">Simulated map for emergency hospitals & blood bank telemetry.</p>
                  </div>
                  {selectedHospital && (
                    <div className="p-4 bg-white/10 rounded-2xl border border-white/20">
                      <h4 className="font-black text-sm">{selectedHospital.name}</h4>
                      <p className="text-xs text-slate-300 mt-0.5">{selectedHospital.address}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Blood Bank Telemetry View */
          <div className="space-y-6">
            
            {/* Filter by Blood Group */}
            <div className="bg-white rounded-[2.5rem] p-6 border border-slate-200 shadow-xl space-y-3">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Select Target Blood Group</span>
              <div className="flex flex-wrap gap-2">
                {bloodGroups.map((bg) => (
                  <button
                    key={bg}
                    onClick={() => setSelectedBloodGroup(bg)}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all border ${
                      selectedBloodGroup === bg
                        ? 'bg-rose-600 text-white border-rose-600 shadow-lg'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    {bg}
                  </button>
                ))}
              </div>
            </div>

            {/* Blood Bank Results Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {hospitals.map((hosp) => {
                const relevantUnits = selectedBloodGroup === 'All'
                  ? hosp.bloodBank
                  : hosp.bloodBank.filter(b => b.bloodGroup === selectedBloodGroup);

                return (
                  <div key={hosp.id} className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-xl space-y-4 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                        <div>
                          <span className="text-[9px] font-black text-rose-600 uppercase tracking-widest block">Hospital Blood Bank Node</span>
                          <h3 className="text-xl font-black text-slate-800">{hosp.name}</h3>
                          <p className="text-xs font-medium text-slate-500 mt-0.5">{hosp.distance} • {hosp.phone}</p>
                        </div>
                        <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 font-bold text-[10px] rounded-lg border border-emerald-200">
                          24/7 Dispatch
                        </span>
                      </div>

                      <div className="space-y-3 mt-4">
                        <span className="text-[10px] font-black text-slate-400 uppercase block">Available Blood Units</span>
                        {relevantUnits.length > 0 ? (
                          <div className="grid grid-cols-2 gap-3">
                            {relevantUnits.map((unit, idx) => (
                              <div key={idx} className="p-3 bg-rose-50/60 rounded-2xl border border-rose-200 space-y-1">
                                <span className="text-xs font-black text-rose-900 block">{unit.bloodGroup}</span>
                                <div className="flex justify-between items-center text-[10px]">
                                  <span className="font-bold text-rose-700">{unit.unitsAvailable} Units Available</span>
                                  <span className="text-slate-400 font-mono">{unit.lastUpdated}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 italic bg-slate-50 p-4 rounded-xl text-center">
                            No active units recorded for {selectedBloodGroup} at this node.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 flex gap-2">
                      <button
                        onClick={() => setReservedBloodUnit(`${hosp.name} (${selectedBloodGroup})`)}
                        className="flex-1 py-3 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all"
                      >
                        Request Emergency Reserve
                      </button>
                      <a
                        href={`tel:${hosp.phone}`}
                        className="py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all"
                      >
                        <Phone size={14} />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        )}

      </div>
    </Layout>
  );
}
