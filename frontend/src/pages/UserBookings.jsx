import { useState, useEffect } from "react";
import UserHeader from "../components/UserHeader";
import api from "../services/api";

export default function UserBookings() {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState("Active");

    useEffect(() => {
        fetchBookings();
    }, []);

    const fetchBookings = async () => {
        try {
            const response = await api.get("/user/bookings");
            setBookings(response.bookings);
        } catch (error) {
            console.error("Failed to fetch bookings", error);
        } finally {
            setLoading(false);
        }
    };

    const filteredBookings = bookings.filter((booking) => {
        const now = new Date();
        const start = new Date(booking.start_time);
        const end = new Date(booking.end_time);

        if (activeTab === "Active") {
            return start <= now && end >= now;
        } else if (activeTab === "Upcoming") {
            return start > now;
        } else {
            return end < now;
        }
    });

    const getCounts = () => {
        const now = new Date();
        let active = 0, upcoming = 0, past = 0;

        bookings.forEach((booking) => {
            const start = new Date(booking.start_time);
            const end = new Date(booking.end_time);
            if (start <= now && end >= now) active++;
            else if (start > now) upcoming++;
            else if (end < now) past++;
        });

        return { active, upcoming, past };
    };

    const counts = getCounts();

    if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center">Loading...</div>;

    return (
        <>
            <UserHeader />
            <main className="min-h-screen bg-gray-50 pt-20 pb-12 px-6">
                <div className="max-w-4xl mx-auto space-y-8">

                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">My Bookings</h1>
                        <p className="text-gray-500">Manage your parking reservations</p>
                    </div>

                    {/* Tabs */}
                    <div className="bg-gray-100 p-1 rounded-xl inline-flex">
                        {["Active", "Upcoming", "Past"].map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab
                                    ? "bg-white text-gray-900 shadow-sm"
                                    : "text-gray-500 hover:text-gray-700"
                                    }`}
                            >
                                {tab} ({tab === "Active" ? counts.active : tab === "Upcoming" ? counts.upcoming : counts.past})
                            </button>
                        ))}
                    </div>

                    {/* Bookings List */}
                    <div className="space-y-4">
                        {filteredBookings.length > 0 ? (
                            filteredBookings.map((booking) => (
                                <div key={booking.id} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col md:flex-row gap-6">
                                    <div className="flex-grow space-y-4">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <h3 className="text-lg font-semibold text-gray-900">{booking.lot_name}</h3>
                                                <p className="text-gray-500">{booking.address}</p>
                                            </div>
                                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${activeTab === "Active" ? "bg-green-100 text-green-700" :
                                                activeTab === "Upcoming" ? "bg-blue-100 text-blue-700" :
                                                    "bg-gray-100 text-gray-700"
                                                }`}>
                                                {activeTab}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                            <div>
                                                <p className="text-gray-500 mb-1">Start Time</p>
                                                <p className="font-medium text-gray-900">
                                                    {new Date(booking.start_time).toLocaleString()}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-gray-500 mb-1">End Time</p>
                                                <p className="font-medium text-gray-900">
                                                    {new Date(booking.end_time).toLocaleString()}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-gray-500 mb-1">Vehicle</p>
                                                <p className="font-medium text-gray-900 capitalize">{booking.vehicle_type}</p>
                                            </div>
                                            <div>
                                                <p className="text-gray-500 mb-1">Amount Paid</p>
                                                <p className="font-medium text-gray-900">${booking.amount_paid}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* QR Code Placeholder or Actions */}
                                    <div className="flex flex-col justify-center items-center gap-2 min-w-[120px] border-l border-gray-100 pl-6">
                                        <div className="w-24 h-24 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 text-xs text-center p-2">
                                            QR Code
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-20">
                                <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-gray-400">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                                    </svg>
                                </div>
                                <h3 className="text-lg font-medium text-gray-900">No {activeTab.toLowerCase()} bookings</h3>
                                <p className="text-gray-500 mt-1">You don't have any {activeTab.toLowerCase()} bookings at the moment.</p>
                            </div>
                        )}
                    </div>

                </div>
            </main>
        </>
    );
}
