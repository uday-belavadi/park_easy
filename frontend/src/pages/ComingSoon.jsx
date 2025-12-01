// src/pages/ComingSoon.jsx
import { Link } from "react-router-dom";
import NavBar from "../components/NavBar";

export default function ComingSoon() {
    return (
        <>
            <NavBar />
            <main className="min-h-screen bg-[#0F172A] flex flex-col items-center justify-center text-center px-6">
                <h1 className="text-5xl md:text-7xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-200 to-indigo-200 mb-6">
                    Coming Soon
                </h1>
                <p className="text-xl text-blue-200/80 max-w-2xl mb-12">
                    We are expanding rapidly! ParkEasy will be available in your city very soon.
                </p>
                <Link
                    to="/"
                    className="px-8 py-3 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-500 transition-colors shadow-lg shadow-blue-500/30"
                >
                    Go Back Home
                </Link>
            </main>
        </>
    );
}
