import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db, auth, handleFirestoreError, OperationType } from '../../firebase';
import { 
  collection, 
  query, 
  getDocs, 
  doc, 
  updateDoc, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  orderBy
} from 'firebase/firestore';
import { 
  ArrowLeft, 
  Truck, 
  AlertTriangle, 
  Package, 
  Plus, 
  Minus, 
  DollarSign, 
  CheckCircle2, 
  TrendingUp, 
  Clock, 
  ShieldCheck,
  Search,
  ShoppingCart,
  Building,
  RefreshCw
} from 'lucide-react';
import { Link } from 'react-router-dom';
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

interface ProcurementOrder {
  id: string;
  medicationName: string;
  medicationId: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  distributor: string;
  status: 'ordered' | 'received';
  createdAt: any;
}

const DISTRIBUTORS = [
  { name: 'Global Apothecary Wholesalers', deliveryDays: 2, trustScore: '99%' },
  { name: 'McKesson Prime Direct', deliveryDays: 1, trustScore: '98%' },
  { name: 'Cardinal Health Solutions', deliveryDays: 3, trustScore: '95%' },
  { name: 'AmerisourceBergen Biopharma', deliveryDays: 2, trustScore: '97%' }
];

export default function PharmacistProcurement() {
  const { currentUser, isDemoSession } = useAuth();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [orders, setOrders] = useState<ProcurementOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [orderingItem, setOrderingItem] = useState<InventoryItem | null>(null);
  
  // Form states
  const [orderQty, setOrderQty] = useState<number>(100);
  const [selectedDistributor, setSelectedDistributor] = useState<string>(DISTRIBUTORS[0].name);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Config for threshold
  const [pmsConfig, setPmsConfig] = useState<any>({
    lowStockThreshold: 15
  });

  useEffect(() => {
    const saved = localStorage.getItem('pharma_pms_config_v1');
    if (saved) {
      try {
        setPmsConfig(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse PMS config:", e);
      }
    }
  }, []);

  // Sync inventories
  useEffect(() => {
    if (!currentUser) return;
    if (isDemoSession || !auth.currentUser) {
      setInventory([
        { id: 'inv-1', name: 'Amoxicillin 500mg', genericName: 'Amoxicillin Trihydrate', stock: 8, minStock: 25, expiryDate: '2026-08-15', batchNumber: 'AMX-2026-01', price: 14.50 },
        { id: 'inv-2', name: 'Paracetamol 650mg', genericName: 'Acetaminophen', stock: 120, minStock: 30, expiryDate: '2027-02-28', batchNumber: 'PCT-2026-88', price: 4.20 },
        { id: 'inv-3', name: 'Metformin 850mg', genericName: 'Metformin Hydrochloride', stock: 5, minStock: 20, expiryDate: '2026-09-01', batchNumber: 'MTF-2026-04', price: 18.00 },
        { id: 'inv-4', name: 'Atorvastatin 20mg', genericName: 'Atorvastatin Calcium', stock: 45, minStock: 15, expiryDate: '2026-08-05', batchNumber: 'ATV-2026-12', price: 32.00 }
      ]);
      setOrders([
        {
          id: 'po-demo-01',
          medicationName: 'Amoxicillin 500mg',
          medicationId: 'inv-1',
          quantity: 100,
          unitPrice: 14.50,
          totalPrice: 1450.00,
          distributor: 'Global Apothecary Wholesalers',
          status: 'ordered',
          createdAt: new Date()
        }
      ]);
      setLoading(false);
      return;
    }

    const q = collection(db, 'inventory');
    const unsubInv = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryItem));
      setInventory(items);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'inventory');
    });

    // Sync procurement orders
    const qOrders = query(collection(db, 'procurement_orders'));
    const unsubOrders = onSnapshot(qOrders, (snapshot) => {
      const items = snapshot.docs.map(doc => {
        const dData = doc.data();
        return { 
          id: doc.id, 
          ...dData,
          createdAt: dData.createdAt?.toDate ? dData.createdAt.toDate() : new Date()
        } as ProcurementOrder;
      });
      // Sort orders descending by date
      items.sort((a,b) => b.createdAt.getTime() - a.createdAt.getTime());
      setOrders(items);
    });

    return () => {
      unsubInv();
      unsubOrders();
    };
  }, [currentUser, isDemoSession]);

  const isLowStock = (item: InventoryItem) => {
    const limit = item.minStock !== undefined ? item.minStock : (pmsConfig.lowStockThreshold || 15);
    return item.stock < limit;
  };

  const lowStockItems = inventory.filter(isLowStock);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderingItem) return;

    setSubmitting(true);
    try {
      const totalPrice = orderQty * (orderingItem.price * 0.85); // 15% wholesale discount

      await addDoc(collection(db, 'procurement_orders'), {
        medicationName: orderingItem.name,
        medicationId: orderingItem.id,
        quantity: orderQty,
        unitPrice: +(orderingItem.price * 0.85).toFixed(2),
        totalPrice: +totalPrice.toFixed(2),
        distributor: selectedDistributor,
        status: 'ordered',
        createdAt: serverTimestamp()
      });

      // Show some user feedback/success
      setOrderingItem(null);
      setOrderQty(100);
    } catch (err) {
      console.error("Failed to place purchase order:", err);
      alert("Error submitting procurement purchase order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReceiveShipment = async (order: ProcurementOrder) => {
    try {
      // 1. Update order status to received
      await updateDoc(doc(db, 'procurement_orders', order.id), {
        status: 'received',
        updatedAt: serverTimestamp()
      });

      // 2. Increment stock in inventory
      const matchedItem = inventory.find(i => i.id === order.medicationId);
      if (matchedItem) {
        await updateDoc(doc(db, 'inventory', order.medicationId), {
          stock: matchedItem.stock + order.quantity,
          updatedAt: serverTimestamp()
        });
      } else {
        // If underlying inventory doc was removed, we recreate or alert
        alert("The inventory item no longer exists, but the order is marked received.");
      }
    } catch (err) {
      console.error("Failed to confirm shipment delivery:", err);
      alert("Error confirming shipment reception");
    }
  };

  const filteredLowStock = lowStockItems.filter(item => 
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    item.genericName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <NavigationHeader />

        {/* Header Block */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
          <div>
            <div className="flex items-center gap-2 text-amber-600 font-bold mb-1">
              <Truck size={18} />
              <span className="uppercase text-xs tracking-wider">PHARMACY SUPPLY CHAIN PROVENANCE</span>
            </div>
            <h1 className="text-4xl font-black text-slate-800 tracking-tight uppercase italic font-sans">
              Procurement & Wholesalers Interface
            </h1>
            <p className="text-slate-600 max-w-2xl">
              Automatic alert triggers link low stock thresholds with certified pharmaceutical wholesalers. Create purchase orders and ingest shipments.
            </p>
          </div>
          <Link 
            to="/" 
            className="self-start md:self-auto px-5 py-3 bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-sm transition-all active:scale-95"
          >
            <ArrowLeft size={16} /> Return to PMS
          </Link>
        </div>

        {/* Status Panels Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* LEFT: Triggered Low Stock alerts & catalog selectors */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white/70 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2.5rem] p-6 md:p-8">
              
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                  <h2 className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic flex items-center gap-2">
                    <AlertTriangle className="text-rose-500" size={24} />
                    Triggered Low Stock Alerts
                  </h2>
                  <p className="text-xs text-slate-500 font-bold uppercase mt-1">
                    Below Current Threshold Limits
                  </p>
                </div>
                
                <div className="relative">
                  <Search className="absolute left-3.5 top-2.5 text-slate-400 w-4 h-4" />
                  <input 
                    type="text" 
                    placeholder="Search low items..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold outline-none focus:bg-white focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              {loading ? (
                <div className="py-20 text-center">
                  <div className="animate-spin h-8 w-8 border-t-2 border-amber-600 rounded-full mx-auto mb-2"></div>
                  <p className="text-slate-400 uppercase text-[10px] tracking-widest font-bold">Querying threshold records...</p>
                </div>
              ) : filteredLowStock.length > 0 ? (
                <div className="space-y-3">
                  {filteredLowStock.map((item) => {
                    const threshold = item.minStock !== undefined ? item.minStock : (pmsConfig.lowStockThreshold || 15);
                    const isSlightlySelected = orderingItem?.id === item.id;
                    
                    return (
                      <div 
                        key={item.id}
                        className={`p-5 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                          isSlightlySelected 
                            ? 'bg-amber-600/10 border-amber-400 shadow-md scale-[1.01]' 
                            : 'bg-slate-50/50 border-slate-100 hover:bg-white hover:border-amber-200'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-slate-800 text-base">{item.name}</h3>
                            <span className="text-[10px] font-mono bg-rose-50 text-rose-600 border border-rose-100 font-black uppercase px-2 py-0.5 rounded">
                              Stock: {item.stock} / Min: {threshold}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 font-medium">{item.genericName}</p>
                          <div className="flex items-center gap-3 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                            <span>Batch: {item.batchNumber}</span>
                            <span>•</span>
                            <span>Wholesale Cost: ${(item.price * 0.85).toFixed(2)}</span>
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            setOrderingItem(item);
                            setOrderQty(Math.max(50, (threshold - item.stock) < 100 ? 100 : Math.ceil((threshold - item.stock) / 50) * 50));
                          }}
                          className={`px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 shrink-0 ${
                            isSlightlySelected 
                              ? 'bg-amber-600 text-white shadow-lg' 
                              : 'bg-white border border-slate-200 text-amber-700 hover:bg-amber-50 hover:border-amber-300'
                          }`}
                        >
                          <ShoppingCart size={13} /> {isSlightlySelected ? 'Ordering...' : 'Select to Order'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-16 text-center border-2 border-dashed border-slate-100 rounded-3xl">
                  <div className="w-16 h-16 bg-slate-50 text-slate-300 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-slate-50">
                    <ShieldCheck size={32} />
                  </div>
                  <h4 className="text-base font-black text-slate-500 uppercase tracking-tight">Supply Chain Secure</h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                    Zero items fall below their defined minStock thresholds. Everything is fully cataloged and stocked.
                  </p>
                </div>
              )}
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-900 text-white rounded-[2rem] p-6 shadow-xl relative overflow-hidden group">
                <div className="absolute right-[-10%] bottom-[-10%] opacity-15 pointer-events-none group-hover:scale-110 transition-transform text-white">
                  <Truck size={100} />
                </div>
                <h3 className="text-xs font-black text-amber-400 uppercase tracking-wider mb-2">Transit Shipments</h3>
                <p className="text-3xl font-black font-mono tracking-tighter">
                  {orders.filter(o => o.status === 'ordered').length}
                </p>
                <p className="text-[10px] text-slate-300 font-semibold mt-1">Pending bulk reception from distributors</p>
              </div>

              <div className="bg-white border border-slate-100 rounded-[2rem] p-6 shadow-xl relative overflow-hidden group">
                <div className="absolute right-[-10%] bottom-[-10%] opacity-10 pointer-events-none group-hover:scale-110 transition-transform text-slate-400">
                  <CheckCircle2 size={100} />
                </div>
                <h3 className="text-xs font-black text-teal-600 uppercase tracking-wider mb-2">Orders Completed</h3>
                <p className="text-3xl font-black font-mono tracking-tighter">
                  {orders.filter(o => o.status === 'received').length}
                </p>
                <p className="text-[10px] text-slate-400 font-semibold mt-1">Successfully ingested & restocked</p>
              </div>
            </div>
          </div>

          {/* RIGHT: Active Order Submission Block & Procured Shipments stream */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Purchase Order Placement Panel */}
            <div className="bg-white/70 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2.5rem] p-6 md:p-8">
              <h2 className="text-xl font-bold text-slate-800 tracking-tight mb-4 uppercase italic">
                Formulate Purchase Order
              </h2>

              <AnimatePresence mode="wait">
                {orderingItem ? (
                  <motion.form 
                    key={orderingItem.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    onSubmit={handlePlaceOrder} 
                    className="space-y-4"
                  >
                    <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl">
                      <p className="text-[9px] font-black text-amber-800 uppercase tracking-widest leading-none mb-1.5">Target item</p>
                      <h4 className="font-extrabold text-slate-800 text-sm">{orderingItem.name}</h4>
                      <p className="text-xs text-slate-500 font-semibold mb-2">{orderingItem.genericName}</p>
                      <div className="flex justify-between items-center text-[10px] font-mono bg-white border border-amber-100 p-2 rounded-xl">
                        <span className="text-slate-400 font-black">Wholesale discount (15%):</span>
                        <span className="text-emerald-600 font-black">${(orderingItem.price * 0.85).toFixed(2)} / unit</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Distributor Wholesaler</label>
                      <select
                        value={selectedDistributor}
                        onChange={(e) => setSelectedDistributor(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500 outline-none"
                      >
                        {DISTRIBUTORS.map((dist) => (
                          <option key={dist.name} value={dist.name}>
                            {dist.name} ({dist.deliveryDays}d Deliv • Trust: {dist.trustScore})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Order Volume (units)</label>
                      <div className="flex items-center gap-3 bg-slate-50 border border-slate-100 rounded-xl p-1">
                        <button
                          type="button"
                          onClick={() => setOrderQty(q => Math.max(50, q - 50))}
                          className="w-10 h-10 bg-white border border-slate-200 text-slate-500 hover:text-slate-800 rounded-lg flex items-center justify-center font-bold"
                        >
                          <Minus size={14} />
                        </button>
                        <input 
                          type="number"
                          value={orderQty}
                          onChange={(e) => setOrderQty(Math.max(1, parseInt(e.target.value) || 0))}
                          className="flex-1 text-center bg-transparent border-none outline-none font-mono font-black text-slate-700"
                        />
                        <button
                          type="button"
                          onClick={() => setOrderQty(q => q + 50)}
                          className="w-10 h-10 bg-white border border-slate-200 text-slate-500 hover:text-slate-800 rounded-lg flex items-center justify-center font-bold"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Cost Preview */}
                    <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex justify-between items-center">
                      <div>
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Estimated Cost</span>
                        <span className="text-xs text-slate-400 font-bold">Volume x ${(orderingItem.price * 0.85).toFixed(2)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-xl font-black text-slate-800 font-mono">
                          ${(orderQty * (orderingItem.price * 0.85)).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setOrderingItem(null)}
                        className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-black uppercase tracking-wider text-slate-500 transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex-[2] py-3 bg-amber-600 hover:bg-amber-700 disabled:opacity-70 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-600/20 transition-all flex items-center justify-center gap-1"
                      >
                        <ShoppingCart size={14} /> Transmit Purchase Order
                      </button>
                    </div>
                  </motion.form>
                ) : (
                  <motion.div 
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-10 border border-dashed border-slate-200 rounded-3xl text-center"
                  >
                    <Building className="mx-auto text-slate-300 mb-3" size={32} />
                    <p className="text-xs font-black text-slate-400 uppercase tracking-wider">No Item Selected</p>
                    <p className="text-[10px] text-slate-400 mt-1">Select an item from the Low Stock alerts list to configure a wholesalers purchase order.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Procurement Stream Orders Log */}
            <div className="bg-white/70 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2.5rem] p-6 md:p-8">
              <h2 className="text-xl font-bold text-slate-800 tracking-tight mb-4 uppercase italic">
                Procured Shipments Log
              </h2>

              <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1 scrollbar-thin">
                {orders.length > 0 ? (
                  orders.map((order) => {
                    const isDelivered = order.status === 'received';
                    return (
                      <div 
                        key={order.id}
                        className={`p-4 border rounded-2xl flex flex-col gap-3 transition-all ${
                          isDelivered 
                            ? 'bg-slate-50 border-slate-100 opacity-80' 
                            : 'bg-indigo-50/40 border-indigo-100 shadow-sm'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-extrabold text-slate-800 text-sm leading-tight">{order.medicationName}</h4>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">{order.distributor}</p>
                          </div>
                          
                          <span className={`text-[9px] font-black uppercase tracking-wider py-1 px-2.5 rounded-md ${
                            isDelivered ? 'bg-slate-200 text-slate-600' : 'bg-indigo-100 text-indigo-800 animate-pulse'
                          }`}>
                            {order.status === 'ordered' ? 'In Transit' : 'Ingested'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-[10px] font-bold text-slate-500 font-mono bg-white border border-slate-100/50 p-2.5 rounded-xl">
                          <div>Volume: <span className="text-slate-800">{order.quantity} units</span></div>
                          <div>Value: <span className="text-slate-800">${order.totalPrice.toFixed(2)}</span></div>
                          <div className="col-span-2">Ordered: <span className="text-slate-800">{order.createdAt instanceof Date ? order.createdAt.toLocaleTimeString() : 'Recent'} {order.createdAt instanceof Date ? order.createdAt.toLocaleDateString() : ''}</span></div>
                        </div>

                        {!isDelivered && (
                          <button
                            onClick={() => handleReceiveShipment(order)}
                            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-sm shadow-indigo-100"
                          >
                            <CheckCircle2 size={13} strokeWidth={2.5} /> Check-In Shipment & Restock
                          </button>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="py-12 text-center opacity-40">
                    <Clock size={32} className="mx-auto text-slate-300 mb-2" />
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">No Procurement History</p>
                  </div>
                )}
              </div>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
}
