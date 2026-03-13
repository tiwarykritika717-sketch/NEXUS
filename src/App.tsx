import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { 
  LayoutDashboard, 
  Users, 
  Hotel, 
  QrCode, 
  UserPlus, 
  ClipboardList, 
  CreditCard, 
  Settings, 
  LogOut,
  Menu,
  X,
  Search,
  Plus,
  ChevronRight,
  Home,
  MapPin,
  Phone,
  Mail,
  Briefcase,
  FileText,
  Camera,
  AlertCircle,
  Clock,
  CheckCircle2,
  Utensils,
  UserCheck,
  Database,
  Trash2,
  Edit,
  Info,
  Wifi,
  Coffee,
  Archive,
  Package,
  Calendar,
  Share2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db } from './firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { collection, onSnapshot, query, where, addDoc, updateDoc, doc, serverTimestamp, deleteDoc, getDocs, setDoc } from 'firebase/firestore';

import { utils, writeFile } from 'xlsx';

// --- Types ---
interface Resident {
  id: string;
  fullName: string;
  mobile: string;
  email: string;
  occupation: string;
  bedId?: string;
  status: 'in' | 'out';
  photoUrl?: string;
  qrCode?: string;
  monthlyRent?: number;
}

interface Hostel {
  id: string;
  name: string;
  address: string;
}

interface RoomCategory {
  id: string;
  name: string;
  basePrice: number;
  capacity: number;
  amenities: string[];
}

interface Block {
  id: string;
  hostelId: string;
  name: string;
}

interface Room {
  id: string;
  blockId: string;
  roomNumber: string;
  categoryId: string;
  status: 'available' | 'occupied' | 'repair';
  floor?: string;
}

interface Bed {
  id: string;
  roomId: string;
  bedNumber: string;
  residentId?: string;
  status: 'available' | 'occupied' | 'repair';
}

interface Parcel {
  id: string;
  residentId: string;
  courierService: string;
  trackingNumber: string;
  receivedDate: any;
  status: 'received' | 'delivered';
  deliveredDate?: any;
}

interface Visitor {
  id: string;
  name: string;
  phone: string;
  residentId: string;
  purpose: string;
  checkInTime: any;
  checkOutTime?: any;
}

interface LeaveRequest {
  id: string;
  residentId: string;
  startDate: string;
  endDate: string;
  reason: string;
  destination: string;
  status: 'pending' | 'approved' | 'rejected';
  appliedAt: any;
}

interface Transaction {
  id: string;
  residentId: string;
  amount: number;
  type: 'rent' | 'fine' | 'other';
  method: 'cash' | 'upi' | 'card';
  date: any;
  receiptNumber: string;
  transactionId?: string;
}

interface HostelSettings {
  id: string;
  lateTime: string;
  checkInTime: string;
}

// --- Components ---

const shareReceiptOnWhatsApp = (tx: Transaction, resident?: Resident) => {
  const message = `*HostelHub Pro - Payment Receipt*\n\n` +
    `*Receipt No:* #${tx.receiptNumber}\n` +
    `*Date:* ${tx.date?.toDate().toLocaleDateString()}\n` +
    `*Resident:* ${resident?.fullName || 'Unknown'}\n` +
    `*Type:* ${tx.type.toUpperCase()}\n` +
    `*Method:* ${tx.method.toUpperCase()} ${tx.transactionId ? `(${tx.transactionId})` : ''}\n` +
    `*Amount:* ₹${tx.amount.toLocaleString()}\n\n` +
    `Thank you for your payment!`;
  
  const whatsappUrl = `https://wa.me/${resident?.mobile?.replace(/\D/g, '') || ''}?text=${encodeURIComponent(message)}`;
  window.open(whatsappUrl, '_blank');
};

