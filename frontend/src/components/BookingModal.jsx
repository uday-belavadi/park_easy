import { useState, useEffect, useMemo } from 'react';
import api from '../services/api';

export default function BookingModal({ slot, vehicleType, onClose, onSuccess }) {
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [startTime, setStartTime] = useState('09:00');
    const [endTime, setEndTime] = useState('17:00');
    const [vehicleNumber, setVehicleNumber] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Calculate duration and total price
    const { duration, total } = useMemo(() => {
        const start = new Date(`${date}T${startTime}`);
        const end = new Date(`${date}T${endTime}`);
        const diffMs = end - start;
        const diffHrs = Math.max(0, diffMs / (1000 * 60 * 60));

        // Simple hourly calculation for now
        const hourlyRate = slot.pricing?.hourly || 0;
        const totalCost = diffHrs * hourlyRate;

        return {
            duration: diffHrs.toFixed(1),
            total: totalCost.toFixed(2)
        };
    }, [date, startTime, endTime, slot.pricing]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const start = new Date(`${date}T${startTime}`);
            const end = new Date(`${date}T${endTime}`);

            if (start >= end) {
                setError("End time must be after start time");
                setLoading(false);
                return;
            }

            await api.post('/user/bookings', {
                lotId: slot.id,
                vehicleType: vehicleType,
                startTime: start.toISOString(),
                endTime: end.toISOString(),
                amount: Number(total)
            });

            onSuccess();
            onClose();
        } catch (err) {
            console.error(err);
            setError(err.response?.data?.message || 'Failed to create booking');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl relative">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>

                <div className="p-6 space-y-6">
                    <h2 className="text-xl font-bold text-gray-900">Complete Your Booking</h2>

                    {/* Slot Info */}
                    <div className="flex gap-4 bg-gray-50 p-3 rounded-2xl">
                        <div className="w-16 h-16 bg-gray-200 rounded-xl flex-shrink-0 overflow-hidden">
                            {/* Placeholder for image if available, or a generic icon */}
                            <div className="w-full h-full bg-brandSky/20 flex items-center justify-center text-brandSky">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8">
                                    <path d="M11.47 3.84a.75.75 0 011.06 0l8.69 8.69a.75.75 0 101.06-1.06l-8.689-8.69a2.25 2.25 0 00-3.182 0l-8.69 8.69a.75.75 0 001.061 1.06l8.69-8.69z" />
                                    <path d="M12 5.432l8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 01-.75-.75v-4.5a.75.75 0 00-.75-.75h-3a.75.75 0 00-.75.75V21a.75.75 0 01-.75.75H5.625a1.875 1.875 0 01-1.875-1.875v-6.198a2.29 2.29 0 00.091-.086L12 5.43z" />
                                </svg>
                            </div>
                        </div>
                        <div>
                            <h3 className="font-semibold text-gray-900">{slot.name}</h3>
                            <p className="text-sm text-gray-500">{slot.address}</p>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Date & Time */}
                        <div className="space-y-3">
                            <h4 className="text-sm font-medium text-gray-900">Select Date & Time</h4>
                            <div className="grid grid-cols-1 gap-3">
                                <div className="relative">
                                    <input
                                        type="date"
                                        value={date}
                                        onChange={(e) => setDate(e.target.value)}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 focus:ring-2 focus:ring-brandSky focus:outline-none"
                                        required
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <input
                                        type="time"
                                        value={startTime}
                                        onChange={(e) => setStartTime(e.target.value)}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 focus:ring-2 focus:ring-brandSky focus:outline-none"
                                        required
                                    />
                                    <input
                                        type="time"
                                        value={endTime}
                                        onChange={(e) => setEndTime(e.target.value)}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 focus:ring-2 focus:ring-brandSky focus:outline-none"
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Vehicle Info */}
                        <div className="space-y-3">
                            <h4 className="text-sm font-medium text-gray-900">Vehicle Information</h4>
                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">License Plate Number</label>
                                <input
                                    type="text"
                                    placeholder="ABC-1234"
                                    value={vehicleNumber}
                                    onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 focus:ring-2 focus:ring-brandSky focus:outline-none"
                                    required
                                />
                            </div>
                        </div>

                        {/* Price Summary */}
                        <div className="space-y-3 pt-4 border-t border-gray-100">
                            <h4 className="text-sm font-medium text-gray-900">Price Summary</h4>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">Duration</span>
                                <span className="text-gray-900">{duration} hours</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">Rate</span>
                                <span className="text-gray-900">₹{slot.pricing?.hourly || 0}/hour</span>
                            </div>
                            <div className="flex justify-between text-lg font-bold pt-2">
                                <span className="text-gray-900">Total</span>
                                <span className="text-brandIris">₹{total}</span>
                            </div>
                        </div>

                        {/* Payment Method (Mock) */}
                        <div className="space-y-3 pt-4 border-t border-gray-100">
                            <h4 className="text-sm font-medium text-gray-900">Payment Method</h4>
                            <div className="flex items-center justify-between bg-white border border-gray-200 rounded-xl p-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-5 bg-gray-200 rounded flex items-center justify-center text-[10px] text-gray-500">CARD</div>
                                    <div className="text-sm text-gray-900">
                                        Credit Card ending in 4242
                                        <div className="text-xs text-gray-400">Expires 12/25</div>
                                    </div>
                                </div>
                                <button type="button" className="text-sm font-medium text-gray-900 hover:text-brandSky">Change</button>
                            </div>
                        </div>

                        {error && (
                            <p className="text-sm text-rose-500 font-medium bg-rose-50 p-3 rounded-xl">{error}</p>
                        )}

                        <div className="grid grid-cols-2 gap-3 pt-2">
                            <button
                                type="button"
                                onClick={onClose}
                                className="w-full bg-white border border-gray-200 text-gray-700 font-semibold py-3 rounded-xl hover:bg-gray-50 transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-brandSky text-brandNight font-semibold py-3 rounded-xl hover:bg-brandSky/90 transition-all disabled:opacity-60"
                            >
                                {loading ? 'Processing...' : `Confirm Booking - ₹${total}`}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
