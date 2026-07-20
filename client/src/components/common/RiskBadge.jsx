const config = {
  critical: 'bg-critical-bg text-critical border border-[#F1948A]',
  warning:  'bg-warning-bg  text-warning  border border-[#F0A500]',
  watch:    'bg-watch-bg    text-watch    border border-[#85C1E9]',
  safe:     'bg-safe-bg     text-safe     border border-[#82E0AA]',
  healthy:  'bg-safe-bg     text-safe     border border-[#82E0AA]',
}

export default function RiskBadge({ tier }) {
  const cls = config[tier] || config.safe
  const label = tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : 'Safe'
  return (
    <span className={`inline-block px-2.5 py-0.5 rounded-badge text-xs font-medium ${cls}`}>
      {label}
    </span>
  )
}
