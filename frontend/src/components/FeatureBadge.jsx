// src/components/FeatureBadge.jsx
export default function FeatureBadge({ label }) {
  return (
    <span className="text-xs font-semibold text-brandNight bg-brandSky/30 border border-brandSky/40 px-3 py-1 rounded-full tracking-wide">
      {label}
    </span>
  );
}
