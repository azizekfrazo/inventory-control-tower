import { useState, useMemo } from 'react'
import { useApi } from '../hooks/useApi'
import { getStockists } from '../api/index'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ErrorBanner from '../components/common/ErrorBanner'

function formatRupees(value) {
  if (!value) return '₹0'
  if (value < 100000)   return `₹${(value / 1000).toFixed(1)}K`
  if (value < 10000000) return `₹${(value / 100000).toFixed(2)}L`
  return `₹${(value / 10000000).toFixed(2)}Cr`
}

const TYPE_LABELS = {
  super_stockist: 'SUPER STOCKIST',
  stockist:       'STOCKIST',
  sub_stockist:   'SUB-STOCKIST',
}

const SORT_OPTIONS = [
  { value: 'risk_score',    label: 'Risk Score' },
  { value: 'risk_value',    label: 'Risk Value' },
  { value: 'batches_at_risk', label: 'Batches at Risk' },
  { value: 'return_rate',   label: 'Return Rate' },
]

function StockistCard({ s }) {
  const riskColor   = s.risk_score >= 70 ? '#C0392B' : s.risk_score >= 50 ? '#E67E22' : '#27AE60'
  const riskBg      = s.risk_score >= 70 ? '#FDEDEC' : s.risk_score >= 50 ? '#FEF9E7' : '#EAFAF1'
  const barColor    = riskColor

  return (
    <div className="bg-white rounded-card shadow-card p-5">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="font-semibold text-text-1">{s.name}</div>
          <div className="text-xs text-text-3 mt-0.5">{s.city}, {s.state} · {s.region}</div>
        </div>
        <span className="text-[10px] font-semibold text-text-2 bg-page border border-border rounded px-2 py-0.5">
          {TYPE_LABELS[s.type] || s.type}
        </span>
      </div>

      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-text-3">Risk Score</span>
        <span
          className="text-sm font-bold px-2 py-0.5 rounded"
          style={{ color: riskColor, background: riskBg }}
        >{s.risk_score}</span>
      </div>
      <div className="h-1.5 bg-border rounded-full overflow-hidden mb-4">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${s.risk_score}%`, background: barColor }}
        />
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-xs text-text-3">Return Rate</div>
          <div className="font-semibold text-sm text-text-1">{(s.return_rate || 0).toFixed(1)}%</div>
        </div>
        <div>
          <div className="text-xs text-text-3">Batches at Risk</div>
          <div className="font-semibold text-sm text-text-1">{s.batches_at_risk}</div>
        </div>
        <div>
          <div className="text-xs text-text-3">Exposure</div>
          <div className="font-semibold text-sm text-primary">{formatRupees(s.risk_value)}</div>
        </div>
      </div>

      {s.has_cold_chain_risk === 1 && (
        <div className="mt-3 text-xs text-watch font-medium">❄ Cold chain risk</div>
      )}
    </div>
  )
}

export default function StockistRiskProfiler() {
  const { data: stockists, loading, error } = useApi(getStockists, [])
  const [sortBy, setSortBy] = useState('risk_score')

  const sorted = useMemo(() =>
    stockists ? [...stockists].sort((a, b) => (b[sortBy] || 0) - (a[sortBy] || 0)) : []
  , [stockists, sortBy])

  if (loading) return <LoadingSpinner message="Loading stockists…" />
  if (error)   return <ErrorBanner message={error} />

  const highRisk      = stockists.filter(s => s.risk_score >= 70).length
  const totalExposure = stockists.reduce((acc, s) => acc + (s.risk_value || 0), 0)

  return (
    <div className="flex flex-col gap-4">
      {/* Summary + Sort bar */}
      <div className="bg-white rounded-card shadow-card p-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-6 text-sm">
          <span><strong className="text-primary">{stockists.length}</strong> <span className="text-text-3">stockists</span></span>
          <span><strong className="text-critical">{highRisk}</strong> <span className="text-text-3">high risk</span></span>
          <span><strong className="text-primary">{formatRupees(totalExposure)}</strong> <span className="text-text-3">total exposure</span></span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-text-3">Sort by</span>
          {SORT_OPTIONS.map(o => (
            <button
              key={o.value}
              onClick={() => setSortBy(o.value)}
              className={`px-3 py-1 text-xs rounded-md border transition-colors ${
                sortBy === o.value
                  ? 'bg-accent text-white border-accent'
                  : 'border-border text-text-2 hover:border-accent hover:text-accent'
              }`}
            >{o.label}</button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-3 gap-4">
        {sorted.map(s => <StockistCard key={s.id} s={s} />)}
      </div>
    </div>
  )
}
