import { useState, useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet'
import { GEO_SEED_DATA } from '../data/geoSeedData'

function getTier(days) {
  if (days <= 30) return 'critical'
  if (days <= 60) return 'warning'
  return 'safe'
}

const TIER_COLOR = { critical: '#C0392B', warning: '#E67E22', safe: '#27AE60' }
const TIER_LABEL = { critical: 'Critical', warning: 'Warning', safe: 'Safe' }

function MapFocus({ center, zoom }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo(center, zoom, { duration: 1 })
  }, [center[0], center[1], zoom]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

function StockistPanel({ stockists, onSelect, selectedId }) {
  return (
    <div className="overflow-y-auto h-full divide-y divide-border">
      {stockists.length === 0 && (
        <p className="p-4 text-text-3 text-sm">No stockists match this selection.</p>
      )}
      {stockists.map(s => {
        const tier  = getTier(s.min_days_to_expiry)
        const color = TIER_COLOR[tier]
        return (
          <button
            key={s.id}
            onClick={() => onSelect(s)}
            className={`w-full text-left px-4 py-3 hover:bg-accent-lt transition-colors ${
              selectedId === s.id ? 'bg-accent-lt border-l-4 border-accent' : ''
            }`}
          >
            <div className="font-medium text-sm text-text-1">{s.name}</div>
            <div className="text-xs text-text-3">{s.city}, {s.state}</div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs font-semibold" style={{ color }}>
                ▲ {TIER_LABEL[tier]}
              </span>
              <span className="text-xs text-text-3">
                {s.critical_batches} batch{s.critical_batches !== 1 ? 'es' : ''}
              </span>
              <span className="text-xs text-text-3">
                ₹{(s.financial_exposure / 100000).toFixed(1)}L
              </span>
            </div>
          </button>
        )
      })}
    </div>
  )
}

export default function GeoInventory() {
  const [allData]       = useState(GEO_SEED_DATA)
  const [selectedState, setSelectedState]  = useState('')
  const [selectedCity,  setSelectedCity]   = useState('')
  const [selectedMarker,setSelectedMarker] = useState(null)

  const states = useMemo(() =>
    [...new Set(allData.map(s => s.state))].sort()
  , [allData])

  const cities = useMemo(() =>
    selectedState
      ? [...new Set(allData.filter(s => s.state === selectedState).map(s => s.city))].sort()
      : []
  , [allData, selectedState])

  const visibleStockists = useMemo(() => {
    let d = allData
    if (selectedState) d = d.filter(s => s.state === selectedState)
    if (selectedCity)  d = d.filter(s => s.city  === selectedCity)
    return d
  }, [allData, selectedState, selectedCity])

  const mapFocus = useMemo(() => {
    if (selectedCity && visibleStockists.length > 0) {
      const s = visibleStockists[0]
      return { center: [s.lat, s.lng], zoom: 11 }
    }
    if (selectedState && visibleStockists.length > 0) {
      const lats = visibleStockists.map(s => s.lat)
      const lngs = visibleStockists.map(s => s.lng)
      return {
        center: [(Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2],
        zoom: 7
      }
    }
    return { center: [22.5937, 78.9629], zoom: 5 }
  }, [selectedState, selectedCity, visibleStockists])

  const summary = useMemo(() => ({
    total:    visibleStockists.length,
    critical: visibleStockists.filter(s => getTier(s.min_days_to_expiry) === 'critical').length,
    warning:  visibleStockists.filter(s => getTier(s.min_days_to_expiry) === 'warning').length,
    exposure: visibleStockists.reduce((a, s) => a + s.financial_exposure, 0),
  }), [visibleStockists])

  const handleStateChange = (e) => {
    setSelectedState(e.target.value)
    setSelectedCity('')
    setSelectedMarker(null)
  }
  const handleCityChange = (e) => {
    setSelectedCity(e.target.value)
    setSelectedMarker(null)
  }
  const handleReset = () => {
    setSelectedState('')
    setSelectedCity('')
    setSelectedMarker(null)
  }

  const selectStyles = "border border-border rounded-md px-3 py-1.5 text-sm text-text-1 focus:outline-none focus:ring-2 focus:ring-accent"

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* KPI row */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Stockists Shown', value: summary.total,                                   color: 'text-primary'  },
          { label: 'Critical',        value: summary.critical,                                 color: 'text-critical' },
          { label: 'Warning',         value: summary.warning,                                  color: 'text-warning'  },
          { label: 'Total Exposure',  value: `₹${(summary.exposure / 100000).toFixed(1)}L`,    color: 'text-primary'  },
        ].map(k => (
          <div key={k.label} className="bg-white rounded-card shadow-card p-4 border-t-[3px] border-accent">
            <div className={`text-2xl font-semibold ${k.color}`}>{k.value}</div>
            <div className="text-xs text-text-2 uppercase tracking-wider mt-1">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Filter bar */}
      <div className="bg-white rounded-card shadow-card p-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-text-2 uppercase tracking-wider">State</label>
          <select value={selectedState} onChange={handleStateChange} className={selectStyles}>
            <option value="">All India</option>
            {states.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-text-2 uppercase tracking-wider">City</label>
          <select
            value={selectedCity}
            onChange={handleCityChange}
            disabled={!selectedState}
            className={`${selectStyles} disabled:opacity-40`}
          >
            <option value="">All Cities</option>
            {cities.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {(selectedState || selectedCity) && (
          <button onClick={handleReset} className="text-xs text-accent hover:text-primary underline">
            Reset to All India
          </button>
        )}

        <div className="ml-auto text-xs text-text-3">
          {selectedCity
            ? `India › ${selectedState} › ${selectedCity}`
            : selectedState
            ? `India › ${selectedState}`
            : 'India (All States)'}
        </div>

        <div className="flex items-center gap-4">
          {Object.entries(TIER_COLOR).map(([tier, color]) => (
            <span key={tier} className="flex items-center gap-1.5 text-xs text-text-2">
              <span className="w-3 h-3 rounded-full inline-block" style={{ background: color }} />
              {TIER_LABEL[tier]}
            </span>
          ))}
        </div>
      </div>

      {/* Map + Sidebar */}
      <div className="flex gap-4" style={{ minHeight: '520px' }}>
        {/* Map */}
        <div className="flex-1 bg-white rounded-card shadow-card overflow-hidden">
          <MapContainer
            center={[22.5937, 78.9629]}
            zoom={5}
            style={{ height: '100%', width: '100%', minHeight: '520px' }}
            scrollWheelZoom={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapFocus center={mapFocus.center} zoom={mapFocus.zoom} />

            {visibleStockists.map(s => {
              const tier   = getTier(s.min_days_to_expiry)
              const color  = TIER_COLOR[tier]
              const radius = s.critical_batches > 7 ? 13
                           : s.critical_batches > 3 ? 10
                           : s.critical_batches > 0 ? 7 : 5
              return (
                <CircleMarker
                  key={s.id}
                  center={[s.lat, s.lng]}
                  radius={radius}
                  pathOptions={{
                    fillColor:   color,
                    color:       '#FFFFFF',
                    weight:      2,
                    opacity:     1,
                    fillOpacity: selectedMarker?.id === s.id ? 1 : 0.8,
                  }}
                  eventHandlers={{ click: () => setSelectedMarker(s) }}
                >
                  <Popup>
                    <div>
                      <div style={{ fontWeight: 600, color: '#003366', fontSize: 13 }}>{s.name}</div>
                      <div style={{ color: '#718096', fontSize: 12 }}>{s.city}, {s.state}</div>
                      <div style={{ marginTop: 4, fontWeight: 600, fontSize: 12, color }}>
                        ▲ {TIER_LABEL[tier]} — {s.critical_batches} batch{s.critical_batches !== 1 ? 'es' : ''}
                      </div>
                      <div style={{ fontSize: 12, marginTop: 2 }}>
                        Exposure: <strong>₹{(s.financial_exposure / 100000).toFixed(1)}L</strong>
                      </div>
                      <div style={{ color: '#718096', fontSize: 11, marginTop: 4 }}>
                        Min expiry: {s.min_days_to_expiry} days
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              )
            })}
          </MapContainer>
        </div>

        {/* Sidebar list */}
        <div className="w-72 bg-white rounded-card shadow-card flex flex-col overflow-hidden shrink-0">
          <div className="px-4 py-3 border-b border-border shrink-0">
            <div className="text-sm font-semibold text-primary">
              Stockists ({visibleStockists.length})
            </div>
            <div className="text-xs text-text-3">
              {selectedCity || selectedState || 'All India'}
            </div>
          </div>
          <StockistPanel
            stockists={visibleStockists}
            onSelect={setSelectedMarker}
            selectedId={selectedMarker?.id}
          />
        </div>
      </div>
    </div>
  )
}
