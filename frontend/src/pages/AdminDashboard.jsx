// src/pages/AdminDashboard.jsx
import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import NavBar from "../components/NavBar";
import api, { adminApi } from "../services/api";
import NotificationDropdown from "../components/NotificationDropdown";
import AdminLotDetailsModal from "../components/AdminLotDetailsModal";

const VEHICLE_TYPES = [
  { id: 'bike', label: 'Bike / Motorcycle', group: 'regular', db: 'bike' },
  { id: 'car', label: 'Car / Sedan', group: 'regular', db: 'car' },
  { id: 'suv', label: 'SUV / Truck', group: 'regular', db: 'suv' },
  { id: 'bus', label: 'Bus / Large Vehicle', group: 'regular', db: 'bus' },
  { id: 'evBike', label: 'Electric Bike / Scooter', group: 'ev', db: 'ev_bike' },
  { id: 'evCar', label: 'Electric Car', group: 'ev', db: 'ev_car' },
  { id: 'evSuv', label: 'Electric SUV / Truck', group: 'ev', db: 'ev_suv' },
];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [lots, setLots] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [selectedLot, setSelectedLot] = useState(null);
  const fileInputRef = useRef(null);

  // Header State
  const [user, setUser] = useState(JSON.parse(localStorage.getItem("pe_user") || "{}"));
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    fetchNotifications();
    // Poll for new notifications every minute
    const interval = setInterval(fetchNotifications, 60000);

    // Click outside for profile menu
    const handleClickOutside = (event) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      clearInterval(interval);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const fetchNotifications = async () => {
    try {
      const response = await api.get("/user/notifications");
      setNotifications(response.notifications);
    } catch (error) {
      console.error("Failed to fetch notifications", error);
    } finally {
      setLoadingNotifications(false);
    }
  };

  const handleMarkAsRead = async (id) => {
    try {
      await api.patch(`/user/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (error) {
      console.error("Failed to mark as read", error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.patch("/user/notifications/read-all");
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (error) {
      console.error("Failed to mark all as read", error);
    }
  };

  const handleDeleteNotification = async (id) => {
    try {
      await api.delete(`/user/notifications/${id}`);
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch (error) {
      console.error("Failed to delete notification", error);
    }
  };

  const handleClearAllNotifications = async () => {
    try {
      await api.delete("/user/notifications");
      setNotifications([]);
    } catch (error) {
      console.error("Failed to clear notifications", error);
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      const newImages = files.map(file => ({
        file,
        preview: URL.createObjectURL(file)
      }));
      setNewLot(prev => ({
        ...prev,
        images: [...prev.images, ...newImages]
      }));
    }
  };

  const removeImage = (index) => {
    setNewLot(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  // New state structure matching the redesign
  const [newLot, setNewLot] = useState({
    name: "",
    address: "",
    description: "",
    pricing: {}, // Stores { [vehicleId]: { hourly: "", daily: "", monthly: "" } }
    capacity: {}, // Stores { [vehicleId]: number }
    vehicleTypes: {
      bike: false,
      car: false,
      suv: false,
      bus: false,
      evBike: false,
      evCar: false,
      evSuv: false,
    },
    amenities: {
      covered: false,
      evCharging: false,
      cctv: false,
      access247: false,
    },
    images: [],
  });

  useEffect(() => {
    fetchLots();
  }, []);

  const fetchLots = async () => {
    try {
      const response = await adminApi.getLots();
      setLots(response.lots);
    } catch (error) {
      console.error("Failed to fetch lots", error);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("pe_token");
    localStorage.removeItem("pe_user");
    navigate("/login");
  };

  const handleDeleteLot = async (id) => {
    if (!window.confirm("Are you sure you want to delete this parking spot? This action cannot be undone.")) {
      return;
    }
    try {
      await adminApi.deleteLot(id);
      setLots(prev => prev.filter(lot => lot.id !== id));
      alert("Parking spot deleted successfully");
    } catch (error) {
      console.error("Failed to delete lot", error);
      alert("Failed to delete parking spot");
    }
  };

  const handleAddLot = async (e) => {
    e.preventDefault();
    try {
      // Validation
      if (!newLot.name.trim()) return alert("Please enter a spot name.");
      if (!newLot.address.trim()) return alert("Please enter a location.");

      const selectedTypes = VEHICLE_TYPES.filter(type => newLot.vehicleTypes[type.id]);
      if (selectedTypes.length === 0) return alert("Please select at least one vehicle type.");

      for (const type of selectedTypes) {
        const price = newLot.pricing[type.id];
        if (!price || !price.hourly) {
          return alert(`Please enter hourly pricing for ${type.label}.`);
        }
        if (!newLot.capacity[type.id]) {
          return alert(`Please enter capacity for ${type.label}.`);
        }
      }

      if (newLot.images.length === 0) return alert("Please upload at least one image.");

      // Map UI state to Backend Payload

      // 1. Calculate Capacity Breakdown & Total Capacity
      const capacityBreakdown = {};
      let totalCapacity = 0;

      VEHICLE_TYPES.forEach(type => {
        if (newLot.vehicleTypes[type.id]) {
          const cap = Number(newLot.capacity[type.id]) || 0;
          // Accumulate capacity for backend keys
          capacityBreakdown[type.db] = (capacityBreakdown[type.db] || 0) + cap;
          totalCapacity += cap;
        }
      });

      // 2. Map Pricing
      const pricingPayload = VEHICLE_TYPES
        .filter(type => newLot.vehicleTypes[type.id])
        .map(type => {
          const price = newLot.pricing[type.id] || {};
          return {
            vehicleType: type.db,
            hourly: Number(price.hourly) || null,
            daily: Number(price.daily) || null,
            monthly: Number(price.monthly) || null,
          };
        });

      // 3. Map Amenities
      const amenitiesList = [];
      if (newLot.amenities.covered) amenitiesList.push("Covered Parking");
      if (newLot.amenities.cctv) amenitiesList.push("CCTV / Security");
      if (newLot.amenities.access247) amenitiesList.push("24/7 Access");
      if (newLot.amenities.evCharging) amenitiesList.push("EV Charging");

      // 4. Create FormData
      const formData = new FormData();
      formData.append("name", newLot.name);
      formData.append("address", newLot.address);
      formData.append("city", "Hubli");
      formData.append("latitude", "12.9716");
      formData.append("longitude", "77.5946");
      formData.append("hasEv", String(newLot.amenities.evCharging || newLot.vehicleTypes.evBike || newLot.vehicleTypes.evCar || newLot.vehicleTypes.evSuv));
      formData.append("totalCapacity", String(totalCapacity));
      formData.append("capacityBreakdown", JSON.stringify(capacityBreakdown));
      formData.append("amenities", JSON.stringify(amenitiesList));
      formData.append("pricing", JSON.stringify(pricingPayload));

      // Append images
      newLot.images.forEach((img) => {
        formData.append("images", img.file);
      });

      await adminApi.addLot(formData);

      setShowAddModal(false);
      alert("Parking lot added successfully!");
      fetchLots();
      // Reset form
      setNewLot({
        name: "",
        address: "",
        description: "",
        pricing: {},
        capacity: {},
        vehicleTypes: { bike: false, car: false, suv: false, bus: false, evBike: false, evCar: false, evSuv: false },
        amenities: { covered: false, evCharging: false, cctv: false, access247: false },
        images: [],
      });
    } catch (error) {
      console.error("Failed to add lot", error);
      let message = error.response?.data?.message || "Failed to add parking lot";
      if (error.response?.data?.issues) {
        message += "\n" + error.response.data.issues.map(i => `${i.path.join('.')}: ${i.message}`).join("\n");
      }
      alert(message);
    }
  };

  const menuItems = [
    {
      name: "Dashboard", icon: (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
        </svg>
      )
    },
    {
      name: "My Parking Spots", icon: (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
        </svg>
      )
    },
    {
      name: "Bookings", icon: (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
        </svg>
      )
    },
    {
      name: "Add New Spot", action: () => setShowAddModal(true), highlight: true, icon: (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v6m3-3H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    {
      name: "Earnings / Revenue", icon: (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    {
      name: "Messages", icon: (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
        </svg>
      )
    },
    {
      name: "Reviews", icon: (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
        </svg>
      )
    },
    {
      name: "Help & Support", icon: (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
        </svg>
      )
    },
  ];

  return (
    <>
      <NavBar>
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 text-gray-400 hover:text-white transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
            </svg>
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-[#0F172A]"></span>
            )}
          </button>

          {showNotifications && (
            <NotificationDropdown
              notifications={notifications}
              loading={loadingNotifications}
              onClose={() => setShowNotifications(false)}
              onMarkAsRead={handleMarkAsRead}
              onMarkAllAsRead={handleMarkAllAsRead}
              onDelete={handleDeleteNotification}
              onClearAll={handleClearAllNotifications}
            />
          )}
        </div>

        <div className="relative" ref={profileMenuRef}>
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-3 pl-6 border-l border-white/10 hover:opacity-80 transition-opacity"
          >
            <img
              src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.name || 'Admin'}`}
              alt="User"
              className="h-9 w-9 rounded-full bg-gray-100 ring-2 ring-white/10"
            />
            <div className="hidden md:block text-left">
              <p className="text-sm font-medium text-white">{user.name || 'Admin User'}</p>
              <p className="text-xs text-gray-400 capitalize">{user.role || 'Admin'}</p>
            </div>
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 top-12 w-48 bg-white rounded-xl shadow-xl border border-gray-100 py-1 z-50">
              <Link
                to="/admin/profile"
                className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                onClick={() => setShowProfileMenu(false)}
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                </svg>
                My Profile
              </Link>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 text-left"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                </svg>
                Logout
              </button>
            </div>
          )}
        </div>
      </NavBar>

      <div className="flex min-h-[calc(100vh-80px)] bg-gray-50">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-gray-200 hidden md:flex flex-col">
          <div className="p-4 space-y-1 flex-1">
            {menuItems.map((item) => (
              <button
                key={item.name}
                onClick={() => {
                  if (item.action) item.action();
                  else setActiveTab(item.name);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${item.highlight
                  ? "bg-blue-50 text-blue-600 hover:bg-blue-100"
                  : activeTab === item.name
                    ? "text-gray-900 bg-gray-100"
                    : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                  }`}
              >
                {item.icon}
                {item.name}
              </button>
            ))}
          </div>

          <div className="p-4 border-t border-gray-100">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-all"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
              </svg>
              Logout
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 py-8 px-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-8">
            <header className="flex justify-between items-center">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">{activeTab}</h1>
                <p className="text-gray-500 mt-1">Manage your parking lots</p>
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="md:hidden px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all"
              >
                Add Parking Slot
              </button>
            </header>

            {activeTab === "Dashboard" || activeTab === "My Parking Spots" ? (
              <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-6">Your Parking Lots</h2>
                <div className="space-y-4">
                  {lots.length > 0 ? (
                    lots.map((lot) => (
                      <div
                        key={lot.id}
                        onClick={() => setSelectedLot(lot)}
                        className="p-4 rounded-xl border border-gray-100 hover:border-blue-100 hover:bg-blue-50/30 transition-all group cursor-pointer"
                      >
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="font-semibold text-lg text-gray-900 group-hover:text-blue-700 transition-colors">{lot.name}</h3>
                          <div className="flex items-center gap-2">
                            <span className="text-xs px-2 py-1 rounded-full bg-blue-50 text-blue-600 border border-blue-100 font-medium">
                              {lot.city}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteLot(lot.id);
                              }}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete Spot"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                              </svg>
                            </button>
                          </div>
                        </div>
                        <p className="text-sm text-gray-500 mb-3">{lot.address}</p>
                        <div className="flex flex-wrap gap-2 text-xs text-gray-500">
                          <span className="flex items-center gap-1.5 bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            Capacity: {lot.total_capacity}
                          </span>
                          {lot.has_ev && (
                            <span className="flex items-center gap-1.5 bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                              EV Support
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                      <p className="text-gray-500">No parking lots created yet.</p>
                      <button
                        onClick={() => setShowAddModal(true)}
                        className="text-blue-600 font-medium mt-2 hover:underline"
                      >
                        Create your first lot
                      </button>
                    </div>
                  )}
                </div>
              </section>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-gray-100 border-dashed">
                <div className="p-4 bg-gray-50 rounded-full mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-gray-400">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Coming Soon</h3>
                <p className="text-gray-500 mt-1">This feature is under development.</p>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Add Lot Modal - Redesigned */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-8 w-full max-w-2xl space-y-6 shadow-2xl my-8 relative">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-gray-900">Add New Parking Spot</h2>
                <p className="text-gray-500">Fill in the details below to list a new parking spot</p>
              </div>

              <form onSubmit={handleAddLot} className="space-y-6">

                {/* Spot Name */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-gray-900">Spot Name *</label>
                  <input
                    type="text"
                    placeholder="e.g., Downtown Spot A1"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    value={newLot.name}
                    onChange={(e) => setNewLot({ ...newLot, name: e.target.value })}
                    required
                  />
                </div>

                {/* Location */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-gray-900">Location *</label>
                  <input
                    type="text"
                    placeholder="e.g., 123 Main Street, Downtown"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    value={newLot.address}
                    onChange={(e) => setNewLot({ ...newLot, address: e.target.value })}
                    required
                  />
                </div>

                {/* Allowed Vehicle Types */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-gray-900">Allowed Vehicle Types *</label>
                  <p className="text-xs text-gray-500 -mt-2 mb-2">Select which types of vehicles can park in this spot</p>
                  <div className="grid md:grid-cols-2 gap-4">
                    {/* Regular Vehicles */}
                    <div className="p-4 rounded-xl border border-gray-200 space-y-3">
                      <h4 className="text-sm font-medium text-gray-700 text-blue-900">Regular Vehicles</h4>
                      <div className="space-y-2">
                        {VEHICLE_TYPES.filter(t => t.group === 'regular').map(type => (
                          <label key={type.id} className="flex items-center gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                              checked={newLot.vehicleTypes[type.id]}
                              onChange={(e) => {
                                const isChecked = e.target.checked;
                                setNewLot(prev => ({
                                  ...prev,
                                  vehicleTypes: { ...prev.vehicleTypes, [type.id]: isChecked },
                                  // Initialize pricing if checked, else keep it (or remove it, but keeping is safer)
                                  pricing: {
                                    ...prev.pricing,
                                    [type.id]: isChecked ? (prev.pricing[type.id] || { hourly: "", daily: "", monthly: "" }) : prev.pricing[type.id]
                                  }
                                }));
                              }}
                            />
                            <span className="text-sm text-gray-700">{type.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* EV Vehicles */}
                    <div className="p-4 rounded-xl border border-green-100 bg-green-50/30 space-y-3">
                      <h4 className="text-sm font-medium text-green-700 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-green-500"></span>
                        Electric Vehicles (EV)
                      </h4>
                      <div className="space-y-2">
                        {VEHICLE_TYPES.filter(t => t.group === 'ev').map(type => (
                          <label key={type.id} className="flex items-center gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              className="w-5 h-5 rounded border-green-300 text-green-600 focus:ring-green-500"
                              checked={newLot.vehicleTypes[type.id]}
                              onChange={(e) => {
                                const isChecked = e.target.checked;
                                setNewLot(prev => ({
                                  ...prev,
                                  vehicleTypes: { ...prev.vehicleTypes, [type.id]: isChecked },
                                  pricing: {
                                    ...prev.pricing,
                                    [type.id]: isChecked ? (prev.pricing[type.id] || { hourly: "", daily: "", monthly: "" }) : prev.pricing[type.id]
                                  }
                                }));
                              }}
                            />
                            <span className="text-sm text-gray-700">{type.label}</span>
                          </label>
                        ))}
                      </div>
                      {/* EV Note */}
                      <div className="mt-2 p-2 bg-yellow-50 border border-yellow-100 rounded-lg flex items-start gap-2">
                        <span className="text-yellow-600 text-xs">💡</span>
                        <p className="text-xs text-yellow-700">
                          Consider enabling "EV Charging" in features below
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pricing for Selected Vehicle Types */}
                <div className="space-y-4">
                  <label className="text-sm font-semibold text-gray-900">Pricing for Selected Vehicle Types *</label>
                  <p className="text-xs text-gray-500 -mt-3">Set pricing for each vehicle type. At least hourly pricing is required.</p>

                  {VEHICLE_TYPES.filter(type => newLot.vehicleTypes[type.id]).length === 0 && (
                    <div className="text-sm text-gray-500 italic p-4 bg-gray-50 rounded-xl border border-dashed border-gray-200 text-center">
                      Select vehicle types above to set pricing
                    </div>
                  )}

                  <div className="space-y-4">
                    {VEHICLE_TYPES.filter(type => newLot.vehicleTypes[type.id]).map(type => (
                      <div key={type.id} className={`p-4 rounded-xl border ${type.group === 'ev' ? 'border-green-100 bg-green-50/10' : 'border-gray-200 bg-white'}`}>
                        <div className="flex items-center gap-2 mb-3">
                          {type.group === 'ev' && <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>}
                          <h4 className={`text-sm font-medium ${type.group === 'ev' ? 'text-green-800' : 'text-gray-900'}`}>{type.label}</h4>
                        </div>

                        <div className="grid grid-cols-4 gap-4">
                          <div className="space-y-1">
                            <label className="text-xs text-gray-500">Capacity *</label>
                            <input
                              type="number"
                              min="1"
                              placeholder="10"
                              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                              value={newLot.capacity[type.id] || ""}
                              onChange={(e) => setNewLot(prev => ({
                                ...prev,
                                capacity: {
                                  ...prev.capacity,
                                  [type.id]: e.target.value
                                }
                              }))}
                              required
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs text-gray-500">Per Hour (₹) *</label>
                            <input
                              type="number"
                              min="0"
                              placeholder="10"
                              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                              value={newLot.pricing[type.id]?.hourly || ""}
                              onChange={(e) => setNewLot(prev => ({
                                ...prev,
                                pricing: {
                                  ...prev.pricing,
                                  [type.id]: { ...prev.pricing[type.id], hourly: e.target.value }
                                }
                              }))}
                              required
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs text-gray-500">Per Day (₹)</label>
                            <input
                              type="number"
                              min="0"
                              placeholder="50"
                              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                              value={newLot.pricing[type.id]?.daily || ""}
                              onChange={(e) => setNewLot(prev => ({
                                ...prev,
                                pricing: {
                                  ...prev.pricing,
                                  [type.id]: { ...prev.pricing[type.id], daily: e.target.value }
                                }
                              }))}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs text-gray-500">Per Month (₹)</label>
                            <input
                              type="number"
                              min="0"
                              placeholder="800"
                              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                              value={newLot.pricing[type.id]?.monthly || ""}
                              onChange={(e) => setNewLot(prev => ({
                                ...prev,
                                pricing: {
                                  ...prev.pricing,
                                  [type.id]: { ...prev.pricing[type.id], monthly: e.target.value }
                                }
                              }))}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Images */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-gray-900">Parking Spot Images</label>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageChange}
                    multiple
                    accept="image/*"
                    className="hidden"
                  />

                  {newLot.images.length > 0 ? (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {newLot.images.map((img, index) => (
                        <div key={index} className="relative aspect-video rounded-xl overflow-hidden group border border-gray-200">
                          <img src={img.preview} alt={`Preview ${index}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                            </svg>
                          </button>
                        </div>
                      ))}
                      <div
                        onClick={() => fileInputRef.current.click()}
                        className="border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center text-center cursor-pointer hover:border-blue-300 hover:bg-blue-50/30 transition-all aspect-video"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-gray-400 mb-2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                        </svg>
                        <span className="text-xs text-gray-500 font-medium">Add More</span>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current.click()}
                      className="border-2 border-dashed border-gray-200 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:border-blue-300 hover:bg-blue-50/30 transition-all"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-gray-400 mb-3">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                      </svg>
                      <p className="text-sm text-gray-600 font-medium">Click to upload images</p>
                      <p className="text-xs text-gray-400 mt-1">PNG, JPG, JPEG up to 10MB each</p>
                    </div>
                  )}
                </div>

                {/* Features & Amenities */}
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-gray-900">Features & Amenities</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">Covered Parking</p>
                        <p className="text-xs text-gray-500">Protected from weather</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          className="sr-only peer"
                          checked={newLot.amenities.covered}
                          onChange={(e) => setNewLot({ ...newLot, amenities: { ...newLot.amenities, covered: e.target.checked } })}
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                      </label>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">EV Charging</p>
                        <p className="text-xs text-gray-500">Electric vehicle charging available</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          className="sr-only peer"
                          checked={newLot.amenities.evCharging}
                          onChange={(e) => setNewLot({ ...newLot, amenities: { ...newLot.amenities, evCharging: e.target.checked } })}
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                      </label>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">Security/CCTV</p>
                        <p className="text-xs text-gray-500">Video surveillance installed</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          className="sr-only peer"
                          checked={newLot.amenities.cctv}
                          onChange={(e) => setNewLot({ ...newLot, amenities: { ...newLot.amenities, cctv: e.target.checked } })}
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                      </label>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">24/7 Access</p>
                        <p className="text-xs text-gray-500">Available anytime</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          className="sr-only peer"
                          checked={newLot.amenities.access247}
                          onChange={(e) => setNewLot({ ...newLot, amenities: { ...newLot.amenities, access247: e.target.checked } })}
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-4 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-6 py-2 rounded-xl text-gray-600 hover:bg-gray-100 font-medium border border-gray-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 rounded-xl bg-[#0F172A] text-white font-bold hover:bg-[#1E293B] shadow-lg flex items-center gap-2"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    Add Parking Spot
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      {/* View Lot Details Modal */}
      {selectedLot && (
        <AdminLotDetailsModal
          lot={selectedLot}
          onClose={() => setSelectedLot(null)}
        />
      )}
    </>
  );
}
