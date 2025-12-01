// src/components/FilterPanel.jsx
const vehicleTypes = [
  { id: "bike", label: "Bike" },
  { id: "car", label: "Car" },
  { id: "ev-bike", label: "EV Bike" },
  { id: "ev-car", label: "EV Car" },
  { id: "mini-bus", label: "Mini Bus" },
];

const durations = ["Hourly", "Daily", "Monthly"];

export default function FilterPanel({ filters, onChange }) {
  const setFilter = (key, value) => onChange({ ...filters, [key]: value });

  return (
    <aside className="rounded-3xl bg-gradient-to-b from-brandIndigo/90 to-brandNight/90 text-white p-6 shadow-glow border border-white/10 space-y-6 h-fit sticky top-24">
      <div className="bg-white/10 rounded-2xl p-4">
        <h4 className="text-xs tracking-[0.2em] uppercase text-brandSky/90">
          Vehicle Type
        </h4>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {vehicleTypes.map((v) => (
            <button
              key={v.id}
              onClick={() => setFilter("vehicle", v.id)}
              className={`rounded-xl py-2 text-sm font-semibold transition-all ${filters.vehicle === v.id
                  ? "bg-brandSky text-brandNight"
                  : "bg-white/5 text-white/70 hover:bg-white/15"
                }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white/10 rounded-2xl p-4">
        <h4 className="text-xs tracking-[0.2em] uppercase text-brandSky/90">
          Duration
        </h4>
        <div className="mt-4 flex gap-2">
          {durations.map((d) => (
            <button
              key={d}
              onClick={() => setFilter("duration", d)}
              className={`px-4 py-2 rounded-full text-sm font-semibold ${filters.duration === d
                  ? "bg-brandIris text-white shadow-lg shadow-brandIris/40"
                  : "bg-white/5 text-white/70 hover:bg-white/15"
                }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-3 text-sm font-medium text-white/80 bg-white/5 rounded-2xl px-4 py-3">
        <input
          type="checkbox"
          checked={filters.evOnly}
          onChange={(e) => setFilter("evOnly", e.target.checked)}
          className="h-4 w-4 rounded border-white/30 text-brandSky focus:ring-brandSky"
        />
        Show EV charging spots only
      </label>
    </aside>
  );
}
