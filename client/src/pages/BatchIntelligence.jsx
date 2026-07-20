import { useState, useMemo, useEffect } from 'react'
import { useApi } from '../hooks/useApi'
import { getBatches, getBatchDetail, getTherapyAreas } from '../api/index'
import RiskBadge from '../components/common/RiskBadge'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ErrorBanner from '../components/common/ErrorBanner'

function formatRupees(value) {
  if (!value) return '₹0'
  if (value < 100000)   return `₹${(value / 1000).toFixed(1)}K`
  if (value < 10000000) return `₹${(value / 100000).toFixed(2)}L`
  return `₹${(value / 10000000).toFixed(2)}Cr`
}

const REGIONS = ['North', 'South', 'East', 'West', 'Central', 'Northeast']

function BatchDetailPanel({ batchId, onClose }) {
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!batchId) return
    setLoading(true)
    getBatchDetail(batchId)
      .then(d => { setDetail(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [batchId])

  return (
    <div className="border-t border-border bg-page px-5 py-4">
      {loading && <LoadingSpinner message="Loading batch detail…" />}
      {detail && !loading && (
        <div className="grid grid-cols-2 gap-6">
          <div>
            <h4 className="font-semibold text-sm text-primary mb-3">Batch Info</h4>
            <dl className="space-y-1.5 text-sm">
              {[
                ['Batch No.',     detail.batch.batch_number],
                ['Product',       detail.batch.product_name],
                ['Therapy Area',  detail.batch.therapy_area],
                ['Category',      detail.batch.category],
                ['Expiry Date',   detail.batch.expiry_date],
                ['Days Remaining',`${detail.batch.days_to_expiry}d`],
                ['Total Qty',     detail.batch.total_quantity_at_risk?.toLocaleString('en-IN')],
                ['Risk Value',    formatRupees(detail.batch.risk_value)],
              ].map(([label, val]) => (
                <div key={label} className="flex gap-2">
                  <dt className="w-32 shrink-0 text-text-3">{label}</dt>
                  <dd className="font-medium text-text-1">{val}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h4 className="font-semibold text-sm text-primary mb-3">Stockist Breakdown ({detail.stockists.length})</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-white">
                  <tr>
                    {['Stockist','Qty','Daily Sales','Days-on-Hand','Will Sell?','Proj. Unsold'].map(h => (
                      <th key={h} className="text-left text-text-2 px-2 py-1.5 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {detail.stockists.map(s => (
                    <tr key={s.stockist_id}>
                      <td className="px-2 py-2 font-medium text-text-1">{s.stockist_name}</td>
                      <td className="px-2 py-2 font-mono">{s.quantity}</td>
                      <td className="px-2 py-2 text-text-3">{s.avg_daily_sales.toFixed(1)}/d</td>
                      <td className="px-2 py-2 font-mono">{s.days_on_hand === Infinity ? '∞' : `${s.days_on_hand}d`}</td>
                      <td className="px-2 py-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          s.can_sell_before_expiry ? 'bg-safe-bg text-safe' : 'bg-critical-bg text-critical'
                        }`}>{s.can_sell_before_expiry ? 'YES' : 'NO'}</span>
                      </td>
                      <td className={`px-2 py-2 font-mono ${s.projected_unsold > 0 ? 'text-critical' : 'text-safe'}`}>
                        {s.projected_unsold}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function BatchIntelligence() {
  const { data: batches, loading, error } = useApi(getBatches, [])
  const { data: therapyAreas }            = useApi(getTherapyAreas, [])

  const [filterTier,    setFilterTier]    = useState('')
  const [filterRegion,  setFilterRegion]  = useState('')
  const [filterTherapy, setFilterTherapy] = useState('')
  const [filterCold,    setFilterCold]    = useState(false)
  const [search,        setSearch]        = useState('')
  const [expandedId,    setExpandedId]    = useState(null)
  const [regionBatches, setRegionBatches] = useState(null)

  useEffect(() => {
    if (!filterRegion) { setRegionBatches(null); return }
    getBatches({ region: filterRegion }).then(d => setRegionBatches(d))
  }, [filterRegion])

  const filtered = useMemo(() => {
    let data = regionBatches || batches || []
    if (filterTier)    data = data.filter(b => b.tier === filterTier)
    if (filterTherapy) data = data.filter(b => b.therapy_area === filterTherapy)
    if (filterCold)    data = data.filter(b => b.cold_chain)
    if (search)        data = data.filter(b =>
      b.product_name.toLowerCase().includes(search.toLowerCase()) ||
      b.batch_number.toLowerCase().includes(search.toLowerCase())
    )
    return data
  }, [batches, regionBatches, filterTier, filterTherapy, filterCold, search])

  if (loading) return <LoadingSpinner message="Loading batches…" />
  if (error)   return <ErrorBanner message={error} />

  const toggleExpand = (id) => setExpandedId(prev => prev === id ? null : id)

  return (
    <div className="flex flex-col gap-4">
      {/* Filters */}
      <div className="bg-white rounded-card shadow-card p-4 flex flex-wrap items-center gap-3">
        {[
          { label: 'Tier', value: filterTier, onChange: setFilterTier,
            options: [['','All Tiers'],['critical','Critical'],['warning','Warning'],['watch','Watch'],['healthy','Healthy']] },
          { label: 'Region', value: filterRegion, onChange: setFilterRegion,
            options: [['','All Regions'], ...REGIONS.map(r => [r,r])] },
          { label: 'Therapy', value: filterTherapy, onChange: setFilterTherapy,
            options: [['','All Therapy'], ...(therapyAreas||[]).map(a => [a,a])] },
        ].map(f => (
          <div key={f.label} className="flex items-center gap-2">
            <label className="text-xs font-medium text-text-2 uppercase tracking-wider">{f.label}</label>
            <select
              value={f.value} onChange={e => f.onChange(e.target.value)}
              className="border border-border rounded-md px-3 py-1.5 text-sm text-text-1 focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {f.options.map(([v,l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        ))}
        <button
          onClick={() => setFilterCold(p => !p)}
          className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
            filterCold
              ? 'bg-watch text-white border-watch'
              : 'border-border text-text-2 hover:border-accent hover:text-accent'
          }`}
        >❄ Cold Chain Only</button>
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search product or batch…"
          className="border border-border rounded-md px-3 py-1.5 text-sm text-text-1 focus:outline-none focus:ring-2 focus:ring-accent ml-auto w-48"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-card shadow-card overflow-hidden">
        <div className="px-5 py-3 border-b border-border">
          <span className="text-sm font-semibold text-text-1">{filtered.length} batches</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-page">
              <tr>
                {['Tier','Product','Batch No.','Therapy','Category','Expiry','Days Left','Qty','Risk Value','Stockists','❄',''].map(h => (
                  <th key={h} className="text-left text-xs text-text-2 uppercase tracking-wider px-4 py-3 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={12} className="px-4 py-8 text-center text-text-3">No batches match the current filters.</td>
                </tr>
              )}
              {filtered.map(b => (
                <>
                  <tr
                    key={b.id}
                    onClick={() => toggleExpand(b.id)}
                    className="hover:bg-page transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3"><RiskBadge tier={b.tier} /></td>
                    <td className="px-4 py-3 font-medium text-text-1 whitespace-nowrap">
                      {b.product_name}{b.cold_chain ? ' ❄' : ''}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-text-3 whitespace-nowrap">{b.batch_number}</td>
                    <td className="px-4 py-3 text-text-3 text-xs">{b.therapy_area}</td>
                    <td className="px-4 py-3 text-text-3 text-xs capitalize">{b.category}</td>
                    <td className="px-4 py-3 font-mono text-xs text-text-3">{b.expiry_date}</td>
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
                    <td className="px-4 py-3">{b.cold_chain ? '❄' : ''}</td>
                    <td className="px-4 py-3 text-text-3 text-xs">{expandedId === b.id ? '▴' : '▾'}</td>
                  </tr>
                  {expandedId === b.id && (
                    <tr key={`detail-${b.id}`}>
                      <td colSpan={12} className="p-0">
                        <BatchDetailPanel batchId={b.id} onClose={() => setExpandedId(null)} />
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