const Sidebar = ({ isOpen, setIsOpen, onLogout }: { isOpen: boolean, setIsOpen: (v: boolean) => void, onLogout: () => void }) => {
  const location = useLocation();
  const menuItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/' },
    { icon: Users, label: 'Residents', path: '/residents' },
    { icon: UserPlus, label: 'Add Resident', path: '/add-resident' },
    { icon: Hotel, label: 'Infrastructure', path: '/infrastructure' },
    { icon: QrCode, label: 'Attendance', path: '/attendance' },
    { icon: ClipboardList, label: 'Leave & Visitors', path: '/operations' },
    { icon: Package, label: 'Parcels', path: '/parcels' },
    { icon: CreditCard, label: 'Accounting', path: '/accounting' },
    { icon: Settings, label: 'Settings', path: '/settings' },
  ];

  return (
    <>
      <div className={`fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsOpen(false)} />
      <aside className={`fixed top-0 left-0 h-full bg-zinc-900 text-zinc-400 w-64 z-50 transform transition-transform duration-300 lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6 flex items-center gap-3 border-b border-zinc-800">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-zinc-900 font-bold">H</div>
          <span className="text-white font-bold text-xl tracking-tight">HostelHub Pro</span>
        </div>
        <nav className="p-4 space-y-1">
          {menuItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive ? 'bg-emerald-500/10 text-emerald-500' : 'hover:bg-zinc-800 hover:text-white'}`}
              >
                <item.icon size={20} />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="absolute bottom-0 left-0 w-full p-4 border-t border-zinc-800">
          <button onClick={onLogout} className="flex items-center gap-3 px-4 py-3 w-full rounded-xl hover:bg-zinc-800 hover:text-white transition-all">
            <LogOut size={20} />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

const SettingsPage = () => {
  const [settings, setSettings] = useState<HostelSettings | null>(null);
  const [lateTime, setLateTime] = useState('22:00');
  const [checkInTime, setCheckInTime] = useState('06:00');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return onSnapshot(doc(db, 'settings', 'hostel_config'), (doc) => {
      if (doc.exists()) {
        const data = doc.data() as HostelSettings;
        setSettings(data);
        setLateTime(data.lateTime);
        setCheckInTime(data.checkInTime);
      }
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateDoc(doc(db, 'settings', 'hostel_config'), {
        lateTime,
        checkInTime
      });
      alert('Settings updated successfully!');
    } catch (e) {
      // If doc doesn't exist, create it
      try {
        await addDoc(collection(db, 'settings'), {
          id: 'hostel_config',
          lateTime,
          checkInTime
        });
      } catch (err) {
        console.error(err);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-zinc-900">Hostel Settings</h1>
        <p className="text-zinc-500">Configure hostel timings and rules.</p>
      </header>

      <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-zinc-100">
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-bold text-zinc-700">Late Mark Timing</label>
              <input 
                type="time" 
                value={lateTime}
                onChange={(e) => setLateTime(e.target.value)}
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <p className="text-xs text-zinc-400">Residents checking in after this time will be marked as 'Late'.</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-zinc-700">Morning Check-In Start</label>
              <input 
                type="time" 
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <p className="text-xs text-zinc-400">Standard check-in time for residents.</p>
            </div>
          </div>

          <button 
            type="submit" 
            disabled={saving}
            className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </form>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const [stats, setStats] = useState({ total: 0, present: 0, availableBeds: 0, revenue: 0 });
  const [hasHostels, setHasHostels] = useState<boolean | null>(null);

  const seedData = async () => {
    try {
      // 1. Categories
      const cat1 = await addDoc(collection(db, 'roomCategories'), {
        name: 'Standard (4 Bed)',
        basePrice: 6500,
        capacity: 4,
        amenities: ['WiFi', 'Common Washroom', 'Cleaning']
      });
      const cat2 = await addDoc(collection(db, 'roomCategories'), {
        name: 'Premium (2 Bed)',
        basePrice: 9500,
        capacity: 2,
        amenities: ['WiFi', 'Attached Washroom', 'AC', 'Cleaning']
      });

      // 2. Hostels (Matching Image)
      const h1 = await addDoc(collection(db, 'hostels'), {
        name: 'Main Hostel',
        address: 'Sector 12, Education Hub'
      });
      const h2 = await addDoc(collection(db, 'hostels'), {
        name: 'Annex Block',
        address: 'Sector 14, Education Hub'
      });
      const h3 = await addDoc(collection(db, 'hostels'), {
        name: 'Girls Wing',
        address: 'Sector 15, Education Hub'
      });

      // 3. Blocks
      const b1 = await addDoc(collection(db, 'blocks'), {
        hostelId: h1.id,
        name: 'Block A - Ground Floor'
      });

      // 4. Rooms (101 to 112 as per image)
      const roomStatuses: Record<string, 'available' | 'occupied' | 'repair'> = {
        '101': 'occupied',
        '102': 'available',
        '103': 'available',
        '104': 'available',
        '105': 'available',
        '106': 'occupied',
        '107': 'available',
        '108': 'repair',
        '109': 'available',
        '110': 'available',
        '111': 'occupied',
        '112': 'available'
      };

      for (const [roomNum, status] of Object.entries(roomStatuses)) {
        const rRef = await addDoc(collection(db, 'rooms'), {
          blockId: b1.id,
          roomNumber: roomNum,
          categoryId: cat1.id,
          status: status
        });

        // Add 4 beds for each room (Standard category)
        for (let i = 1; i <= 4; i++) {
          const bedStatus = status === 'occupied' && i === 1 ? 'occupied' : (status === 'repair' ? 'repair' : 'available');
          const bedRef = await addDoc(collection(db, 'beds'), {
            roomId: rRef.id,
            bedNumber: `${roomNum}-${String.fromCharCode(64 + i)}`,
            status: bedStatus
          });

          if (bedStatus === 'occupied') {
            const res = await addDoc(collection(db, 'residents'), {
              fullName: `Resident ${roomNum}`,
              mobile: `9000000${roomNum}`,
              email: `res${roomNum}@example.com`,
              occupation: 'Student',
              status: 'in',
              bedId: bedRef.id,
              createdAt: serverTimestamp()
            });
            await updateDoc(doc(db, 'beds', bedRef.id), { residentId: res.id });
          }
        }
      }

      // 5. Settings
      await setDoc(doc(db, 'settings', 'hostel_config'), {
        lateTime: '21:00',
        checkInTime: '06:00'
      });

      alert('Data from image seeded successfully!');
    } catch (err) {
      console.error(err);
      alert('Error seeding data');
    }
  };

  useEffect(() => {
    const unsubHostels = onSnapshot(collection(db, 'hostels'), (snap) => {
      setHasHostels(snap.docs.length > 0);
    });
    const unsubResidents = onSnapshot(collection(db, 'residents'), (snap) => {
      const total = snap.docs.length;
      const present = snap.docs.filter(d => d.data().status === 'in').length;
      setStats(prev => ({ ...prev, total, present }));
    });
    const unsubBeds = onSnapshot(collection(db, 'beds'), (snap) => {
      const availableBeds = snap.docs.filter(d => d.data().status === 'available').length;
      setStats(prev => ({ ...prev, availableBeds }));
    });
    const unsubPayments = onSnapshot(collection(db, 'payments'), (snap) => {
      const revenue = snap.docs.reduce((acc, doc) => acc + (doc.data().amount || 0), 0);
      setStats(prev => ({ ...prev, revenue }));
    });

    return () => {
      unsubHostels();
      unsubResidents();
      unsubBeds();
      unsubPayments();
    };
  }, []);

  return (
    <div className="space-y-8">
      {hasHostels === false && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-8 bg-emerald-500 rounded-[2.5rem] text-zinc-900 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl shadow-emerald-500/20"
        >
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 bg-white/20 rounded-3xl flex items-center justify-center">
              <Database size={32} />
            </div>
            <div>
              <h2 className="text-2xl font-black">Initialize Your System</h2>
              <p className="font-medium opacity-80">Populate your hostel management system with the sample data from the preview.</p>
            </div>
          </div>
          <button 
            onClick={seedData}
            className="px-8 py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all shadow-lg whitespace-nowrap"
          >
            Add The Data Now
          </button>
        </motion.div>
      )}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Dashboard</h1>
          <div className="flex items-center gap-4">
            <p className="text-zinc-500">Welcome back, here's what's happening today.</p>
            <button 
              onClick={seedData}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-100 text-emerald-700 rounded-xl text-xs font-bold hover:bg-emerald-200 transition-all uppercase tracking-wider shadow-sm"
            >
              <Database size={14} />
              Seed Sample Data
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 px-4 py-2 bg-white rounded-2xl border border-zinc-100 shadow-sm">
          <Utensils size={18} className="text-emerald-500" />
          <span className="text-sm font-bold text-zinc-900">Mess: Breakfast Served</span>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Total Residents', value: stats.total.toString(), icon: Users, color: 'bg-blue-500' },
          { label: 'Currently In', value: stats.present.toString(), icon: UserCheck, color: 'bg-emerald-500' },
          { label: 'Vacant Beds', value: stats.availableBeds.toString(), icon: Hotel, color: 'bg-amber-500' },
          { label: 'Total Revenue', value: `₹${(stats.revenue / 1000).toFixed(1)}k`, icon: CreditCard, color: 'bg-purple-500' },
        ].map((stat, i) => (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            key={stat.label}
            className="bg-white p-6 rounded-3xl shadow-sm border border-zinc-100"
          >
            <div className={`w-12 h-12 ${stat.color} rounded-2xl flex items-center justify-center text-white mb-4`}>
              <stat.icon size={24} />
            </div>
            <p className="text-zinc-500 text-sm font-medium">{stat.label}</p>
            <h3 className="text-2xl font-bold text-zinc-900 mt-1">{stat.value}</h3>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-zinc-100">
          <h3 className="text-xl font-bold mb-6">Recent Activity</h3>
          <div className="space-y-6">
            {[1, 2, 3, 4].map((_, i) => (
              <div key={i} className="flex items-start gap-4">
                <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-500">
                  <Clock size={18} />
                </div>
                <div>
                  <p className="text-zinc-900 font-medium">Rahul Sharma checked in</p>
                  <p className="text-zinc-500 text-sm">Block A, Room 102 • 10:45 AM</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-zinc-100">
          <h3 className="text-xl font-bold mb-6">Room Availability</h3>
          <div className="space-y-4">
            {['Standard', 'Premium', 'Deluxe'].map((cat) => (
              <div key={cat} className="p-4 bg-zinc-50 rounded-2xl flex items-center justify-between">
                <div>
                  <p className="font-bold text-zinc-900">{cat} Rooms</p>
                  <p className="text-zinc-500 text-sm">4 beds per room</p>
                </div>
                <div className="text-right">
                  <p className="text-emerald-600 font-bold">5 Available</p>
                  <p className="text-zinc-400 text-xs">₹8,500/mo</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const ResidentList = () => {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [selectedResidentForProfile, setSelectedResidentForProfile] = useState<Resident | null>(null);

  useEffect(() => {
    const unsubResidents = onSnapshot(collection(db, 'residents'), (snapshot) => {
      setResidents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Resident)));
    });
    const unsubBeds = onSnapshot(collection(db, 'beds'), (snapshot) => {
      setBeds(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Bed)));
    });
    const unsubRooms = onSnapshot(collection(db, 'rooms'), (snapshot) => {
      setRooms(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Room)));
    });
    return () => {
      unsubResidents();
      unsubBeds();
      unsubRooms();
    };
  }, []);

  const getResidentLocation = (resident: Resident) => {
    if (!resident.bedId) return 'Not Assigned';
    const bed = beds.find(b => b.id === resident.bedId);
    if (!bed) return 'Bed Not Found';
    const room = rooms.find(r => r.id === bed.roomId);
    if (!room) return `Bed ${bed.bedNumber}`;
    return `Room ${room.roomNumber}, Bed ${bed.bedNumber}`;
  };

  return (
    <div className="space-y-8">
      {selectedResident && <IDCard resident={selectedResident} onClose={() => setSelectedResident(null)} />}
      
      {/* Resident Profile Modal */}
      <AnimatePresence>
        {selectedResidentForProfile && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              exit={{ scale: 0.9, opacity: 0 }} 
              className="bg-white w-full max-w-2xl rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden"
            >
              <button 
                onClick={() => setSelectedResidentForProfile(null)} 
                className="absolute top-6 right-6 p-2 hover:bg-zinc-100 rounded-full transition-all z-10"
              >
                <X />
              </button>

              <div className="flex flex-col md:flex-row gap-8 items-start">
                <div className="w-32 h-32 bg-zinc-100 rounded-[2rem] overflow-hidden shrink-0 shadow-inner">
                  {selectedResidentForProfile.photoUrl ? (
                    <img src={selectedResidentForProfile.photoUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Users className="w-full h-full p-8 text-zinc-300" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <h2 className="text-3xl font-bold text-zinc-900">{selectedResidentForProfile.fullName}</h2>
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                      selectedResidentForProfile.status === 'in' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                    }`}>
                      Currently {selectedResidentForProfile.status || 'out'}
                    </span>
                  </div>
                  <p className="text-zinc-500 font-medium text-lg mb-6">{selectedResidentForProfile.occupation}</p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 text-zinc-600">
                        <div className="w-8 h-8 bg-zinc-50 rounded-lg flex items-center justify-center"><Phone size={16} /></div>
                        <div>
                          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Mobile</p>
                          <p className="font-bold">{selectedResidentForProfile.mobile}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-zinc-600">
                        <div className="w-8 h-8 bg-zinc-50 rounded-lg flex items-center justify-center"><Mail size={16} /></div>
                        <div>
                          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Email</p>
                          <p className="font-bold">{selectedResidentForProfile.email || 'N/A'}</p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 text-zinc-600">
                        <div className="w-8 h-8 bg-zinc-50 rounded-lg flex items-center justify-center"><Hotel size={16} /></div>
                        <div>
                          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Accommodation</p>
                          <p className="font-bold">{getResidentLocation(selectedResidentForProfile)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-zinc-600">
                        <div className="w-8 h-8 bg-zinc-50 rounded-lg flex items-center justify-center"><CreditCard size={16} /></div>
                        <div>
                          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Monthly Rent</p>
                          <p className="font-bold text-emerald-600">₹{(selectedResidentForProfile.monthlyRent || 0).toLocaleString()}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-10 pt-10 border-t border-zinc-100 flex justify-end gap-3">
                <button 
                  onClick={() => {
                    const message = `Hello ${selectedResidentForProfile.fullName}, this is from Hostel Management.`;
                    window.open(`https://wa.me/${selectedResidentForProfile.mobile.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`, '_blank');
                  }}
                  className="flex items-center gap-2 px-6 py-3 bg-zinc-100 text-zinc-900 rounded-xl font-bold hover:bg-zinc-200 transition-all"
                >
                  <Share2 size={18} /> WhatsApp
                </button>
                <button 
                  onClick={() => setSelectedResidentForProfile(null)}
                  className="px-8 py-3 bg-zinc-900 text-white rounded-xl font-bold hover:bg-zinc-800 transition-all"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Residents</h1>
          <p className="text-zinc-500">Manage and view all hostel occupants.</p>
        </div>
        <Link to="/add-resident" className="flex items-center gap-2 px-6 py-3 bg-emerald-500 text-zinc-900 rounded-xl font-bold hover:bg-emerald-400 transition-all">
          <UserPlus size={20} />
          New Admission
        </Link>
      </header>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-zinc-100 flex items-center gap-3">
        <Search className="text-zinc-400" size={20} />
        <input 
          type="text" 
          placeholder="Search by name, mobile, or room..." 
          className="flex-1 bg-transparent outline-none text-zinc-900"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {residents.filter(r => (r.fullName || '').toLowerCase().includes(searchTerm.toLowerCase())).map((resident) => (
          <motion.div layout key={resident.id} className="bg-white p-6 rounded-3xl shadow-sm border border-zinc-100 hover:shadow-md transition-shadow">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 bg-zinc-100 rounded-2xl overflow-hidden">
                {resident.photoUrl ? <img src={resident.photoUrl} alt="" className="w-full h-full object-cover" /> : <Users className="w-full h-full p-4 text-zinc-300" />}
              </div>
              <div className="flex-1">
                <div className="flex justify-between items-start">
                  <h3 className="font-bold text-zinc-900">{resident.fullName}</h3>
                  <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest ${
                    resident.status === 'in' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                  }`}>
                    {resident.status || 'out'}
                  </span>
                </div>
                <p className="text-zinc-500 text-sm">{resident.occupation}</p>
              </div>
            </div>
            <div className="space-y-2 mb-6">
              <div className="flex items-center gap-2 text-sm text-zinc-600">
                <Phone size={14} /> {resident.mobile}
              </div>
              <div className="flex items-center gap-2 text-sm text-zinc-600">
                <Hotel size={14} /> {getResidentLocation(resident)}
              </div>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => setSelectedResidentForProfile(resident)}
                className="flex-1 py-2 bg-zinc-100 text-zinc-900 rounded-xl font-bold text-sm hover:bg-zinc-200 transition-all"
              >
                View Profile
              </button>
              <button 
                onClick={() => setSelectedResident(resident)}
                className="p-2 bg-zinc-100 text-zinc-900 rounded-xl hover:bg-zinc-200 transition-all"
              >
                <QrCode size={18} />
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

const ParcelManagement = () => {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newParcel, setNewParcel] = useState({ residentId: '', courierService: '', trackingNumber: '' });

  useEffect(() => {
    const unsubParcels = onSnapshot(collection(db, 'parcels'), (snap) => {
      setParcels(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Parcel)));
    });
    const unsubResidents = onSnapshot(collection(db, 'residents'), (snap) => {
      setResidents(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Resident)));
    });
    return () => { unsubParcels(); unsubResidents(); };
  }, []);

  const handleAddParcel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'parcels'), {
        ...newParcel,
        receivedDate: serverTimestamp(),
        status: 'received'
      });
      setShowAddModal(false);
      setNewParcel({ residentId: '', courierService: '', trackingNumber: '' });
    } catch (err) {
      console.error(err);
    }
  };

  const markDelivered = async (id: string) => {
    try {
      await updateDoc(doc(db, 'parcels', id), {
        status: 'delivered',
        deliveredDate: serverTimestamp()
      });
    } catch (err) {
      console.error(err);
    }
  };

  const shareParcelOnWhatsApp = (parcel: Parcel, resident?: Resident) => {
    const message = `*HostelHub Pro - Parcel Notification*\n\n` +
      `Hello ${resident?.fullName || 'Resident'},\n` +
      `A new parcel has arrived for you!\n\n` +
      `*Courier:* ${parcel.courierService}\n` +
      `*Tracking No:* #${parcel.trackingNumber}\n` +
      `*Received on:* ${parcel.receivedDate?.toDate().toLocaleString()}\n\n` +
      `Please collect it from the hostel office.`;
    
    const whatsappUrl = `https://wa.me/${resident?.mobile?.replace(/\D/g, '') || ''}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
  };

  return (
    <div className="space-y-8">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Parcel Management</h1>
          <p className="text-zinc-500">Track incoming couriers and parcels for residents.</p>
        </div>
        <button 
          onClick={() => setShowAddModal(true)}
          className="px-6 py-3 bg-zinc-900 text-white rounded-2xl font-bold flex items-center gap-2 hover:bg-zinc-800 transition-all"
        >
          <Plus size={20} /> Log New Parcel
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-zinc-100 shadow-sm">
          <p className="text-sm font-bold text-zinc-400 uppercase tracking-widest">Pending Delivery</p>
          <h2 className="text-3xl font-black mt-2">{parcels.filter(p => p.status === 'received').length}</h2>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-zinc-100 shadow-sm">
          <p className="text-sm font-bold text-zinc-400 uppercase tracking-widest">Delivered Today</p>
          <h2 className="text-3xl font-black mt-2">
            {parcels.filter(p => p.status === 'delivered' && p.deliveredDate?.toDate().toDateString() === new Date().toDateString()).length}
          </h2>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] shadow-sm border border-zinc-100 overflow-hidden">
        <div className="p-8 border-b border-zinc-50">
          <h3 className="text-xl font-bold">Recent Parcels</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left bg-zinc-50/50">
                <th className="p-6 font-bold text-zinc-400 uppercase text-[10px] tracking-widest">Resident</th>
                <th className="p-6 font-bold text-zinc-400 uppercase text-[10px] tracking-widest">Courier Info</th>
                <th className="p-6 font-bold text-zinc-400 uppercase text-[10px] tracking-widest">Received</th>
                <th className="p-6 font-bold text-zinc-400 uppercase text-[10px] tracking-widest">Status</th>
                <th className="p-6 font-bold text-zinc-400 uppercase text-[10px] tracking-widest text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-50">
              {parcels.sort((a, b) => b.receivedDate?.seconds - a.receivedDate?.seconds).map(parcel => {
                const resident = residents.find(r => r.id === parcel.residentId);
                return (
                  <tr key={parcel.id} className="hover:bg-zinc-50/50 transition-colors">
                    <td className="p-6">
                      <p className="font-bold text-zinc-900">{resident?.fullName || 'Unknown'}</p>
                      <p className="text-xs text-zinc-500">{resident?.mobile}</p>
                    </td>
                    <td className="p-6">
                      <p className="font-medium text-zinc-900">{parcel.courierService}</p>
                      <p className="text-xs text-zinc-400">#{parcel.trackingNumber}</p>
                    </td>
                    <td className="p-6">
                      <p className="text-sm text-zinc-600">{parcel.receivedDate?.toDate().toLocaleString()}</p>
                    </td>
                    <td className="p-6">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                        parcel.status === 'delivered' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {parcel.status}
                      </span>
                    </td>
                    <td className="p-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => shareParcelOnWhatsApp(parcel, resident)}
                          className="p-2 bg-emerald-100 text-emerald-600 rounded-lg hover:bg-emerald-200 transition-all"
                          title="Notify on WhatsApp"
                        >
                          <Share2 size={16} />
                        </button>
                        {parcel.status === 'received' && (
                          <button 
                            onClick={() => markDelivered(parcel.id)}
                            className="px-4 py-2 bg-emerald-500 text-zinc-900 rounded-xl text-xs font-bold hover:bg-emerald-400 transition-all"
                          >
                            Mark Delivered
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-2xl font-bold">Log New Parcel</h3>
                <button onClick={() => setShowAddModal(false)} className="p-2 hover:bg-zinc-100 rounded-full transition-all"><X /></button>
              </div>
              <form onSubmit={handleAddParcel} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Resident</label>
                  <select 
                    required
                    value={newParcel.residentId}
                    onChange={(e) => setNewParcel({...newParcel, residentId: e.target.value})}
                    className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="">Select Resident</option>
                    {residents.map(r => <option key={r.id} value={r.id}>{r.fullName}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Courier Service</label>
                  <input 
                    required
                    type="text" 
                    value={newParcel.courierService}
                    onChange={(e) => setNewParcel({...newParcel, courierService: e.target.value})}
                    className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" 
                    placeholder="e.g. BlueDart, Amazon"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Tracking Number</label>
                  <input 
                    required
                    type="text" 
                    value={newParcel.trackingNumber}
                    onChange={(e) => setNewParcel({...newParcel, trackingNumber: e.target.value})}
                    className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" 
                    placeholder="Enter Tracking ID"
                  />
                </div>
                <button type="submit" className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all">
                  Log Parcel
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Reports = () => {
  const [tab, setTab] = useState<'attendance' | 'leaves' | 'collections' | 'dues' | 'occupancy'>('attendance');
  const [attendance, setAttendance] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const initialTab = searchParams.get('tab') as any;
    if (initialTab) setTab(initialTab);

    const unsubAttendance = onSnapshot(collection(db, 'attendance'), (snap) => {
      setAttendance(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    const unsubLeaves = onSnapshot(collection(db, 'leaves'), (snap) => {
      setLeaves(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as LeaveRequest)));
    });
    const unsubTransactions = onSnapshot(collection(db, 'transactions'), (snap) => {
      setTransactions(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction)));
    });
    const unsubResidents = onSnapshot(collection(db, 'residents'), (snap) => {
      setResidents(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Resident)));
    });
    const unsubRooms = onSnapshot(collection(db, 'rooms'), (snap) => {
      setRooms(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Room)));
    });
    const unsubBeds = onSnapshot(collection(db, 'beds'), (snap) => {
      setBeds(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Bed)));
    });

    return () => { 
      unsubAttendance(); 
      unsubLeaves(); 
      unsubTransactions(); 
      unsubResidents(); 
      unsubRooms();
      unsubBeds();
    };
  }, [searchParams]);

  const calculateDues = (resident: Resident) => {
    const totalPaid = transactions
      .filter(tx => tx.residentId === resident.id && tx.type === 'rent')
      .reduce((acc, curr) => acc + curr.amount, 0);
    
    // Assuming rent is monthly and we calculate for the current month
    // This is a simplified logic. In real app, you'd track months.
    const expected = resident.monthlyRent || 0;
    return Math.max(0, expected - totalPaid);
  };

  const exportToExcel = () => {
    let data: any[] = [];
    let fileName = 'report.xlsx';

    if (tab === 'attendance') {
      data = attendance.map(log => {
        const resident = residents.find(r => r.id === log.residentId);
        return {
          'Resident Name': resident?.fullName || 'Unknown',
          'Resident ID': log.residentId,
          'Type': log.type,
          'Time': log.timestamp?.toDate().toLocaleString(),
          'Status': log.status === 'present' ? 'ON TIME' : log.status
        };
      });
      fileName = 'attendance_report.xlsx';
    } else if (tab === 'leaves') {
      data = leaves.map(leave => {
        const resident = residents.find(r => r.id === leave.residentId);
        return {
          'Resident Name': resident?.fullName || 'Unknown',
          'Start Date': new Date(leave.startDate).toLocaleDateString(),
          'End Date': new Date(leave.endDate).toLocaleDateString(),
          'Destination': leave.destination,
          'Reason': leave.reason,
          'Status': leave.status
        };
      });
      fileName = 'leaves_report.xlsx';
    } else if (tab === 'collections') {
      data = transactions.map(tx => {
        const resident = residents.find(r => r.id === tx.residentId);
        return {
          'Receipt No': tx.receiptNumber,
          'Date': tx.date?.toDate().toLocaleDateString(),
          'Resident Name': resident?.fullName || 'Unknown',
          'Amount': tx.amount,
          'Method': tx.method,
          'Type': tx.type
        };
      });
      fileName = 'collections_report.xlsx';
    } else if (tab === 'dues') {
      data = residents.map(r => ({
        'Resident Name': r.fullName,
        'Mobile': r.mobile,
        'Monthly Rent': r.monthlyRent || 0,
        'Outstanding Dues': calculateDues(r)
      })).filter(r => r['Outstanding Dues'] > 0);
      fileName = 'dues_report.xlsx';
    } else if (tab === 'occupancy') {
      data = rooms.map(room => {
        const roomBeds = beds.filter(b => b.roomId === room.id);
        const occupied = roomBeds.filter(b => b.status === 'occupied').length;
        return {
          'Room Number': room.roomNumber,
          'Floor': room.floor || 'Ground',
          'Total Beds': roomBeds.length,
          'Occupied Beds': occupied,
          'Vacant Beds': roomBeds.length - occupied,
          'Status': room.status
        };
      });
      fileName = 'occupancy_report.xlsx';
    }

    const ws = utils.json_to_sheet(data);
    const wb = utils.book_new();
    utils.book_append_sheet(wb, ws, 'Report');
    writeFile(wb, fileName);
  };

  return (
    <div className="space-y-8">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Reports & Analytics</h1>
          <p className="text-zinc-500">Comprehensive view of hostel operations.</p>
        </div>
        <div className="flex gap-3">
          <button onClick={exportToExcel} className="px-6 py-3 bg-emerald-500 text-zinc-900 rounded-2xl font-bold flex items-center gap-2 hover:bg-emerald-400 transition-all print:hidden">
            <Database size={20} /> Download Excel
          </button>
          <button onClick={() => window.print()} className="px-6 py-3 bg-zinc-900 text-white rounded-2xl font-bold flex items-center gap-2 hover:bg-zinc-800 transition-all print:hidden">
            <FileText size={20} /> Print Report
          </button>
        </div>
      </header>

      <div className="flex gap-4 border-b border-zinc-100 pb-4 print:hidden">
        {[
          { id: 'attendance', label: 'Attendance', icon: UserCheck },
          { id: 'leaves', label: 'Leaves', icon: ClipboardList },
          { id: 'collections', label: 'Collections', icon: CreditCard },
          { id: 'dues', label: 'Dues', icon: AlertCircle },
          { id: 'occupancy', label: 'Occupancy', icon: Hotel },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`px-6 py-2 rounded-xl font-bold flex items-center gap-2 transition-all ${
              tab === t.id ? 'bg-emerald-500 text-zinc-900 shadow-lg shadow-emerald-500/20' : 'text-zinc-400 hover:bg-zinc-100'
            }`}
          >
            <t.icon size={18} /> {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-[2.5rem] border border-zinc-100 shadow-sm overflow-hidden">
        {tab === 'attendance' && (
          <div className="p-8">
            <h3 className="text-xl font-bold mb-6">In/Out Logs</h3>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-zinc-50 text-zinc-400 text-xs font-bold uppercase tracking-widest">
                  <th className="pb-4">Resident</th>
                  <th className="pb-4">Type</th>
                  <th className="pb-4">Time</th>
                  <th className="pb-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {attendance.sort((a, b) => b.timestamp?.seconds - a.timestamp?.seconds).map(log => {
                  const resident = residents.find(r => r.id === log.residentId);
                  return (
                    <tr key={log.id}>
                      <td className="py-4">
                        <p className="font-bold text-zinc-900">{resident?.fullName || 'Unknown'}</p>
                        <p className="text-[10px] text-zinc-400 uppercase font-bold">{log.residentId.slice(0, 8)}</p>
                      </td>
                      <td className="py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                          log.type === 'check-in' ? 'bg-emerald-100 text-emerald-700' : 'bg-zinc-100 text-zinc-700'
                        }`}>
                          {log.type}
                        </span>
                      </td>
                      <td className="py-4 text-zinc-600 font-medium">{log.timestamp?.toDate().toLocaleString()}</td>
                      <td className="py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                          log.status === 'late' ? 'bg-rose-100 text-rose-700' : 
                          log.status === 'out' ? 'bg-zinc-100 text-zinc-700' :
                          'bg-emerald-100 text-emerald-700'
                        }`}>
                          {log.status === 'present' ? 'ON TIME' : log.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'leaves' && (
          <div className="p-8">
            <h3 className="text-xl font-bold mb-6">Leave Applications</h3>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-zinc-50 text-zinc-400 text-xs font-bold uppercase tracking-widest">
                  <th className="pb-4">Resident</th>
                  <th className="pb-4">Duration</th>
                  <th className="pb-4">Destination</th>
                  <th className="pb-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {leaves.sort((a, b) => b.appliedAt?.seconds - a.appliedAt?.seconds).map(leave => {
                  const resident = residents.find(r => r.id === leave.residentId);
                  return (
                    <tr key={leave.id}>
                      <td className="py-4">
                        <p className="font-bold text-zinc-900">{resident?.fullName || 'Unknown'}</p>
                        <p className="text-[10px] text-zinc-400 uppercase font-bold">{leave.reason}</p>
                      </td>
                      <td className="py-4 text-zinc-600 font-medium">
                        {new Date(leave.startDate).toLocaleDateString()} - {new Date(leave.endDate).toLocaleDateString()}
                      </td>
                      <td className="py-4 text-zinc-600 font-medium">{leave.destination}</td>
                      <td className="py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                          leave.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 
                          leave.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {leave.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'collections' && (
          <div className="p-8">
            <h3 className="text-xl font-bold mb-6">Payment History</h3>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-zinc-50 text-zinc-400 text-xs font-bold uppercase tracking-widest">
                  <th className="pb-4">Receipt</th>
                  <th className="pb-4">Resident</th>
                  <th className="pb-4">Amount</th>
                  <th className="pb-4">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {transactions.sort((a, b) => b.date?.seconds - a.date?.seconds).map(tx => {
                  const resident = residents.find(r => r.id === tx.residentId);
                  return (
                    <tr key={tx.id}>
                      <td className="py-4">
                        <p className="font-bold text-zinc-900">#{tx.receiptNumber}</p>
                        <p className="text-[10px] text-zinc-400 uppercase font-bold">{tx.date?.toDate().toLocaleDateString()}</p>
                      </td>
                      <td className="py-4 font-bold text-zinc-900">{resident?.fullName || 'Unknown'}</td>
                      <td className="py-4 font-black text-emerald-600">₹{tx.amount.toLocaleString()}</td>
                      <td className="py-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-zinc-600 font-medium capitalize">{tx.method}</p>
                            {tx.transactionId && <p className="text-[10px] text-zinc-400 font-bold">{tx.transactionId}</p>}
                          </div>
                          <button 
                            onClick={() => shareReceiptOnWhatsApp(tx, resident)}
                            className="p-2 text-emerald-500 hover:bg-emerald-50 rounded-lg transition-all"
                            title="Share on WhatsApp"
                          >
                            <Share2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'occupancy' && (
          <div className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
              <div className="p-6 bg-emerald-50 rounded-3xl border border-emerald-100">
                <p className="text-sm font-bold text-emerald-600 uppercase tracking-widest mb-2">Vacant Beds</p>
                <h4 className="text-4xl font-black text-emerald-700">{beds.filter(b => b.status === 'available').length}</h4>
                <p className="text-xs text-emerald-600/60 mt-2">Ready for new residents</p>
              </div>
              <div className="p-6 bg-rose-50 rounded-3xl border border-rose-100">
                <p className="text-sm font-bold text-rose-600 uppercase tracking-widest mb-2">Sold Beds</p>
                <h4 className="text-4xl font-black text-rose-700">{beds.filter(b => b.status === 'occupied').length}</h4>
                <p className="text-xs text-rose-600/60 mt-2">Currently occupied</p>
              </div>
              <div className="p-6 bg-amber-50 rounded-3xl border border-amber-100">
                <p className="text-sm font-bold text-amber-600 uppercase tracking-widest mb-2">Under Repair</p>
                <h4 className="text-4xl font-black text-amber-700">{beds.filter(b => b.status === 'repair').length}</h4>
                <p className="text-xs text-amber-600/60 mt-2">Maintenance in progress</p>
              </div>
            </div>

            <h3 className="text-xl font-bold mb-6">Room Occupancy Detail</h3>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-zinc-50 text-zinc-400 text-xs font-bold uppercase tracking-widest">
                  <th className="pb-4">Room No</th>
                  <th className="pb-4">Floor</th>
                  <th className="pb-4">Occupancy</th>
                  <th className="pb-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {rooms.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber)).map(room => {
                  const roomBeds = beds.filter(b => b.roomId === room.id);
                  const occupied = roomBeds.filter(b => b.status === 'occupied').length;
                  const total = roomBeds.length;
                  
                  let statusLabel = 'Vacant';
                  let statusColor = 'bg-emerald-100 text-emerald-700';
                  
                  if (room.status === 'repair') {
                    statusLabel = 'Repair';
                    statusColor = 'bg-amber-100 text-amber-700';
                  } else if (occupied === total && total > 0) {
                    statusLabel = 'Sold Out';
                    statusColor = 'bg-rose-100 text-rose-700';
                  } else if (occupied > 0) {
                    statusLabel = 'Partially Sold';
                    statusColor = 'bg-indigo-100 text-indigo-700';
                  }

                  return (
                    <tr key={room.id}>
                      <td className="py-4 font-bold text-zinc-900">Room {room.roomNumber}</td>
                      <td className="py-4 text-zinc-600 font-medium">{room.floor || 'Ground'}</td>
                      <td className="py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-24 h-2 bg-zinc-100 rounded-full overflow-hidden">
                            <div 
                              className={`h-full transition-all ${occupied === total ? 'bg-rose-500' : 'bg-emerald-500'}`} 
                              style={{ width: `${total > 0 ? (occupied / total) * 100 : 0}%` }} 
                            />
                          </div>
                          <span className="text-xs font-bold text-zinc-500">{occupied}/{total}</span>
                        </div>
                      </td>
                      <td className="py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${statusColor}`}>
                          {statusLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'dues' && (
          <div className="p-8">
            <h3 className="text-xl font-bold mb-6">Outstanding Dues</h3>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-zinc-50 text-zinc-400 text-xs font-bold uppercase tracking-widest">
                  <th className="pb-4">Resident</th>
                  <th className="pb-4">Monthly Rent</th>
                  <th className="pb-4">Total Paid</th>
                  <th className="pb-4">Balance Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {residents.map(resident => {
                  const paid = transactions
                    .filter(tx => tx.residentId === resident.id && tx.type === 'rent')
                    .reduce((acc, curr) => acc + curr.amount, 0);
                  const due = calculateDues(resident);
                  if (due === 0) return null;
                  return (
                    <tr key={resident.id}>
                      <td className="py-4 font-bold text-zinc-900">{resident.fullName}</td>
                      <td className="py-4 text-zinc-600 font-medium">₹{(resident.monthlyRent || 0).toLocaleString()}</td>
                      <td className="py-4 text-emerald-600 font-medium">₹{paid.toLocaleString()}</td>
                      <td className="py-4 font-black text-rose-600">₹{due.toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const Operations = () => {
  const [tab, setTab] = useState<'visitors' | 'leaves'>('visitors');
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [showVisitorModal, setShowVisitorModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [newVisitor, setNewVisitor] = useState({ name: '', phone: '', residentId: '', purpose: '' });
  const [newLeave, setNewLeave] = useState({ residentId: '', startDate: '', endDate: '', reason: '', destination: '' });

  useEffect(() => {
    const unsubVisitors = onSnapshot(collection(db, 'visitors'), (snap) => {
      setVisitors(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Visitor)));
    });
    const unsubLeaves = onSnapshot(collection(db, 'leaves'), (snap) => {
      setLeaves(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as LeaveRequest)));
    });
    const unsubResidents = onSnapshot(collection(db, 'residents'), (snap) => {
      setResidents(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Resident)));
    });
    return () => { unsubVisitors(); unsubLeaves(); unsubResidents(); };
  }, []);

  const handleLogVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'visitors'), {
        ...newVisitor,
        checkInTime: serverTimestamp()
      });
      setShowVisitorModal(false);
      setNewVisitor({ name: '', phone: '', residentId: '', purpose: '' });
    } catch (err) {
      console.error(err);
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'leaves'), {
        ...newLeave,
        status: 'pending',
        appliedAt: serverTimestamp()
      });
      setShowLeaveModal(false);
      setNewLeave({ residentId: '', startDate: '', endDate: '', reason: '', destination: '' });
    } catch (err) {
      console.error(err);
    }
  };

  const updateLeaveStatus = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'leaves', id), { status });
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-zinc-900">Operations</h1>
        <p className="text-zinc-500">Manage visitor logs and leave applications.</p>
      </header>

      <div className="flex p-1 bg-zinc-100 rounded-2xl w-fit">
        <button 
          onClick={() => setTab('visitors')}
          className={`px-8 py-2 rounded-xl font-bold transition-all ${tab === 'visitors' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
        >
          Visitors
        </button>
        <button 
          onClick={() => setTab('leaves')}
          className={`px-8 py-2 rounded-xl font-bold transition-all ${tab === 'leaves' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
        >
          Leave Management
        </button>
      </div>

      <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-zinc-100">
        {tab === 'visitors' ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">Recent Visitors</h3>
              <button 
                onClick={() => setShowVisitorModal(true)}
                className="px-4 py-2 bg-zinc-900 text-white rounded-xl font-bold text-sm"
              >
                Log New Visitor
              </button>
            </div>
            <div className="divide-y divide-zinc-50">
              {visitors.sort((a, b) => b.checkInTime?.seconds - a.checkInTime?.seconds).map(visitor => {
                const resident = residents.find(r => r.id === visitor.residentId);
                return (
                  <div key={visitor.id} className="py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-400"><Users size={20} /></div>
                      <div>
                        <p className="font-bold text-zinc-900">{visitor.name}</p>
                        <p className="text-zinc-500 text-sm">Visiting: {resident?.fullName || 'Unknown'} • Purpose: {visitor.purpose}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-zinc-900 font-medium">{visitor.checkInTime?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                      <p className="text-zinc-400 text-xs">{visitor.checkInTime?.toDate().toLocaleDateString()}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">Leave Applications</h3>
              <button 
                onClick={() => setShowLeaveModal(true)}
                className="px-4 py-2 bg-zinc-900 text-white rounded-xl font-bold text-sm"
              >
                Apply Leave
              </button>
            </div>
            <div className="space-y-4">
              {leaves.sort((a, b) => b.appliedAt?.seconds - a.appliedAt?.seconds).map(leave => {
                const resident = residents.find(r => r.id === leave.residentId);
                return (
                  <div key={leave.id} className="p-6 bg-zinc-50 rounded-3xl border border-zinc-100">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center font-bold text-zinc-400 border border-zinc-100">
                          {resident?.fullName?.[0]}
                        </div>
                        <div>
                          <p className="font-bold text-zinc-900">{resident?.fullName || 'Unknown'}</p>
                          <p className="text-zinc-500 text-sm">{resident?.occupation}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                          leave.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 
                          leave.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 
                          'bg-amber-100 text-amber-700'
                        }`}>
                          {leave.status.toUpperCase()}
                        </span>
                        {leave.status === 'pending' && (
                          <div className="flex gap-2">
                            <button onClick={() => updateLeaveStatus(leave.id, 'approved')} className="p-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-all"><CheckCircle2 size={14} /></button>
                            <button onClick={() => updateLeaveStatus(leave.id, 'rejected')} className="p-2 bg-rose-500 text-white rounded-lg hover:bg-rose-600 transition-all"><X size={14} /></button>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-zinc-400">Destination</p>
                        <p className="font-medium">{leave.destination}</p>
                      </div>
                      <div>
                        <p className="text-zinc-400">Start Date</p>
                        <p className="font-medium">{leave.startDate}</p>
                      </div>
                      <div>
                        <p className="text-zinc-400">Return Date</p>
                        <p className="font-medium">{leave.endDate}</p>
                      </div>
                      <div className="flex items-end justify-end">
                        <button className="text-emerald-600 font-bold hover:underline">View Reason</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showVisitorModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-2xl font-bold">Log Visitor</h3>
                <button onClick={() => setShowVisitorModal(false)} className="p-2 hover:bg-zinc-100 rounded-full transition-all"><X /></button>
              </div>
              <form onSubmit={handleLogVisitor} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Visitor Name</label>
                  <input required type="text" value={newVisitor.name} onChange={(e) => setNewVisitor({...newVisitor, name: e.target.value})} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Phone Number</label>
                  <input required type="tel" value={newVisitor.phone} onChange={(e) => setNewVisitor({...newVisitor, phone: e.target.value})} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Visiting Resident</label>
                  <select required value={newVisitor.residentId} onChange={(e) => setNewVisitor({...newVisitor, residentId: e.target.value})} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none">
                    <option value="">Select Resident</option>
                    {residents.map(r => <option key={r.id} value={r.id}>{r.fullName}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Purpose</label>
                  <input required type="text" value={newVisitor.purpose} onChange={(e) => setNewVisitor({...newVisitor, purpose: e.target.value})} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" />
                </div>
                <button type="submit" className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all">Log Entry</button>
              </form>
            </motion.div>
          </div>
        )}

        {showLeaveModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-2xl font-bold">Apply Leave</h3>
                <button onClick={() => setShowLeaveModal(false)} className="p-2 hover:bg-zinc-100 rounded-full transition-all"><X /></button>
              </div>
              <form onSubmit={handleApplyLeave} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Resident</label>
                  <select required value={newLeave.residentId} onChange={(e) => setNewLeave({...newLeave, residentId: e.target.value})} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none">
                    <option value="">Select Resident</option>
                    {residents.map(r => <option key={r.id} value={r.id}>{r.fullName}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700">Start Date</label>
                    <input required type="date" value={newLeave.startDate} onChange={(e) => setNewLeave({...newLeave, startDate: e.target.value})} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700">Return Date</label>
                    <input required type="date" value={newLeave.endDate} onChange={(e) => setNewLeave({...newLeave, endDate: e.target.value})} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Destination</label>
                  <input required type="text" value={newLeave.destination} onChange={(e) => setNewLeave({...newLeave, destination: e.target.value})} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Reason</label>
                  <textarea required value={newLeave.reason} onChange={(e) => setNewLeave({...newLeave, reason: e.target.value})} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none h-24" />
                </div>
                <button type="submit" className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all">Submit Application</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Accounting = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [newPayment, setNewPayment] = useState({ residentId: '', amount: '', type: 'rent' as any, method: 'upi' as any, transactionId: '' });
  const [showReceipt, setShowReceipt] = useState<Transaction | null>(null);

  useEffect(() => {
    const unsubTransactions = onSnapshot(collection(db, 'transactions'), (snap) => {
      setTransactions(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction)));
    });
    const unsubResidents = onSnapshot(collection(db, 'residents'), (snap) => {
      setResidents(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Resident)));
    });
    return () => { unsubTransactions(); unsubResidents(); };
  }, []);

  const handleCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (newPayment.method !== 'cash' && newPayment.transactionId) {
        const q = query(collection(db, 'transactions'), where('transactionId', '==', newPayment.transactionId));
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
          alert('Duplicate Transaction ID! This payment has already been recorded.');
          return;
        }
      }

      await addDoc(collection(db, 'transactions'), {
        ...newPayment,
        amount: Number(newPayment.amount),
        date: serverTimestamp(),
        receiptNumber: `HH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
      });
      setShowCollectModal(false);
      setNewPayment({ residentId: '', amount: '', type: 'rent', method: 'upi', transactionId: '' });
    } catch (err) {
      console.error(err);
    }
  };

  const totalCollected = transactions.reduce((acc, curr) => acc + curr.amount, 0);

  const Receipt = ({ tx, resident, onClose }: { tx: Transaction, resident?: Resident, onClose: () => void }) => {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-center justify-center p-6">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white w-full max-w-md rounded-3xl p-8 shadow-2xl overflow-hidden print:shadow-none print:p-0">
          <div className="text-center border-b-2 border-dashed border-zinc-100 pb-6 mb-6">
            <div className="w-16 h-16 bg-emerald-500 rounded-2xl flex items-center justify-center text-white font-black text-2xl mx-auto mb-4">H</div>
            <h2 className="text-2xl font-black text-zinc-900 uppercase tracking-tight">HostelHub Pro</h2>
            <p className="text-zinc-500 text-sm font-bold">Official Payment Receipt</p>
          </div>
          
          <div className="space-y-4 mb-8">
            <div className="flex justify-between text-sm">
              <span className="text-zinc-400 font-bold uppercase tracking-widest text-[10px]">Receipt No</span>
              <span className="font-bold text-zinc-900">#{tx.receiptNumber}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-400 font-bold uppercase tracking-widest text-[10px]">Date</span>
              <span className="font-bold text-zinc-900">{tx.date?.toDate().toLocaleDateString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-400 font-bold uppercase tracking-widest text-[10px]">Resident</span>
              <span className="font-bold text-zinc-900">{resident?.fullName || 'Unknown'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-400 font-bold uppercase tracking-widest text-[10px]">Payment Type</span>
              <span className="font-bold text-zinc-900 capitalize">{tx.type}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-400 font-bold uppercase tracking-widest text-[10px]">Method</span>
              <span className="font-bold text-zinc-900 capitalize">{tx.method} {tx.transactionId && `(${tx.transactionId})`}</span>
            </div>
          </div>

          <div className="bg-zinc-50 rounded-2xl p-6 text-center mb-8">
            <p className="text-zinc-400 text-xs font-bold uppercase tracking-widest mb-1">Amount Paid</p>
            <h3 className="text-4xl font-black text-zinc-900">₹{tx.amount.toLocaleString()}</h3>
          </div>

          <div className="flex flex-col gap-3 print:hidden">
            <div className="flex gap-3">
              <button onClick={() => window.print()} className="flex-1 py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all flex items-center justify-center gap-2">
                <FileText size={20} /> Print
              </button>
              <button onClick={() => shareReceiptOnWhatsApp(tx, resident)} className="flex-1 py-4 bg-emerald-500 text-zinc-900 rounded-2xl font-bold hover:bg-emerald-400 transition-all flex items-center justify-center gap-2">
                <Share2 size={20} /> WhatsApp
              </button>
            </div>
            <button onClick={onClose} className="w-full py-4 bg-zinc-100 text-zinc-600 rounded-2xl font-bold hover:bg-zinc-200 transition-all">Close</button>
          </div>
        </motion.div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-zinc-900">Accounting</h1>
        <p className="text-zinc-500">Track payments, fees, and financial reports.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-emerald-500 p-8 rounded-[2rem] text-zinc-900 shadow-lg shadow-emerald-500/20">
          <p className="text-sm font-bold opacity-70">Total Collected</p>
          <h2 className="text-4xl font-black mt-2">₹{totalCollected.toLocaleString()}</h2>
          <div className="mt-6 flex items-center gap-2 text-sm font-bold">
            <CheckCircle2 size={16} /> Live tracking enabled
          </div>
        </div>
        <div className="bg-white p-8 rounded-[2rem] border border-zinc-100 shadow-sm">
          <p className="text-sm font-bold text-zinc-400">Transactions Count</p>
          <h2 className="text-4xl font-black text-zinc-900 mt-2">{transactions.length}</h2>
          <Link to="/reports?tab=collections" className="mt-6 text-zinc-900 font-bold text-sm flex items-center gap-2 hover:underline">
            View All Reports <ChevronRight size={16} />
          </Link>
        </div>
        <div className="bg-zinc-900 p-8 rounded-[2rem] text-white shadow-xl shadow-zinc-900/20">
          <p className="text-sm font-bold opacity-50">Quick Action</p>
          <h2 className="text-2xl font-black mt-2">Manage Finances</h2>
          <button 
            onClick={() => setShowCollectModal(true)}
            className="mt-6 px-4 py-2 bg-white text-zinc-900 rounded-xl font-bold text-sm hover:bg-zinc-100 transition-all"
          >
            Collect Payment
          </button>
        </div>
      </div>

      <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-zinc-100">
        <div className="flex items-center justify-between mb-8">
          <h3 className="text-xl font-bold">Recent Transactions</h3>
          <div className="flex gap-2">
            <Link to="/reports?tab=collections" className="px-4 py-2 bg-zinc-100 rounded-xl text-sm font-bold">View Reports</Link>
            <button 
              onClick={() => setShowCollectModal(true)}
              className="px-4 py-2 bg-emerald-500 text-zinc-900 rounded-xl text-sm font-bold"
            >
              Collect Payment
            </button>
          </div>
        </div>
        <div className="space-y-4">
          {transactions.sort((a, b) => b.date?.seconds - a.date?.seconds).map(tx => {
            const resident = residents.find(r => r.id === tx.residentId);
            return (
              <div key={tx.id} className="p-4 flex items-center justify-between border-b border-zinc-50 last:border-0">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center">
                    <CreditCard size={20} />
                  </div>
                  <div>
                    <p className="font-bold text-zinc-900">{tx.type.toUpperCase()} - {resident?.fullName || 'Unknown'}</p>
                    <p className="text-zinc-500 text-xs">Receipt #{tx.receiptNumber} • {tx.date?.toDate().toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="font-bold text-zinc-900">₹{tx.amount.toLocaleString()}</p>
                    <p className="text-emerald-500 text-xs font-bold capitalize">Paid via {tx.method}</p>
                  </div>
                  <button onClick={() => setShowReceipt(tx)} className="p-2 hover:bg-zinc-100 rounded-lg transition-all text-zinc-400 hover:text-zinc-900">
                    <FileText size={20} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <AnimatePresence>
        {showCollectModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-2xl font-bold">Collect Payment</h3>
                <button onClick={() => setShowCollectModal(false)} className="p-2 hover:bg-zinc-100 rounded-full transition-all"><X /></button>
              </div>
              <form onSubmit={handleCollectPayment} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Resident</label>
                  <select 
                    required
                    value={newPayment.residentId}
                    onChange={(e) => setNewPayment({...newPayment, residentId: e.target.value})}
                    className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="">Select Resident</option>
                    {residents.map(r => <option key={r.id} value={r.id}>{r.fullName}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700">Amount (₹)</label>
                    <input 
                      required
                      type="number" 
                      value={newPayment.amount}
                      onChange={(e) => setNewPayment({...newPayment, amount: e.target.value})}
                      className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700">Type</label>
                    <select 
                      value={newPayment.type}
                      onChange={(e) => setNewPayment({...newPayment, type: e.target.value as any})}
                      className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none"
                    >
                      <option value="rent">Rent</option>
                      <option value="fine">Fine</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Payment Method</label>
                  <select 
                    value={newPayment.method}
                    onChange={(e) => setNewPayment({...newPayment, method: e.target.value as any})}
                    className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                {newPayment.method !== 'cash' && (
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700">Transaction ID / Ref No</label>
                    <input 
                      required
                      type="text" 
                      value={newPayment.transactionId}
                      onChange={(e) => setNewPayment({...newPayment, transactionId: e.target.value})}
                      className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none"
                      placeholder="Enter Transaction ID"
                    />
                  </div>
                )}
                <button type="submit" className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all">
                  Record Payment
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showReceipt && (
        <Receipt 
          tx={showReceipt} 
          resident={residents.find(r => r.id === showReceipt.residentId)} 
          onClose={() => setShowReceipt(null)} 
        />
      )}
    </div>
  );
};

const AddResident = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    fullName: '', mobile: '', email: '', address: '', pincode: '', state: 'Maharashtra', city: '',
    occupation: 'Student', idNumber: '', documentType: 'Aadhar Card', bloodGroup: 'O+', allergy: '',
    fatherName: '', fatherPhone: '', motherName: '', motherPhone: '', emergencyNumber: '',
    companyName: '', companyAddress: '', fatherOccupation: '', motherOccupation: '', homeAddress: '',
    hostelId: '', blockId: '', roomId: '', bedId: '', monthlyRent: '8500'
  });

  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);

  useEffect(() => {
    const unsubHostels = onSnapshot(collection(db, 'hostels'), (snap) => {
      setHostels(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Hostel)));
    });
    const unsubBlocks = onSnapshot(collection(db, 'blocks'), (snap) => {
      setBlocks(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Block)));
    });
    const unsubRooms = onSnapshot(collection(db, 'rooms'), (snap) => {
      setRooms(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Room)));
    });
    const unsubBeds = onSnapshot(collection(db, 'beds'), (snap) => {
      setBeds(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Bed)));
    });
    return () => { unsubHostels(); unsubBlocks(); unsubRooms(); unsubBeds(); };
  }, []);

  const states = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", 
    "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", 
    "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", 
    "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", 
    "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", 
    "Uttar Pradesh", "Uttarakhand", "West Bengal", "Delhi"
  ];

  const nextStep = () => setStep(s => s + 1);
  const prevStep = () => setStep(s => s - 1);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const residentRef = await addDoc(collection(db, 'residents'), {
        ...formData,
        status: 'in',
        createdAt: serverTimestamp()
      });

      if (formData.bedId) {
        await updateDoc(doc(db, 'beds', formData.bedId), {
          status: 'occupied',
          residentId: residentRef.id
        });
      }

      navigate('/residents');
    } catch (error) {
      console.error(error);
      alert('Error adding resident');
    } finally {
      setSubmitting(false);
    }
  };

  const updateField = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const filteredBlocks = blocks.filter(b => b.hostelId === formData.hostelId);
  const filteredRooms = rooms.filter(r => r.blockId === formData.blockId);
  const filteredBeds = beds.filter(b => b.roomId === formData.roomId && b.status === 'available');

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">New Admission</h1>
          <p className="text-zinc-500">Step {step} of 3: {step === 1 ? 'Personal & Room Details' : step === 2 ? 'Family & Emergency' : 'Documents'}</p>
        </div>
        <div className="flex gap-2">
          {[1, 2, 3].map(i => (
            <div key={i} className={`h-2 w-12 rounded-full transition-all ${step >= i ? 'bg-emerald-500' : 'bg-zinc-200'}`} />
          ))}
        </div>
      </header>

      <div className="bg-white p-8 rounded-3xl shadow-sm border border-zinc-100">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700">Full Name</label>
                  <input type="text" value={formData.fullName} onChange={(e) => updateField('fullName', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="John Doe" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700">Mobile Number</label>
                  <input type="tel" value={formData.mobile} onChange={(e) => updateField('mobile', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="+91 98765 43210" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700">Email ID</label>
                  <input type="email" value={formData.email} onChange={(e) => updateField('email', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="john@example.com" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700">Occupation</label>
                  <select value={formData.occupation} onChange={(e) => updateField('occupation', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none">
                    <option>Student</option>
                    <option>Private Sector</option>
                    <option>Public Sector</option>
                    <option>Govt Sector</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700">Monthly Rent (₹)</label>
                  <input type="number" value={formData.monthlyRent} onChange={(e) => updateField('monthlyRent', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="8500" />
                </div>
              </div>

              <div className="pt-6 border-t border-zinc-100">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <Hotel size={20} className="text-emerald-500" /> Room Allocation
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-400 uppercase">Hostel</label>
                    <select value={formData.hostelId} onChange={(e) => updateField('hostelId', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none text-sm">
                      <option value="">Select Hostel</option>
                      {hostels.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-400 uppercase">Block</label>
                    <select value={formData.blockId} onChange={(e) => updateField('blockId', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none text-sm">
                      <option value="">Select Block</option>
                      {filteredBlocks.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-400 uppercase">Room</label>
                    <select value={formData.roomId} onChange={(e) => updateField('roomId', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none text-sm">
                      <option value="">Select Room</option>
                      {filteredRooms.map(r => <option key={r.id} value={r.id}>Room {r.roomNumber}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-400 uppercase">Bed</label>
                    <select value={formData.bedId} onChange={(e) => updateField('bedId', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none text-sm">
                      <option value="">Select Bed</option>
                      {filteredBeds.map(b => <option key={b.id} value={b.id}>Bed {b.bedNumber}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-zinc-100">
                <div className="md:col-span-2 space-y-2">
                  <label className="text-sm font-semibold text-zinc-700">Permanent Address</label>
                  <textarea value={formData.homeAddress} onChange={(e) => updateField('homeAddress', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none h-24" placeholder="Full permanent address..." />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700">State</label>
                  <select value={formData.state} onChange={(e) => updateField('state', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none">
                    {states.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700">Pincode</label>
                  <input type="text" value={formData.pincode} onChange={(e) => updateField('pincode', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="400001" />
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-zinc-700">Father's Name</label>
                <input type="text" value={formData.fatherName} onChange={(e) => updateField('fatherName', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-zinc-700">Father's Phone</label>
                <input type="tel" value={formData.fatherPhone} onChange={(e) => updateField('fatherPhone', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-zinc-700">Mother's Name</label>
                <input type="text" value={formData.motherName} onChange={(e) => updateField('motherName', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-zinc-700">Mother's Phone</label>
                <input type="tel" value={formData.motherPhone} onChange={(e) => updateField('motherPhone', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-zinc-700">Emergency Contact</label>
                <input type="tel" value={formData.emergencyNumber} onChange={(e) => updateField('emergencyNumber', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-zinc-700">Blood Group</label>
                <select value={formData.bloodGroup} onChange={(e) => updateField('bloodGroup', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none">
                  <option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>O+</option><option>O-</option><option>AB+</option><option>AB-</option>
                </select>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700">ID Document Type</label>
                  <select value={formData.documentType} onChange={(e) => updateField('documentType', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none">
                    <option>Aadhar Card</option><option>Passport</option><option>Driving License</option><option>PAN Card</option><option>Voter ID</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700">ID Number</label>
                  <input type="text" value={formData.idNumber} onChange={(e) => updateField('idNumber', e.target.value)} className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" />
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="border-2 border-dashed border-zinc-200 rounded-3xl p-8 flex flex-col items-center justify-center gap-4 hover:border-emerald-500 transition-colors cursor-pointer">
                  <Camera size={40} className="text-zinc-400" />
                  <div className="text-center">
                    <p className="font-bold text-zinc-900">Upload Photo</p>
                    <p className="text-zinc-500 text-sm">JPG, PNG up to 5MB</p>
                  </div>
                </div>
                <div className="border-2 border-dashed border-zinc-200 rounded-3xl p-8 flex flex-col items-center justify-center gap-4 hover:border-emerald-500 transition-colors cursor-pointer">
                  <FileText size={40} className="text-zinc-400" />
                  <div className="text-center">
                    <p className="font-bold text-zinc-900">Upload ID Document</p>
                    <p className="text-zinc-500 text-sm">PDF, JPG up to 10MB</p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-12 flex justify-between">
          <button
            onClick={prevStep}
            disabled={step === 1}
            className="px-8 py-3 rounded-xl font-bold text-zinc-600 hover:bg-zinc-100 disabled:opacity-0 transition-all"
          >
            Back
          </button>
          <button
            onClick={step === 3 ? handleSubmit : nextStep}
            disabled={submitting}
            className="px-8 py-3 bg-emerald-500 text-zinc-900 rounded-xl font-bold hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
          >
            {submitting ? 'Saving...' : step === 3 ? 'Complete Admission' : 'Next Step'}
          </button>
        </div>
      </div>
    </div>
  );
};

import { QRCodeSVG } from 'qrcode.react';

// --- Components ---

const IDCard = ({ resident, onClose }: { resident: Resident, onClose: () => void }) => {
  return (
    <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-6 backdrop-blur-sm">
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white w-full max-w-sm rounded-[2.5rem] overflow-hidden shadow-2xl">
        <div className="bg-emerald-500 p-8 text-center text-zinc-900">
          <div className="w-24 h-24 bg-white rounded-3xl mx-auto mb-4 overflow-hidden shadow-lg">
            {resident.photoUrl ? <img src={resident.photoUrl} alt="" className="w-full h-full object-cover" /> : <Users className="w-full h-full p-6 text-zinc-300" />}
          </div>
          <h2 className="text-2xl font-black uppercase tracking-tight">{resident.fullName}</h2>
          <p className="font-bold opacity-70">Resident ID: {resident.id.slice(0, 8).toUpperCase()}</p>
        </div>
        <div className="p-8 space-y-6 text-center">
          <div className="flex justify-center">
            <QRCodeSVG value={resident.id} size={160} level="H" includeMargin={true} className="p-2 bg-white rounded-2xl border-2 border-zinc-100" />
          </div>
          <div className="space-y-1">
            <p className="text-zinc-400 text-xs font-bold uppercase tracking-widest">HostelHub Pro Verified</p>
            <p className="text-zinc-900 font-bold">Scan for Attendance</p>
          </div>
          <button onClick={onClose} className="w-full py-3 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all">Close</button>
        </div>
      </motion.div>
    </div>
  );
};

const Attendance = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanMode, setScanMode] = useState<'smart' | 'check-in' | 'check-out'>('smart');
  const [settings, setSettings] = useState<HostelSettings | null>(null);
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualEntry, setManualEntry] = useState({ residentId: '', type: 'check-in' as any });
  const [residents, setResidents] = useState<Resident[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'attendance'), where('timestamp', '>', new Date(new Date().setHours(0,0,0,0))));
    const unsubLogs = onSnapshot(q, (snapshot) => {
      setLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    const unsubSettings = onSnapshot(doc(db, 'settings', 'hostel_config'), (doc) => {
      if (doc.exists()) setSettings(doc.data() as HostelSettings);
    });
    const unsubResidents = onSnapshot(collection(db, 'residents'), (snap) => {
      setResidents(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Resident)));
    });
    return () => { unsubLogs(); unsubSettings(); unsubResidents(); };
  }, []);

  const markAttendance = async (residentId: string, manualType?: 'check-in' | 'check-out') => {
    try {
      const resident = residents.find(r => r.id === residentId || r.mobile === residentId);
      if (!resident) {
        setMessage({ text: 'Resident not found', type: 'error' });
        setTimeout(() => setMessage(null), 3000);
        return;
      }

      // Use manualType if provided, otherwise use scanMode if not 'smart', otherwise toggle based on resident.status
      const type = manualType || (scanMode !== 'smart' ? scanMode : (resident.status === 'in' ? 'check-out' : 'check-in'));
      const now = new Date();
      let status = type === 'check-in' ? 'present' : 'out';

      if (type === 'check-in' && settings) {
        const [lateH, lateM] = settings.lateTime.split(':').map(Number);
        const [checkInH, checkInM] = (settings.checkInTime || '06:00').split(':').map(Number);
        
        const nowMinutes = now.getHours() * 60 + now.getMinutes();
        const lateMinutes = lateH * 60 + lateM;
        const checkInMinutes = checkInH * 60 + checkInM;

        // Late if:
        // 1. Current time is after lateTime (e.g., 22:30 > 22:00)
        // 2. Current time is before checkInTime (e.g., 01:00 < 06:00)
        if (nowMinutes > lateMinutes || nowMinutes < checkInMinutes) {
          status = 'late';
        }
      }

      await addDoc(collection(db, 'attendance'), {
        residentId: resident.id,
        type,
        status,
        timestamp: serverTimestamp()
      });
      
      await updateDoc(doc(db, 'residents', resident.id), {
        status: type === 'check-in' ? 'in' : 'out'
      });

      setMessage({ 
        text: `${resident.fullName} ${type === 'check-in' ? 'Checked In' : 'Checked Out'} ${status === 'late' ? '(LATE)' : ''}`, 
        type: status === 'late' ? 'error' : 'success' 
      });
      setTimeout(() => setMessage(null), 5000);
    } catch (e) {
      console.error(e);
      setMessage({ text: 'Error marking attendance', type: 'error' });
      setTimeout(() => setMessage(null), 3000);
    }
  };

  useEffect(() => {
    if (scanning) {
      const scanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: { width: 250, height: 250 } }, false);
      scanner.render(async (decodedText) => {
        scanner.clear();
        setScanning(false);
        await markAttendance(decodedText);
      }, (error) => {
        // console.warn(error);
      });
      return () => {
        try { scanner.clear(); } catch(e) {}
      };
    }
  }, [scanning]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await markAttendance(manualEntry.residentId, manualEntry.type);
    setShowManualModal(false);
    setManualEntry({ residentId: '', type: 'check-in' });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-zinc-900">Attendance System</h1>
        <p className="text-zinc-500">Scan QR code to mark check-in or check-out.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 bg-zinc-900 rounded-[2rem] aspect-video flex flex-col items-center justify-center text-zinc-500 border-4 border-zinc-800 overflow-hidden relative">
          {scanning ? (
            <div id="reader" className="w-full h-full" />
          ) : (
            <>
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_transparent_0%,_black_100%)] opacity-50" />
              <QrCode size={64} className="mb-4 opacity-20" />
              <div className="flex flex-col items-center gap-6 z-10">
                <div className="flex bg-zinc-800 p-1 rounded-2xl border border-zinc-700">
                  <button 
                    onClick={() => setScanMode('smart')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${scanMode === 'smart' ? 'bg-emerald-500 text-zinc-900' : 'text-zinc-400 hover:text-white'}`}
                  >
                    Smart Toggle
                  </button>
                  <button 
                    onClick={() => setScanMode('check-in')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${scanMode === 'check-in' ? 'bg-emerald-500 text-zinc-900' : 'text-zinc-400 hover:text-white'}`}
                  >
                    Force In
                  </button>
                  <button 
                    onClick={() => setScanMode('check-out')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${scanMode === 'check-out' ? 'bg-emerald-500 text-zinc-900' : 'text-zinc-400 hover:text-white'}`}
                  >
                    Force Out
                  </button>
                </div>
                <button 
                  onClick={() => setScanning(true)}
                  className="px-12 py-4 bg-emerald-500 text-zinc-900 rounded-2xl font-black text-lg hover:bg-emerald-400 transition-all shadow-xl shadow-emerald-500/20 flex items-center gap-3"
                >
                  <QrCode size={24} />
                  {scanMode === 'smart' ? 'Start Smart Scan' : `Start ${scanMode === 'check-in' ? 'Check-In' : 'Check-Out'} Scan`}
                </button>
              </div>
            </>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-zinc-100">
            <h3 className="font-bold mb-4">Quick Stats</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Present</span>
                <span className="font-bold text-emerald-600">{logs.filter(l => l.status === 'present').length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Late</span>
                <span className="font-bold text-amber-600">{logs.filter(l => l.status === 'late').length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Total Logs</span>
                <span className="font-bold text-zinc-900">{logs.length}</span>
              </div>
            </div>
          </div>

          <div className="bg-emerald-500 p-6 rounded-3xl shadow-lg shadow-emerald-500/20 text-zinc-900">
            <h3 className="font-bold mb-2">Manual Entry</h3>
            <p className="text-sm opacity-80 mb-4">Mark attendance manually if QR scan fails.</p>
            <button 
              onClick={() => setShowManualModal(true)}
              className="w-full py-2 bg-zinc-900 text-white rounded-xl font-bold text-sm"
            >
              Open Manual Log
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white p-8 rounded-3xl shadow-sm border border-zinc-100">
        <h3 className="text-xl font-bold mb-6">Today's Logs</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left border-b border-zinc-100">
                <th className="pb-4 font-semibold text-zinc-500">Resident</th>
                <th className="pb-4 font-semibold text-zinc-500">Type</th>
                <th className="pb-4 font-semibold text-zinc-500">Time</th>
                <th className="pb-4 font-semibold text-zinc-500">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-50">
              {logs.sort((a, b) => b.timestamp?.seconds - a.timestamp?.seconds).map(log => {
                const resident = residents.find(r => r.id === log.residentId);
                return (
                  <tr key={log.id}>
                    <td className="py-4">
                      <p className="font-bold text-zinc-900">{resident?.fullName || 'Unknown'}</p>
                      <p className="text-xs text-zinc-500">{log.residentId.slice(0, 8).toUpperCase()}</p>
                    </td>
                    <td className="py-4 text-zinc-600 capitalize">{log.type}</td>
                    <td className="py-4 text-zinc-600">{log.timestamp?.toDate().toLocaleTimeString()}</td>
                    <td className="py-4">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                        log.status === 'late' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {showManualModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-2xl font-bold">Manual Entry</h3>
                <button onClick={() => setShowManualModal(false)} className="p-2 hover:bg-zinc-100 rounded-full transition-all"><X /></button>
              </div>
              <form onSubmit={handleManualSubmit} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Resident</label>
                  <select 
                    required
                    value={manualEntry.residentId}
                    onChange={(e) => setManualEntry({...manualEntry, residentId: e.target.value})}
                    className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="">Select Resident</option>
                    {residents.map(r => <option key={r.id} value={r.id}>{r.fullName}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700">Entry Type</label>
                  <select 
                    value={manualEntry.type}
                    onChange={(e) => setManualEntry({...manualEntry, type: e.target.value as any})}
                    className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="check-in">Check-In</option>
                    <option value="check-out">Check-Out</option>
                  </select>
                </div>
                <button type="submit" className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all">
                  Mark Attendance
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Infrastructure = () => {
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [categories, setCategories] = useState<RoomCategory[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  
  const [selectedHostel, setSelectedHostel] = useState<Hostel | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<Block | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [editingHostel, setEditingHostel] = useState<Hostel | null>(null);
  const [editingBlock, setEditingBlock] = useState<Block | null>(null);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  const [selectedRoomForView, setSelectedRoomForView] = useState<Room | null>(null);

  const [showAddHostel, setShowAddHostel] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [showAddBlock, setShowAddBlock] = useState(false);

  useEffect(() => {
    const unsubHostels = onSnapshot(collection(db, 'hostels'), (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Hostel));
      setHostels(data);
      if (data.length > 0 && !selectedHostel) setSelectedHostel(data[0]);
    });
    const unsubBlocks = onSnapshot(collection(db, 'blocks'), (snap) => {
      setBlocks(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Block)));
    });
    const unsubRooms = onSnapshot(collection(db, 'rooms'), (snap) => {
      setRooms(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Room)));
    });
    const unsubCategories = onSnapshot(collection(db, 'roomCategories'), (snap) => {
      setCategories(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as RoomCategory)));
    });
    const unsubBeds = onSnapshot(collection(db, 'beds'), (snap) => {
      setBeds(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Bed)));
    });

    const unsubResidents = onSnapshot(collection(db, 'residents'), (snap) => {
      setResidents(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Resident)));
    });

    return () => {
      unsubHostels();
      unsubBlocks();
      unsubRooms();
      unsubCategories();
      unsubBeds();
      unsubResidents();
    };
  }, []);

  const [residents, setResidents] = useState<Resident[]>([]);

  useEffect(() => {
    if (selectedHostel) {
      const hostelBlocks = blocks.filter(b => b.hostelId === selectedHostel.id);
      if (hostelBlocks.length > 0) {
        setSelectedBlock(hostelBlocks[0]);
      } else {
        setSelectedBlock(null);
      }
    }
  }, [selectedHostel, blocks]);

  const handleAddHostel = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get('name') as string;
    const address = formData.get('address') as string;

    if (editingHostel) {
      await updateDoc(doc(db, 'hostels', editingHostel.id), { name, address });
      setEditingHostel(null);
    } else {
      await addDoc(collection(db, 'hostels'), { name, address });
    }
    setShowAddHostel(false);
  };

  const deleteHostel = async (id: string) => {
    if (window.confirm('Are you sure? This will not delete blocks/rooms inside.')) {
      await deleteDoc(doc(db, 'hostels', id));
      if (selectedHostel?.id === id) setSelectedHostel(null);
    }
  };

  const handleAddBlock = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedHostel) return;
    const formData = new FormData(e.currentTarget);
    const name = formData.get('name') as string;

    if (editingBlock) {
      await updateDoc(doc(db, 'blocks', editingBlock.id), { name });
      setEditingBlock(null);
    } else {
      await addDoc(collection(db, 'blocks'), {
        hostelId: selectedHostel.id,
        name
      });
    }
    setShowAddBlock(false);
  };

  const deleteBlock = async (id: string) => {
    if (window.confirm('Delete this block?')) {
      await deleteDoc(doc(db, 'blocks', id));
      if (selectedBlock?.id === id) setSelectedBlock(null);
    }
  };

  const handleAddCategory = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const amenities = (formData.get('amenities') as string).split(',').map(s => s.trim());
    await addDoc(collection(db, 'roomCategories'), {
      name: formData.get('name'),
      basePrice: Number(formData.get('basePrice')),
      capacity: Number(formData.get('capacity')),
      amenities
    });
    setShowAddCategory(false);
  };

  const handleAddRoom = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedBlock) return;
    const formData = new FormData(e.currentTarget);
    const categoryId = formData.get('categoryId') as string;
    const roomNumber = formData.get('roomNumber') as string;
    const floor = formData.get('floor') as string;
    
    const category = categories.find(c => c.id === categoryId);
    if (!category) return;

    if (editingRoom) {
      await updateDoc(doc(db, 'rooms', editingRoom.id), {
        roomNumber,
        categoryId,
        floor
      });
      setEditingRoom(null);
    } else {
      const roomRef = await addDoc(collection(db, 'rooms'), {
        blockId: selectedBlock.id,
        roomNumber,
        categoryId,
        status: 'available',
        floor
      });

      // Create beds automatically based on category capacity
      for (let i = 1; i <= category.capacity; i++) {
        await addDoc(collection(db, 'beds'), {
          roomId: roomRef.id,
          bedNumber: `${roomNumber}-${String.fromCharCode(64 + i)}`,
          status: 'available'
        });
      }
    }
    setShowAddRoom(false);
  };

  const deleteRoom = async (id: string) => {
    if (window.confirm('Delete this room and its beds?')) {
      await deleteDoc(doc(db, 'rooms', id));
      // Also delete beds
      const roomBeds = beds.filter(b => b.roomId === id);
      for (const bed of roomBeds) {
        await deleteDoc(doc(db, 'beds', bed.id));
      }
    }
  };

  const toggleRoomRepair = async (room: Room) => {
    await updateDoc(doc(db, 'rooms', room.id), {
      status: room.status === 'repair' ? 'available' : 'repair'
    });
  };

  const toggleBedRepair = async (bed: Bed) => {
    if (bed.status === 'occupied') return;
    await updateDoc(doc(db, 'beds', bed.id), {
      status: bed.status === 'repair' ? 'available' : 'repair'
    });
  };

  const currentBlocks = selectedHostel ? blocks.filter(b => b.hostelId === selectedHostel.id) : [];
  const currentRooms = selectedBlock ? rooms.filter(r => r.blockId === selectedBlock.id) : [];

  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Infrastructure</h1>
          <p className="text-zinc-500">Manage hostels, categories, and rooms.</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={() => setShowAddCategory(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-zinc-200 text-zinc-900 rounded-xl font-bold hover:bg-zinc-50 transition-all"
          >
            <Settings size={18} />
            Categories
          </button>
          <button 
            onClick={() => setShowAddHostel(true)}
            className="flex items-center gap-2 px-6 py-3 bg-zinc-900 text-white rounded-xl font-bold hover:bg-zinc-800 transition-all"
          >
            <Plus size={20} />
            Add Hostel
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Hostels List */}
        <div className="lg:col-span-1 space-y-4">
          <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-widest px-2">Hostels</h3>
          {hostels.map((h) => (
              <div 
                key={h.id} 
                onClick={() => setSelectedHostel(h)}
                className={`p-6 rounded-3xl border group transition-all cursor-pointer ${selectedHostel?.id === h.id ? 'bg-white border-emerald-500 shadow-md' : 'bg-zinc-50 border-zinc-100 hover:bg-white'}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-zinc-900">{h.name}</h3>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={(e) => { e.stopPropagation(); setEditingHostel(h); setShowAddHostel(true); }} className="p-1 text-zinc-400 hover:text-emerald-500"><Edit size={14} /></button>
                    <button onClick={(e) => { e.stopPropagation(); deleteHostel(h.id); }} className="p-1 text-zinc-400 hover:text-rose-500"><Trash2 size={14} /></button>
                  </div>
                </div>
                <p className="text-zinc-500 text-sm">
                  {blocks.filter(b => b.hostelId === h.id).length} Blocks • {rooms.filter(r => blocks.find(b => b.id === r.blockId && b.hostelId === h.id)).length} Rooms
                </p>
              </div>
          ))}
        </div>

        {/* Main View */}
        <div className="lg:col-span-3 space-y-6">
          {selectedHostel ? (
            <>
              {/* Blocks Tabs */}
              <div className="flex items-center justify-between">
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {currentBlocks.map(b => (
                    <button
                      key={b.id}
                      onClick={() => setSelectedBlock(b)}
                      className={`group relative px-6 py-2 rounded-xl font-bold whitespace-nowrap transition-all ${selectedBlock?.id === b.id ? 'bg-zinc-900 text-white' : 'bg-white border border-zinc-200 text-zinc-500 hover:border-zinc-300'}`}
                    >
                      {b.name}
                      <div className="absolute -top-2 -right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <div onClick={(e) => { e.stopPropagation(); setEditingBlock(b); setShowAddBlock(true); }} className="p-1 bg-white border border-zinc-200 rounded-full text-zinc-400 hover:text-emerald-500 shadow-sm"><Edit size={10} /></div>
                        <div onClick={(e) => { e.stopPropagation(); deleteBlock(b.id); }} className="p-1 bg-white border border-zinc-200 rounded-full text-zinc-400 hover:text-rose-500 shadow-sm"><Trash2 size={10} /></div>
                      </div>
                    </button>
                  ))}
                  <button 
                    onClick={() => setShowAddBlock(true)}
                    className="px-4 py-2 rounded-xl border border-dashed border-zinc-300 text-zinc-400 hover:border-zinc-400 hover:text-zinc-500 transition-all"
                  >
                    <Plus size={18} />
                  </button>
                </div>
                {selectedBlock && (
                  <button 
                    onClick={() => setShowAddRoom(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-zinc-900 rounded-xl font-bold hover:bg-emerald-400 transition-all"
                  >
                    <Plus size={18} /> Add Room
                  </button>
                )}
              </div>

              {/* Rooms Grid */}
              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-zinc-100 min-h-[400px]">
                {selectedBlock ? (
                  <>
                    <div className="flex items-center justify-between mb-8">
                      <h3 className="text-xl font-bold">{selectedBlock.name} - Rooms</h3>
                      <div className="flex flex-wrap gap-4">
                        <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          <div className="w-3 h-3 bg-emerald-500 rounded-full" /> Vacant
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          <div className="w-3 h-3 bg-indigo-500 rounded-full" /> Partially Sold
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          <div className="w-3 h-3 bg-rose-500 rounded-full" /> Sold Out
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          <div className="w-3 h-3 bg-rose-300 rounded-full" /> Resident Out
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          <div className="w-3 h-3 bg-amber-500 rounded-full" /> Repair
                        </div>
                      </div>
                          <div className="space-y-12">
                      {(Object.entries(
                        currentRooms.reduce((acc, room) => {
                          const floor = room.floor || 'Ground Floor';
                          if (!acc[floor]) acc[floor] = [];
                          acc[floor].push(room);
                          return acc;
                        }, {} as Record<string, Room[]>)
                      ) as [string, Room[]][]).sort().map(([floorName, floorRooms]) => (
                        <div key={floorName} className="space-y-6">
                          <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                            <h4 className="text-sm font-black text-zinc-400 uppercase tracking-widest">{floorName}</h4>
                            <div className="flex gap-2">
                              <button 
                                onClick={() => {
                                  const newName = window.prompt('Rename Floor:', floorName);
                                  if (newName && newName !== floorName) {
                                    floorRooms.forEach(r => updateDoc(doc(db, 'rooms', r.id), { floor: newName }));
                                  }
                                }}
                                className="text-[10px] font-bold text-zinc-400 hover:text-emerald-500 transition-all uppercase tracking-wider"
                              >
                                Rename
                              </button>
                              <button 
                                onClick={() => {
                                  if (window.confirm(`Delete all ${floorRooms.length} rooms on ${floorName}?`)) {
                                    floorRooms.forEach(r => deleteRoom(r.id));
                                  }
                                }}
                                className="text-[10px] font-bold text-zinc-400 hover:text-rose-500 transition-all uppercase tracking-wider"
                              >
                                Delete Floor
                              </button>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                            {floorRooms.map((room) => {
                              const category = categories.find(c => c.id === room.categoryId);
                              const roomBeds = beds.filter(b => b.roomId === room.id);
                              const occupiedCount = roomBeds.filter(b => b.status === 'occupied').length;
                              
                              let roomStatusLabel = 'Vacant';
                              let roomStatusColor = 'border-emerald-100 bg-emerald-50/30';
                              let badgeColor = 'bg-emerald-100 text-emerald-700';

                              if (room.status === 'repair') {
                                roomStatusLabel = 'Repair';
                                roomStatusColor = 'border-amber-100 bg-amber-50/30';
                                badgeColor = 'bg-amber-100 text-amber-700';
                              } else if (occupiedCount === roomBeds.length && roomBeds.length > 0) {
                                roomStatusLabel = 'Sold Out';
                                roomStatusColor = 'border-rose-100 bg-rose-50/30';
                                badgeColor = 'bg-rose-100 text-rose-700';
                              } else if (occupiedCount > 0) {
                                roomStatusLabel = 'Partially Sold';
                                roomStatusColor = 'border-indigo-100 bg-indigo-50/30';
                                badgeColor = 'bg-indigo-100 text-indigo-700';
                              }

                              return (
                                <div 
                                  key={room.id} 
                                  onClick={() => setSelectedRoom(room)}
                                  className={`p-5 rounded-3xl border-2 transition-all cursor-pointer hover:scale-[1.02] group relative ${roomStatusColor}`}
                                >
                                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                                    <button onClick={(e) => { e.stopPropagation(); setEditingRoom(room); setShowAddRoom(true); }} className="p-1.5 bg-white border border-zinc-100 rounded-lg text-zinc-400 hover:text-emerald-500 shadow-sm"><Edit size={12} /></button>
                                    <button onClick={(e) => { e.stopPropagation(); deleteRoom(room.id); }} className="p-1.5 bg-white border border-zinc-100 rounded-lg text-zinc-400 hover:text-rose-500 shadow-sm"><Trash2 size={12} /></button>
                                  </div>

                                  <div className="flex justify-between items-start mb-3">
                                    <div>
                                      <p className="font-bold text-zinc-900 text-lg">Room {room.roomNumber}</p>
                                      <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">{category?.name || 'No Category'}</p>
                                    </div>
                                    <div className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase ${badgeColor}`}>
                                      {roomStatusLabel}
                                    </div>
                                  </div>
                                  
                                  <div className="flex justify-between items-center mt-4">
                                    <div className="flex flex-wrap gap-1.5 max-w-[120px]">
                                      {roomBeds.map(bed => {
                                        const resident = residents.find(r => r.id === bed.residentId);
                                        return (
                                          <div 
                                            key={bed.id} 
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              toggleBedRepair(bed);
                                            }}
                                            title={`Bed ${bed.bedNumber} - ${bed.status}${resident ? ` (Resident ${resident.status})` : ''}`}
                                            className={`w-4 h-4 rounded-full relative shadow-sm border border-white/50 ${
                                              bed.status === 'occupied' 
                                                ? resident?.status === 'in' ? 'bg-rose-500' : 'bg-rose-300' 
                                                : bed.status === 'repair' ? 'bg-amber-500' : 'bg-emerald-500'
                                            }`}
                                          >
                                            {bed.status === 'occupied' && resident?.status === 'in' && (
                                              <div className="absolute -top-1 -right-1 w-2 h-2 bg-white rounded-full border border-rose-500" />
                                            )}
                                          </div>
                                        );
                                      })}
                                      {roomBeds.length === 0 && <p className="text-[10px] text-zinc-400 italic">No beds</p>}
                                    </div>
                                    <div className="flex gap-1">
                                      <button 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedRoomForView(room);
                                        }}
                                        className="p-1.5 hover:bg-zinc-100 rounded-lg text-zinc-400 hover:text-zinc-600 transition-all"
                                        title="Room Info"
                                      >
                                        <Info size={14} />
                                      </button>
                                      <button 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          addDoc(collection(db, 'beds'), {
                                            roomId: room.id,
                                            bedNumber: `${room.roomNumber}-${String.fromCharCode(64 + roomBeds.length + 1)}`,
                                            status: 'available'
                                          });
                                        }}
                                        className="p-1.5 hover:bg-zinc-100 rounded-lg text-zinc-400 hover:text-zinc-600 transition-all"
                                        title="Add Bed"
                                      >
                                        <Plus size={14} />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="mt-4 pt-4 border-t border-zinc-100">
                                    <div className="flex justify-between items-center mb-2">
                                      <span className="text-[10px] font-bold text-zinc-400 uppercase">Beds: {occupiedCount}/{roomBeds.length} Sold</span>
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                      {category?.amenities.slice(0, 3).map(a => (
                                        <span key={a} className="text-[9px] px-1.5 py-0.5 bg-white border border-zinc-100 rounded text-zinc-500 flex items-center gap-1">
                                          {a.toLowerCase().includes('wifi') && <Wifi size={8} />}
                                          {a.toLowerCase().includes('food') && <Coffee size={8} />}
                                          {a}
                                        </span>
                                      ))}
                                      {category?.amenities && category.amenities.length > 3 && <span className="text-[9px] text-zinc-400">+{category.amenities.length - 3}</span>}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                    {currentRooms.length === 0 && (
                        <div className="col-span-full flex flex-col items-center justify-center py-20 text-zinc-400 border-2 border-dashed border-zinc-100 rounded-[2.5rem]">
                          <Hotel size={48} className="mb-4 opacity-20" />
                          <p className="font-medium">No rooms in this block yet</p>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-zinc-400">
                    <MapPin size={48} className="mb-4 opacity-20" />
                    <p className="font-medium">Select a block to view rooms</p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white p-20 rounded-[2.5rem] shadow-sm border border-zinc-100 flex flex-col items-center justify-center text-zinc-400">
              <Home size={64} className="mb-6 opacity-20" />
              <h3 className="text-xl font-bold text-zinc-900 mb-2">Welcome to Infrastructure Management</h3>
              <p className="text-center max-w-md">Select a hostel from the sidebar or add a new one to start managing blocks, rooms, and beds.</p>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {showAddHostel && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-2xl font-bold">{editingHostel ? 'Edit Hostel' : 'Add New Hostel'}</h3>
                <button onClick={() => { setShowAddHostel(false); setEditingHostel(null); }} className="p-2 hover:bg-zinc-100 rounded-full transition-all"><X /></button>
              </div>
              <form onSubmit={handleAddHostel} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-500 px-1">Hostel Name</label>
                  <input name="name" defaultValue={editingHostel?.name} required className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="e.g. Main Boys Hostel" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-500 px-1">Address</label>
                  <textarea name="address" defaultValue={editingHostel?.address} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none h-32" placeholder="Full address..." />
                </div>
                <button type="submit" className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-900/20">
                  {editingHostel ? 'Update Hostel' : 'Create Hostel'}
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {showAddBlock && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-2xl font-bold">{editingBlock ? 'Edit Block' : 'Add Block'}</h3>
                <button onClick={() => { setShowAddBlock(false); setEditingBlock(null); }} className="p-2 hover:bg-zinc-100 rounded-full transition-all"><X /></button>
              </div>
              <form onSubmit={handleAddBlock} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-500 px-1">Block Name</label>
                  <input name="name" defaultValue={editingBlock?.name} required className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="e.g. Block A" />
                </div>
                <button type="submit" className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-900/20">
                  {editingBlock ? 'Update Block' : 'Add Block'}
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {showAddCategory && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-lg rounded-[2.5rem] p-10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-2xl font-bold">Room Categories</h3>
                <button onClick={() => setShowAddCategory(false)} className="p-2 hover:bg-zinc-100 rounded-full transition-all"><X /></button>
              </div>
              
              <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2 mb-8">
                {categories.map(cat => (
                  <div key={cat.id} className="p-4 bg-zinc-50 rounded-2xl border border-zinc-100">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-bold text-zinc-900">{cat.name}</h4>
                      <span className="text-emerald-600 font-bold">₹{cat.basePrice}/mo</span>
                    </div>
                    <p className="text-xs text-zinc-500 mb-3">Capacity: {cat.capacity} Beds</p>
                    <div className="flex flex-wrap gap-1">
                      {cat.amenities.map(a => (
                        <span key={a} className="text-[10px] px-2 py-0.5 bg-white border border-zinc-200 rounded-lg text-zinc-600">{a}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-6 border-t border-zinc-100">
                <h4 className="font-bold mb-4">Add New Category</h4>
                <form onSubmit={handleAddCategory} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <input name="name" required className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none text-sm" placeholder="Name (e.g. Deluxe)" />
                    <input name="basePrice" type="number" required className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none text-sm" placeholder="Price" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <input name="capacity" type="number" required className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none text-sm" placeholder="Beds Capacity" />
                    <input name="amenities" className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none text-sm" placeholder="Amenities (comma separated)" />
                  </div>
                  <button type="submit" className="w-full py-3 bg-emerald-500 text-zinc-900 rounded-xl font-bold hover:bg-emerald-400 transition-all">Create Category</button>
                </form>
              </div>
            </motion.div>
          </div>
        )}

        {showAddRoom && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-2xl font-bold">{editingRoom ? 'Edit Room' : 'Add Room'}</h3>
                <button onClick={() => { setShowAddRoom(false); setEditingRoom(null); }} className="p-2 hover:bg-zinc-100 rounded-full transition-all"><X /></button>
              </div>
              <form onSubmit={handleAddRoom} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-500 px-1">Room Number</label>
                    <input name="roomNumber" defaultValue={editingRoom?.roomNumber} required className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="e.g. 101" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-500 px-1">Floor</label>
                    <input name="floor" defaultValue={editingRoom?.floor} className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="e.g. Ground" />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-500 px-1">Category</label>
                  <select name="categoryId" defaultValue={editingRoom?.categoryId} required className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none appearance-none">
                    <option value="">Select Category</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name} ({cat.capacity} Beds)</option>
                    ))}
                  </select>
                </div>
                {!editingRoom && (
                  <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex gap-3">
                    <AlertCircle className="text-amber-500 shrink-0" size={20} />
                    <p className="text-xs text-amber-700 leading-relaxed">Beds will be automatically generated based on the selected category's capacity.</p>
                  </div>
                )}
                <button type="submit" className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-900/20">
                  {editingRoom ? 'Update Room' : 'Add Room'}
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {selectedRoomForView && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white w-full max-w-2xl rounded-[2.5rem] p-10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h3 className="text-2xl font-bold">Room {selectedRoomForView.roomNumber} Details</h3>
                  <p className="text-zinc-500">{selectedRoomForView.floor || 'Ground'} Floor • {selectedBlock?.name}</p>
                </div>
                <button onClick={() => setSelectedRoomForView(null)} className="p-2 hover:bg-zinc-100 rounded-full transition-all"><X /></button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div className="p-6 bg-zinc-50 rounded-3xl border border-zinc-100">
                    <h4 className="text-sm font-bold text-zinc-400 uppercase tracking-widest mb-4">Category Info</h4>
                    {(() => {
                      const cat = categories.find(c => c.id === selectedRoomForView.categoryId);
                      return (
                        <div className="space-y-3">
                          <div className="flex justify-between">
                            <span className="text-zinc-500">Type</span>
                            <span className="font-bold">{cat?.name}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-zinc-500">Price</span>
                            <span className="font-bold text-emerald-600">₹{cat?.basePrice}/mo</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-zinc-500">Capacity</span>
                            <span className="font-bold">{cat?.capacity} Beds</span>
                          </div>
                          <div className="pt-2 flex flex-wrap gap-1">
                            {cat?.amenities.map(a => (
                              <span key={a} className="text-[10px] px-2 py-1 bg-white border border-zinc-200 rounded-lg">{a}</span>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="p-6 bg-zinc-50 rounded-3xl border border-zinc-100">
                    <h4 className="text-sm font-bold text-zinc-400 uppercase tracking-widest mb-4">Occupancy Stats</h4>
                    {(() => {
                      const roomBeds = beds.filter(b => b.roomId === selectedRoomForView.id);
                      const occupied = roomBeds.filter(b => b.status === 'occupied').length;
                      const vacant = roomBeds.filter(b => b.status === 'available').length;
                      const repair = roomBeds.filter(b => b.status === 'repair').length;
                      return (
                        <div className="grid grid-cols-3 gap-4 text-center">
                          <div>
                            <p className="text-2xl font-bold text-rose-500">{occupied}</p>
                            <p className="text-[10px] font-bold text-zinc-400 uppercase">Sold</p>
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-emerald-500">{vacant}</p>
                            <p className="text-[10px] font-bold text-zinc-400 uppercase">Vacant</p>
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-amber-500">{repair}</p>
                            <p className="text-[10px] font-bold text-zinc-400 uppercase">Repair</p>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-zinc-400 uppercase tracking-widest px-2">Beds & Residents</h4>
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                    {beds.filter(b => b.roomId === selectedRoomForView.id).map(bed => {
                      const resident = residents.find(r => r.id === bed.residentId);
                      return (
                        <div key={bed.id} className="p-4 bg-white border border-zinc-100 rounded-2xl flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full ${bed.status === 'occupied' ? 'bg-rose-500' : bed.status === 'repair' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                            <div>
                              <p className="font-bold text-sm">Bed {bed.bedNumber}</p>
                              {resident ? (
                                <p className="text-xs text-zinc-500">{resident.fullName} • {resident.mobile}</p>
                              ) : (
                                <p className="text-xs text-zinc-400 italic">{bed.status === 'repair' ? 'Under Maintenance' : 'Vacant'}</p>
                              )}
                            </div>
                          </div>
                          {bed.status !== 'occupied' && (
                            <button 
                              onClick={() => toggleBedRepair(bed)}
                              className={`p-2 rounded-lg transition-all ${bed.status === 'repair' ? 'text-emerald-500 hover:bg-emerald-50' : 'text-amber-500 hover:bg-amber-50'}`}
                            >
                              <Settings size={14} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Auth = ({ onLogin }: { onLogin: () => void }) => {
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminId === 'admin' && password === '12345') {
      localStorage.setItem('hostel_admin_session', 'true');
      onLogin();
    } else {
      setError('Invalid ID or Password');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white p-12 rounded-[3rem] shadow-xl shadow-zinc-200/50 text-center space-y-8">
        <div className="w-20 h-20 bg-emerald-500 rounded-3xl flex items-center justify-center text-zinc-900 font-black text-4xl mx-auto shadow-lg shadow-emerald-500/30">H</div>
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Admin Panel</h1>
          <p className="text-zinc-500 mt-2">HostelHub Pro Management Suite</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4 text-left">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-zinc-700">Admin ID</label>
            <input 
              type="text" 
              value={adminId}
              onChange={(e) => setAdminId(e.target.value)}
              className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" 
              placeholder="Enter Admin ID" 
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-zinc-700">Password</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none" 
              placeholder="Enter Password" 
            />
          </div>
          {error && <p className="text-rose-500 text-sm font-bold">{error}</p>}
          <button type="submit" className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-900/20">
            Login to Dashboard
          </button>
        </form>
        <div className="pt-4 border-t border-zinc-50">
          <p className="text-xs text-zinc-400 mb-1">Secure Admin Access Only</p>
          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
            Developed by <span className="text-emerald-600">Digital Communique Private Limited</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const session = localStorage.getItem('hostel_admin_session');
    if (session === 'true') {
      setIsAdmin(true);
    }
    setLoading(false);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('hostel_admin_session');
    setIsAdmin(false);
  };

  if (loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-50 gap-4">
      <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      <p className="text-zinc-400 font-medium animate-pulse">Initializing HostelHub Pro...</p>
    </div>
  );

  if (!isAdmin) return <Auth onLogin={() => setIsAdmin(true)} />;

  return (
    <Router>
      <div className="min-h-screen bg-zinc-50 flex">
        <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} onLogout={handleLogout} />
        
        <main className="flex-1 lg:ml-64 p-6 lg:p-10">
          <div className="max-w-7xl mx-auto">
            <div className="lg:hidden mb-6 flex items-center justify-between">
              <button onClick={() => setSidebarOpen(true)} className="p-2 bg-white rounded-xl shadow-sm border border-zinc-100">
                <Menu size={24} />
              </button>
              <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center font-bold">H</div>
            </div>

            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/residents" element={<ResidentList />} />
              <Route path="/add-resident" element={<AddResident />} />
              <Route path="/attendance" element={<Attendance />} />
              <Route path="/infrastructure" element={<Infrastructure />} />
              <Route path="/operations" element={<Operations />} />
              <Route path="/accounting" element={<Accounting />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/parcels" element={<ParcelManagement />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<div className="text-center py-20"><h2 className="text-2xl font-bold text-zinc-400">Module Coming Soon</h2></div>} />
            </Routes>
          </div>
        </main>
      </div>
    </Router>
  );
}
