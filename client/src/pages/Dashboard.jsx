import { useMemo } from 'react'
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend
} from 'recharts'
import { useApi } from '../hooks/useApi'
import {
  getDashboardSummary, getBatches, getExpiryTimeline, getTherapyRisk
} from '../api/index'
import KpiCard from '../components/common/KpiCard'
import RiskBadge from '../components/common/RiskBadge'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ErrorBanner from '../components/common/ErrorBanner'
import ExpiryTimelineChart from '../components/charts/ExpiryTimelineChart'

const PIE_COLORS = ['#007A8A','#C0392B','#E67E22','#27AE60','#004D99','#8b5cf6']

function formatRupees(value) {
  if (!value) return '₹0'
  if (value < 100000)   return `₹${(value / 1000).toFixed(1)}K`
  if (value < 10000000) return `₹${(value / 100000).toFixed(2)}L`
  return `₹${(value / 10000000).toFixed(2)}Cr`
}

export default function Dashboard() {
  const { data: summary, loading: sl, error: se } = useApi(getDashboardSummary, [])
  const { data: batches, loading: bl, error: be } = useApi(getBatches, [])
  const { data: timeline, loading: tl }           = useApi(getExpiryTimeline, [])
  const { data: therapyRisk }                     = useApi(getTherapyRisk, [])

  const top8 = useMemo(() =>
    batches ? [...batches].sort((a, b) => a.days_to_expiry - b.days_to_expiry).slice(0, 8) : []
  , [batches])

  if (sl || bl) return <LoadingSpinner message="Loading dashboard…" />
  if (se) return <ErrorBanner message={se} />

  const pieData = therapyRisk?.map(d => ({ name: d.therapy_area, value: Math.round(d.risk_value) })) || []

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Row */}
      <div className="grid grid-cols-5 gap-4">
        <KpiCard label="Critical Batches"   value={summary.criticalBatches}            critical sub="≤30 days to expiry" />
        <KpiCard label="Warning Batches"    value={summary.warningBatches}             warning  sub="≤60 days to expiry" />
        <KpiCard label="Total Risk Value"   value={formatRupees(summary.totalRiskValue)}        sub="Incl. warning & watch" accentTop="#E67E22" />
        <KpiCard label="Cold Chain at Risk" value={summary.coldChainAtRisk}                     sub="❄ Temp-sensitive batches" accentTop="#004D99" />
        <KpiCard label="High Risk Stockists" value={summary.highRiskStockists}                  sub="Risk score >65" />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-card shadow-card p-5">
          <div className="text-sm font-semibold text-text-1 mb-3">Inventory expiring by week</div>
          {!tl && timeline && <ExpiryTimelineChart data={timeline} />}
          {tl  && <LoadingSpinner message="Loading chart…" />}
        </div>
        <div className="bg-white rounded-card shadow-card p-5">
          <div className="text-sm font-semibold text-text-1 mb-3">Risk value by therapy area</div>
          {pieData.length > 0 && (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%"
                  innerRadius={55} outerRadius={85} paddingAngle={2}>
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ background: '#1A2B3C', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 12, color: '#fff' }}
                  formatter={(v, name) => [formatRupees(v), name]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Batches Table */}
      <div className="bg-white rounded-card shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <span className="text-sm font-semibold text-text-1">Highest priority batches</span>
          <span className="text-xs text-text-3">{top8.length} shown</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-page">
              <tr>
                {['Tier','Product','Batch No.','Days Left','Qty at Risk','Risk Value','Stockists'].map(h => (
                  <th key={h} className="text-left text-xs text-text-2 uppercase tracking-wider px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {top8.map(b => (
                <tr key={b.id} className="hover:bg-page transition-colors">
                  <td className="px-4 py-3"><RiskBadge tier={b.tier} /></td>
                  <td className="px-4 py-3 font-medium text-text-1">
                    {b.product_name}{b.cold_chain ? ' ❄' : ''}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-text-3">{b.batch_number}</td>
                  <td className="px-4 py-3">
                    <span className={`font-semibold text-xs ${
                      b.days_to_expiry <= 30 ? 'text-critical' :
                      b.days_to_expiry <= 60 ? 'text-warning'  :
                      b.days_to_expiry <= 90 ? 'text-watch'    : 'text-safe'
                    }`}>{b.days_to_expiry}d</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-text-1">{b.total_quantity_at_risk?.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 font-semibold text-primary">{formatRupees(b.risk_value)}</td>
                  <td className="px-4 py-3 text-text-3">{b.stockist_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
