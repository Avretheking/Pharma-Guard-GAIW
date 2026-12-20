import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db, auth, handleFirestoreError, OperationType } from '../../firebase';
import { collection, query, getDocs, doc, updateDoc, onSnapshot, addDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { ArrowLeft, Package, Search, Plus, Filter, AlertTriangle, ArrowDown, ArrowUp, Calendar, X, Trash2, Sliders, Minus } from 'lucide-react';
import NavigationHeader from '../../components/NavigationHeader';
import { motion, AnimatePresence } from 'motion/react';

interface InventoryItem {
  id: string;
  name: string;
  genericName: string;
  stock: number;
  minStock: number;
  expiryDate: string;
  batchNumber: string;
  price: number;
}

export default function PharmacistInventory() {
  const { currentUser, userProfile, isDemoSession } = useAuth();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(null);
  const [adjustStockVal, setAdjustStockVal] = useState<number>(0);
  const [config, setConfig] = useState<any>({
    lowStockThreshold: 15,
    criticalExpiryDays: 30,
    warningExpiryDays: 90,
  });

  const [activeTab, setActiveTab] = useState<'all' | 'low' | 'expiring'>('all');
  const [poGenerating, setPoGenerating] = useState(false);
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [generatedPoItems, setGeneratedPoItems] = useState<any[]>([]);

  const [newBatch, setNewBatch] = useState({
    name: '',
    genericName: '',
    stock: 0,
    minStock: 10,
    expiryDate: '',
    batchNumber: '',
    price: 0
  });

  const handleSeedInventory = async () => {
    try {
      const sampleItems = [
        { name: 'Amoxicillin 500mg', genericName: 'Amoxicillin Trihydrate', stock: 8, minStock: 25, expiryDate: '2026-08-15', batchNumber: 'AMX-2026-01', price: 14.50 },
        { name: 'Paracetamol 650mg', genericName: 'Acetaminophen', stock: 120, minStock: 30, expiryDate: '2027-02-28', batchNumber: 'PCT-2026-88', price: 4.20 },
        { name: 'Metformin 850mg', genericName: 'Metformin Hydrochloride', stock: 5, minStock: 20, expiryDate: '2026-09-01', batchNumber: 'MTF-2026-04', price: 18.00 },
        { name: 'Atorvastatin 20mg', genericName: 'Atorvastatin Calcium', stock: 45, minStock: 15, expiryDate: '2026-08-05', batchNumber: 'ATV-2026-12', price: 32.00 },
        { name: 'Omeprazole 20mg', genericName: 'Omeprazole Magnesium', stock: 90, minStock: 20, expiryDate: '2027-05-10', batchNumber: 'OMP-2026-09', price: 22.50 },
        { name: 'Lisinopril 10mg', genericName: 'Lisinopril Dihydrate', stock: 12, minStock: 15, expiryDate: '2026-07-30', batchNumber: 'LSP-2026-03', price: 11.20 }
      ];

      for (const item of sampleItems) {
        await addDoc(collection(db, 'inventory'), {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          pharmacyId: userProfile?.uid
        });
      }
    } catch (err) {
      console.error("Error seeding inventory:", err);
    }
  };

  const handleGenerateAutoRestockPO = () => {
    const lowStockItems = inventory.filter(isLowStock);
    const poList = lowStockItems.map(item => {
      const reorderQty = Math.max(50, (item.minStock || 25) * 3 - item.stock);
      return {
        ...item,
        reorderQty,
        estimatedCost: reorderQty * item.price
      };
    });
    setGeneratedPoItems(poList);
    setPoModalOpen(true);
  };

  useEffect(() => {
    const saved = localStorage.getItem('pharma_pms_config_v1');
    if (saved) {
      try {
        setConfig(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse PMS configs:", e);
      }
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    if (isDemoSession || !auth.currentUser) {
      const sampleItems = [
        { id: 'inv-1', name: 'Amoxicillin 500mg', genericName: 'Amoxicillin Trihydrate', stock: 8, minStock: 25, expiryDate: '2026-08-15', batchNumber: 'AMX-2026-01', price: 14.50 },
        { id: 'inv-2', name: 'Paracetamol 650mg', genericName: 'Acetaminophen', stock: 120, minStock: 30, expiryDate: '2027-02-28', batchNumber: 'PCT-2026-88', price: 4.20 },
        { id: 'inv-3', name: 'Metformin 850mg', genericName: 'Metformin Hydrochloride', stock: 5, minStock: 20, expiryDate: '2026-09-01', batchNumber: 'MTF-2026-04', price: 18.00 },
        { id: 'inv-4', name: 'Atorvastatin 20mg', genericName: 'Atorvastatin Calcium', stock: 45, minStock: 15, expiryDate: '2026-08-05', batchNumber: 'ATV-2026-12', price: 32.00 },
        { id: 'inv-5', name: 'Omeprazole 20mg', genericName: 'Omeprazole Magnesium', stock: 90, minStock: 20, expiryDate: '2027-05-10', batchNumber: 'OMP-2026-09', price: 22.50 },
        { id: 'inv-6', name: 'Lisinopril 10mg', genericName: 'Lisinopril Dihydrate', stock: 12, minStock: 15, expiryDate: '2026-07-30', batchNumber: 'LSP-2026-03', price: 11.20 }
      ];
      setInventory(sampleItems);
      setLoading(false);
      return;
    }
    const q = collection(db, 'inventory');
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryItem));
      setInventory(items);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'inventory');
    });
    return unsubscribe;
  }, [currentUser, isDemoSession]);

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'inventory'), {
        ...newBatch,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        pharmacyId: userProfile?.uid
      });
      setIsAddModalOpen(false);
      setNewBatch({
        name: '',
        genericName: '',
        stock: 0,
        minStock: config.lowStockThreshold || 10,
        expiryDate: '',
        batchNumber: '',
        price: 0
      });
    } catch (err) {
      console.error("Error adding batch:", err);
      alert("Failed to add batch to inventory.");
    }
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Are you sure you want to remove this item from inventory?")) return;
    try {
      await deleteDoc(doc(db, 'inventory', id));
    } catch (err) {
      console.error("Error deleting item:", err);
    }
  };

  const handleQuickAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingItem) return;
    try {
      await updateDoc(doc(db, 'inventory', adjustingItem.id), {
        stock: adjustStockVal,
        updatedAt: serverTimestamp()
      });
      setAdjustingItem(null);
    } catch (err) {
      console.error("Error updating stock:", err);
      alert("Failed to quick adjust stock level.");
    }
  };

  const filteredInventory = inventory.filter(item => {
    const matchesSearch = item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.genericName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.batchNumber?.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (!matchesSearch) return false;
    if (activeTab === 'low') return isLowStock(item);
    if (activeTab === 'expiring') return getExpiryStatus(item.expiryDate) !== 'ok';
    return true;
  });

  const getExpiryStatus = (expiryDate: string) => {
    const today = new Date();
    const expiry = new Date(expiryDate);
    const diffTime = expiry.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= config.criticalExpiryDays) return 'critical';
    if (diffDays <= config.warningExpiryDays) return 'warning';
    return 'ok';
  };

  const isLowStock = (item: InventoryItem) => {
    const limitStock = config.lowStockThreshold || item.minStock || 15;
    return item.stock <= limitStock;
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <NavigationHeader />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 mb-2 tracking-tight">Inventory Management</h1>
            <p className="text-slate-600">Track real-time stock levels, FEFO expiry alerts, and batch pricing.</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {inventory.length === 0 && (
              <button
                onClick={handleSeedInventory}
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold py-3 px-5 rounded-2xl border border-indigo-200 transition-all active:scale-95 text-xs uppercase tracking-wider"
              >
                Seed Sample Catalog
              </button>
            )}
            <button
              onClick={handleGenerateAutoRestockPO}
              className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold py-3 px-5 rounded-2xl border border-rose-200 transition-all active:scale-95 text-xs uppercase tracking-wider flex items-center gap-2"
            >
              <Package size={16} /> Auto-Restock PO
            </button>
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 px-6 rounded-2xl shadow-lg shadow-amber-600/20 flex items-center gap-2 transition-all active:scale-95 text-xs uppercase tracking-wider"
            >
              <Plus size={20} /> Add New Batch
            </button>
          </div>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
            <p className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-1">Total SKUs</p>
            <p className="text-3xl font-bold text-slate-800">{inventory.length}</p>
          </div>
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm border-l-4 border-l-rose-500">
            <p className="text-sm font-bold text-rose-500 uppercase tracking-wider mb-1">Low / Out of Stock</p>
            <p className="text-3xl font-bold text-slate-800">{inventory.filter(isLowStock).length}</p>
          </div>
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm border-l-4 border-l-amber-500">
            <p className="text-sm font-bold text-amber-500 uppercase tracking-wider mb-1">Expiring Soon</p>
            <p className="text-3xl font-bold text-slate-800">{inventory.filter(i => getExpiryStatus(i.expiryDate) !== 'ok').length}</p>
          </div>
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm border-l-4 border-l-teal-500">
            <p className="text-sm font-bold text-teal-500 uppercase tracking-wider mb-1">Total Value</p>
            <p className="text-3xl font-bold text-slate-800">${inventory.reduce((acc, i) => acc + (i.stock * i.price), 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="bg-white p-4 rounded-[2rem] border border-slate-100 shadow-xl mb-8 flex flex-col md:flex-row gap-4 items-center">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <input 
              type="text" 
              placeholder="Search by drug name, generic composition, or batch..."
              className="w-full pl-12 pr-4 py-3 bg-slate-50 border-transparent focus:bg-white focus:ring-2 focus:ring-amber-500 focus:border-transparent rounded-2xl outline-none transition-all text-sm font-semibold text-slate-800"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/60 w-full md:w-auto overflow-x-auto">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                activeTab === 'all'
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              All ({inventory.length})
            </button>
            <button
              onClick={() => setActiveTab('low')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'low'
                  ? 'bg-rose-600 text-white shadow-md'
                  : 'text-rose-600 hover:bg-rose-50'
              }`}
            >
              <AlertTriangle size={14} /> Low Stock ({inventory.filter(isLowStock).length})
            </button>
            <button
              onClick={() => setActiveTab('expiring')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'expiring'
                  ? 'bg-amber-600 text-white shadow-md'
                  : 'text-amber-700 hover:bg-amber-50'
              }`}
            >
              <Calendar size={14} /> Expiring ({inventory.filter(i => getExpiryStatus(i.expiryDate) !== 'ok').length})
            </button>
          </div>

          <div className="px-5 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl text-slate-500 text-xs font-black uppercase tracking-wider flex items-center gap-2 whitespace-nowrap">
            <Filter size={16} /> Reorder: &le; {config.lowStockThreshold} units
          </div>
        </div>

        {/* Inventory Table/Grid */}
        <div className="bg-white rounded-[2rem] border border-slate-100 shadow-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Medication</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Batch Info</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Stock Level</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Expiry (FEFO)</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Unit Price</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center">
                      <div className="animate-spin h-8 w-8 border-t-2 border-amber-600 rounded-full mx-auto mb-2"></div>
                      <p className="text-slate-400">Loading catalog...</p>
                    </td>
                  </tr>
                ) : filteredInventory.length > 0 ? (
                  filteredInventory.map((item) => {
                    const criticalStock_flag = isLowStock(item);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="px-6 py-5">
                          <div>
                            <p className="font-bold text-slate-800">{item.name}</p>
                            <p className="text-xs text-slate-500">{item.genericName}</p>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-mono">
                            {item.batchNumber}
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <div className="flex-1 w-24 h-2 bg-slate-100 rounded-full overflow-hidden hidden lg:block">
                              <div 
                                className={`h-full rounded-full ${!criticalStock_flag ? 'bg-teal-500' : 'bg-rose-500'}`}
                                style={{ width: `${Math.min(100, (item.stock / 200) * 100)}%` }}
                              ></div>
                            </div>
                            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 rounded-xl px-2 py-1">
                              <button 
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  try {
                                    await updateDoc(doc(db, 'inventory', item.id), {
                                      stock: Math.max(0, item.stock - 1),
                                      updatedAt: serverTimestamp()
                                    });
                                  } catch (err) {
                                    console.error("Error decrementing stock:", err);
                                  }
                                }}
                                className="w-6 h-6 bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded-md border border-slate-200/60 shadow-sm flex items-center justify-center transition-all active:scale-95 font-bold text-sm"
                                title="Decrease Stock by 1"
                              >
                                -
                              </button>
                              
                              <span className={`text-xs font-mono font-bold px-1.5 min-w-[4rem] text-center ${!criticalStock_flag ? 'text-slate-700' : 'text-rose-600'}`}>
                                {item.stock} units
                              </span>

                              <button 
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  try {
                                    await updateDoc(doc(db, 'inventory', item.id), {
                                      stock: item.stock + 1,
                                      updatedAt: serverTimestamp()
                                    });
                                  } catch (err) {
                                    console.error("Error incrementing stock:", err);
                                  }
                                }}
                                className="w-6 h-6 bg-white hover:bg-teal-50 text-slate-500 hover:text-teal-600 rounded-md border border-slate-200/60 shadow-sm flex items-center justify-center transition-all active:scale-95 font-bold text-sm"
                                title="Increase Stock by 1"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-2">
                            <Calendar size={14} className="text-slate-400" />
                            <div>
                              <p className="text-sm font-semibold text-slate-700">{item.expiryDate}</p>
                              {getExpiryStatus(item.expiryDate) === 'critical' && (
                                <span className="text-[10px] font-bold text-rose-600 uppercase">Critical</span>
                              )}
                              {getExpiryStatus(item.expiryDate) === 'warning' && (
                                <span className="text-[10px] font-bold text-amber-600 uppercase">Warning</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5 font-bold text-slate-800">
                          ${item.price?.toFixed(2)}
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <button 
                              onClick={() => {
                                setAdjustingItem(item);
                                setAdjustStockVal(item.stock);
                              }}
                              className="bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-bold py-1.5 px-3 rounded-lg flex items-center gap-1 transition-all active:scale-95 shadow-sm"
                              title="Quick Adjust Stock (Opens Dialog Control)"
                            >
                              <Sliders size={13} /> Adjust
                            </button>
                            <button 
                              onClick={() => deleteItem(item.id)}
                              className="text-rose-500 hover:text-rose-700 transition-colors p-1.5 hover:bg-rose-50 rounded-lg flex items-center justify-center mouse-pointer"
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-20 text-center">
                      <Package size={48} className="mx-auto text-slate-200 mb-4" />
                      <p className="text-slate-400">No medications found in inventory matching your search.</p>
                      <button 
                        onClick={() => setIsAddModalOpen(true)}
                        className="mt-4 text-amber-600 font-bold hover:underline"
                      >
                        Add your first medication
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isAddModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white rounded-[2.5rem] p-8 max-w-xl w-full shadow-2xl overflow-hidden"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-black text-slate-800 tracking-tight italic uppercase">Add Batch</h2>
                <button onClick={() => setIsAddModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
                  <X />
                </button>
              </div>

              <form onSubmit={handleAddBatch} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Brand Name</label>
                    <input 
                      required
                      type="text" 
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                      value={newBatch.name}
                      onChange={e => setNewBatch({...newBatch, name: e.target.value})}
                      placeholder="e.g. Paracetamol"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Generic Name</label>
                    <input 
                      required
                      type="text" 
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                      value={newBatch.genericName}
                      onChange={e => setNewBatch({...newBatch, genericName: e.target.value})}
                      placeholder="e.g. Acetaminophen"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Stock</label>
                    <input 
                      required
                      type="number" 
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                      value={newBatch.stock}
                      onChange={e => setNewBatch({...newBatch, stock: parseInt(e.target.value) || 0})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Unit Price ($)</label>
                    <input 
                      required
                      type="number" 
                      step="0.01"
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                      value={newBatch.price}
                      onChange={e => setNewBatch({...newBatch, price: parseFloat(e.target.value) || 0})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Batch #</label>
                    <input 
                      required
                      type="text" 
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                      value={newBatch.batchNumber}
                      onChange={e => setNewBatch({...newBatch, batchNumber: e.target.value})}
                      placeholder="BT-1234"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Expiry Date</label>
                  <input 
                    required
                    type="date" 
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                    value={newBatch.expiryDate}
                    onChange={e => setNewBatch({...newBatch, expiryDate: e.target.value})}
                  />
                </div>

                <button 
                  type="submit"
                  className="w-full bg-amber-600 text-white font-black py-4 rounded-xl shadow-lg shadow-amber-200 mt-4 hover:bg-amber-700 transition-all uppercase tracking-widest text-sm"
                >
                  Confirm Entry
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}

        {adjustingItem && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl overflow-hidden"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-2">
                  <div className="p-2.5 bg-amber-100 text-amber-700 rounded-2xl">
                    <Sliders size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 tracking-tight leading-none uppercase italic">Quick Adjust</h2>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Instant Stock Counter</p>
                  </div>
                </div>
                <button 
                  onClick={() => setAdjustingItem(null)} 
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400 hover:text-slate-600"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-5 bg-slate-50 border border-slate-100 rounded-2xl mb-6">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Target Medication</p>
                <p className="font-bold text-slate-800 text-base">{adjustingItem.name}</p>
                <div className="flex justify-between text-xs mt-2 text-slate-500 font-mono">
                  <span>Composition: {adjustingItem.genericName}</span>
                  <span>Batch: {adjustingItem.batchNumber}</span>
                </div>
              </div>

              <form onSubmit={handleQuickAdjust} className="space-y-6">
                <div className="flex flex-col items-center justify-center bg-slate-50 border border-slate-100 rounded-3xl p-6">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Adjust Stock Quantity</span>
                  
                  <div className="flex items-center gap-4">
                    <button 
                      type="button"
                      onClick={() => setAdjustStockVal(prev => Math.max(0, prev - 1))}
                      className="w-12 h-12 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-slate-700 hover:text-rose-600 font-black rounded-2xl shadow-sm flex items-center justify-center transition-all active:scale-95"
                    >
                      <Minus size={18} />
                    </button>
                    
                    <input 
                      type="number" 
                      min={0}
                      className="w-32 bg-white border border-slate-200 rounded-2xl py-3 text-center text-3xl font-black focus:ring-2 focus:ring-amber-500 outline-none text-slate-800"
                      value={adjustStockVal}
                      onChange={e => setAdjustStockVal(parseInt(e.target.value) || 0)}
                    />

                    <button 
                      type="button"
                      onClick={() => setAdjustStockVal(prev => prev + 1)}
                      className="w-12 h-12 bg-white hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-slate-700 hover:text-teal-600 font-black rounded-2xl shadow-sm flex items-center justify-center transition-all active:scale-95"
                    >
                      <Plus size={18} />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 w-full mt-6">
                    <button 
                      type="button" 
                      onClick={() => setAdjustStockVal(prev => Math.max(0, prev - 10))}
                      className="py-2.5 bg-white hover:bg-slate-100 text-slate-600 dark:text-slate-300 text-xs font-black rounded-xl border border-slate-200 shadow-sm transition-all active:scale-95"
                    >
                      -10
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setAdjustStockVal(adjustingItem.stock)}
                      className="py-2.5 bg-white hover:bg-slate-100 text-slate-600 dark:text-slate-300 text-xs font-black rounded-xl border border-slate-200 shadow-sm transition-all active:scale-95"
                    >
                      Reset
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setAdjustStockVal(prev => prev + 10)}
                      className="py-2.5 bg-white hover:bg-slate-100 text-slate-600 dark:text-slate-300 text-xs font-black rounded-xl border border-slate-200 shadow-sm transition-all active:scale-95"
                    >
                      +10
                    </button>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setAdjustingItem(null)}
                    className="flex-1 py-3 border border-slate-200 hover:bg-slate-50 text-slate-500 rounded-2xl text-xs font-black uppercase tracking-widest transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 bg-amber-600 text-white font-black py-4 rounded-2xl shadow-lg shadow-amber-200 hover:bg-amber-700 transition-all uppercase tracking-widest text-xs"
                  >
                    Save Stock
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
        {poModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white rounded-[2.5rem] p-8 max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-rose-100 text-rose-700 rounded-2xl">
                    <Package size={22} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 tracking-tight leading-none uppercase italic">Auto-Restock Purchase Order</h2>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Generated for SKUs below threshold ({config.lowStockThreshold} units)</p>
                  </div>
                </div>
                <button 
                  onClick={() => setPoModalOpen(false)} 
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400 hover:text-slate-600"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto pr-2 space-y-3 mb-6">
                {generatedPoItems.length > 0 ? (
                  generatedPoItems.map((item, idx) => (
                    <div key={idx} className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-800 text-sm">{item.name}</p>
                        <p className="text-xs text-slate-500 font-mono">Current Stock: <strong className="text-rose-600">{item.stock}</strong> | Min: {item.minStock}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-black text-indigo-600 uppercase tracking-wider block">+ {item.reorderQty} units</span>
                        <span className="text-xs font-bold text-slate-500">${item.estimatedCost?.toFixed(2)} est.</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-10 text-center text-slate-400 font-medium">
                    All inventory stock levels are optimal! No items currently fall below the reorder threshold.
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Total Estimated PO Cost</span>
                  <span className="text-xl font-black text-slate-800">${generatedPoItems.reduce((acc, i) => acc + (i.estimatedCost || 0), 0).toFixed(2)}</span>
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setPoModalOpen(false)}
                    className="px-5 py-3 border border-slate-200 hover:bg-slate-50 text-slate-500 rounded-2xl text-xs font-black uppercase tracking-widest transition-all"
                  >
                    Close
                  </button>
                  {generatedPoItems.length > 0 && (
                    <button 
                      type="button"
                      onClick={() => {
                        alert("Purchase Order generated and sent to procurement dispatch!");
                        setPoModalOpen(false);
                      }}
                      className="px-6 py-3 bg-rose-600 text-white font-black rounded-2xl shadow-lg shadow-rose-200 hover:bg-rose-700 transition-all uppercase tracking-widest text-xs"
                    >
                      Dispatch PO
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
