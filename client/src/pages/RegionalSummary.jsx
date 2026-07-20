import { useApi } from '../hooks/useApi'
import { getRegionsSummary, getRegionHeatmap } from '../api/index'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ErrorBanner from '../components/common/ErrorBanner'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend
} from 'recharts'

function formatRupees(value) {
  if (!value) return '₹0'
  if (value < 100000)   return `₹${(value / 1000).toFixed(1)}K`
  if (value < 10000000) return `₹${(value / 100000).toFixed(2)}L`
  return `₹${(value / 10000000).toFixed(2)}Cr`
}

function getRiskClass(criticalBatches) {
  if (criticalBatches >= 5) return { bg: 'bg-critical-bg', text: 'text-critical', badge: 'Critical' }
  if (criticalBatches >= 2) return { bg: 'bg-warning-bg',  text: 'text-warning',  badge: 'Warning'  }
  return                           { bg: 'bg-safe-bg',     text: 'text-safe',     badge: 'Healthy'  }
}

export default function RegionalSummary() {
  const { data: regions, loading, error }   = useApi(getRegionsSummary, [])
  const { data: heatmap, loading: hl }      = useApi(getRegionHeatmap, [])

  if (loading) return <LoadingSpinner message="Loading regional data…" />
  if (error)   return <ErrorBanner message={error} />

  // Build heatmap chart data: group by region with critical/warning/watch counts
  const heatmapChartData = (() => {
    if (!heatmap) return []
    const byRegion = {}
    for (const row of heatmap) {
      if (!byRegion[row.region]) byRegion[row.region] = { region: row.region, Critical: 0, Warning: 0, Watch: 0, Healthy: 0 }
      const key = row.tier.charAt(0).toUpperCase() + row.tier.slice(1)
      byRegion[row.region][key] = row.batch_count
    }
    return Object.values(byRegion)
  })()

  const totalCritical = regions.reduce((s, r) => s + r.critical_batches, 0)
  const totalWarning  = regions.reduce((s, r) => s + r.warning_batches, 0)
  const totalExposure = regions.reduce((s, r) => s + r.risk_value, 0)

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Row */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-card shadow-card p-5 border-t-[3px] border-accent">
          <div className="text-2xl font-semibold text-primary">{regions.length}</div>
          <div className="text-xs text-text-2 uppercase tracking-wider mt-1">Regions</div>
        </div>
        <div className="bg-white rounded-card shadow-card p-5 border-t-[3px] border-critical">
          <div className="text-2xl font-semibold text-critical">{totalCritical}</div>
          <div className="text-xs text-text-2 uppercase tracking-wider mt-1">Critical Batches</div>
        </div>
        <div className="bg-white rounded-card shadow-card p-5 border-t-[3px] border-warning">
          <div className="text-2xl font-semibold text-warning">{totalWarning}</div>
          <div className="text-xs text-text-2 uppercase tracking-wider mt-1">Warning Batches</div>
        </div>
        <div className="bg-white rounded-card shadow-card p-5 border-t-[3px] border-accent">
          <div className="text-2xl font-semibold text-primary">{formatRupees(totalExposure)}</div>
          <div className="text-xs text-text-2 uppercase tracking-wider mt-1">Total Risk Exposure</div>
        </div>
      </div>

      {/* Heatmap chart */}
      {!hl && heatmapChartData.length > 0 && (
        <div className="bg-white rounded-card shadow-card p-5">
          <div className="text-sm font-semibold text-text-1 mb-3">Batch risk by region</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={heatmapChartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="region" tick={{ fontSize: 11, fill: '#718096' }} />
              <YAxis tick={{ fontSize: 11, fill: '#718096' }} />
              <Tooltip
                contentStyle={{ background: '#1A2B3C', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 12, color: '#fff' }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Critical" stackId="a" fill="rgba(192,57,43,0.85)"  />
              <Bar dataKey="Warning"  stackId="a" fill="rgba(230,126,34,0.85)" />
              <Bar dataKey="Watch"    stackId="a" fill="rgba(0,77,153,0.8)"    />
              <Bar dataKey="Healthy"  stackId="a" fill="rgba(39,174,96,0.7)"   />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Region Table */}
      <div className="bg-white rounded-card shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <span className="text-sm font-semibold text-text-1">All India — Regional Overview</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-page">
              <tr>
                {['Region','Status','Critical Batches','Warning Batches','Qty at Risk','Risk Exposure'].map(h => (
                  <th key={h} className="text-left text-xs text-text-2 uppercase tracking-wider px-5 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {regions.map(r => {
                const { bg, text, badge } = getRiskClass(r.critical_batches)
                return (
                  <tr key={r.region} className="hover:bg-page transition-colors">
                    <td className="px-5 py-4 font-semibold text-text-1">{r.region}</td>
                    <td className="px-5 py-4">
                      <span className={`px-2.5 py-0.5 rounded-badge text-xs font-medium ${bg} ${text}`}>
                        {badge}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={r.critical_batches > 0 ? 'font-bold text-critical' : 'text-text-3'}>
                        {r.critical_batches}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={r.warning_batches > 0 ? 'font-semibold text-warning' : 'text-text-3'}>
                        {r.warning_batches}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-text-1">{r.total_qty_at_risk?.toLocaleString('en-IN')}</td>
                    <td className="px-5 py-4 font-semibold text-primary">{formatRupees(r.risk_value)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
