export default function KpiCard({ label, value, sub, critical = false, warning = false, accentTop = '#007A8A' }) {
  const valueColor = critical ? 'text-critical' : warning ? 'text-warning' : 'text-primary'
  return (
    <div
      className="bg-white rounded-card shadow-card p-5 border-t-[3px]"
      style={{ borderTopColor: accentTop }}
    >
      <div className={`text-3xl font-semibold ${valueColor}`}>{value}</div>
      <div className="text-xs text-text-2 uppercase tracking-wider mt-1">{label}</div>
      {sub && <div className="text-xs text-text-3 mt-0.5">{sub}</div>}
    </div>
  )
}
