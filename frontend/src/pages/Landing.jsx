// src/pages/Landing.jsx
import { Link, useNavigate } from "react-router-dom";
import NavBar from "../components/NavBar";
import { useState } from "react";

const CITIES = [
  "Select City",
  "Hubli",
  "Dharwad",
  "Bangalore",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Kolkata",
  "Pune",
  "Ahmedabad",
  "Jaipur",
  "Surat"
];

export default function Landing() {
  const [location, setLocation] = useState("");
  const [city, setCity] = useState("");
  const [showRoleModal, setShowRoleModal] = useState(false);
  const navigate = useNavigate();

  const handleSearch = () => {
    if (!city || city === "Select City") {
      alert("Please select a city");
      return;
    }

    const supportedCities = ["Hubli", "Dharwad"];
    if (supportedCities.includes(city)) {
      localStorage.setItem('pe_city', city);
      setShowRoleModal(true);
    } else {
      navigate("/coming-soon");
    }
  };

  const handleRoleSelect = (role) => {
    navigate(`/auth?role=${role}&city=${city}&location=${location}`);
  };

  return (
    <>
      <NavBar />
      <main className="relative min-h-screen bg-[#0F172A] text-white font-sans overflow-hidden">
        {/* Background Elements */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-32 right-0 w-[500px] h-[500px] bg-blue-500/20 blur-[160px]" />
          <div className="absolute top-1/3 -left-32 w-[420px] h-[420px] bg-indigo-500/20 blur-[200px]" />
        </div>

        {/* Hero Section */}
        <section className="relative pt-32 pb-20 px-6 flex flex-col items-center text-center space-y-8 z-10">
          <h1 className="text-5xl md:text-7xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-200 to-indigo-200 leading-tight">
            Find nearby spots,
            <br />
            Compare rates.
          </h1>
          <p className="text-lg text-blue-200/80 max-w-xl">
            Seamless parking experience. Book spots, manage earnings, and navigate with ease.
          </p>

          {/* Search Bar */}
          <div className="w-full max-w-2xl bg-[#1E293B]/80 backdrop-blur-md border border-white/10 rounded-2xl shadow-2xl p-2 flex flex-col md:flex-row gap-2">
            <div className="flex-1 relative">
              <select
                className="w-full h-14 pl-4 pr-12 bg-transparent rounded-xl focus:outline-none text-white placeholder-blue-300/50 appearance-none [&>option]:bg-[#1E293B]"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-400 pointer-events-none">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-6 h-6"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m19.5 8.25-7.5 7.5-7.5-7.5"
                  />
                </svg>
              </span>
            </div>
            <button
              onClick={handleSearch}
              className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-semibold transition-colors shadow-lg shadow-blue-500/30"
            >
              Search
            </button>
          </div>
        </section>

        {/* Role Selection Modal */}
        {showRoleModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-[#1E293B] border border-white/10 rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6 text-center">
              <h2 className="text-2xl font-bold text-white">Continue as</h2>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => handleRoleSelect('user')}
                  className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl bg-white/5 hover:bg-blue-600/20 border border-white/10 hover:border-blue-500/50 transition-all group"
                >
                  <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 group-hover:bg-blue-500 group-hover:text-white transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                    </svg>
                  </div>
                  <span className="font-semibold text-white">User</span>
                </button>
                <button
                  onClick={() => handleRoleSelect('admin')}
                  className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl bg-white/5 hover:bg-indigo-600/20 border border-white/10 hover:border-indigo-500/50 transition-all group"
                >
                  <div className="w-12 h-12 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5V6.75a4.5 4.5 0 1 1 9 0v3.75M3.75 21.75h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H3.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                    </svg>
                  </div>
                  <span className="font-semibold text-white">Admin</span>
                </button>
              </div>
              <button
                onClick={() => setShowRoleModal(false)}
                className="text-sm text-white/50 hover:text-white transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

