// ══════════════════════════════════════════════════════════════════════════════
// geo-supply-chain-map.js
// 3-tier supply chain hierarchy: National DC → State DC → District Hub → Stores
// ══════════════════════════════════════════════════════════════════════════════

// ── Supply chain data ─────────────────────────────────────────────────────────

const NDC = {
  id: 'NDC-001',
  name: 'National Distribution Center',
  location: 'Nagpur, Maharashtra',
  lat: 21.1458,
  lng: 79.0882,
  sku_count: 847,
  total_batches: 3240,
};

const STATE_DCS = [
  {
    id: 'SDC-MH', name: 'Maharashtra State DC', location: 'Pune', lat: 18.5204, lng: 73.8567,
    boundary: [[72.65,20.10],[74.52,22.12],[78.56,20.95],[80.88,20.31],[80.62,17.99],[78.02,15.74],[74.12,15.89],[72.66,17.39],[72.65,20.10]],
    districts: [
      { id: 'D-MH-01', name: 'Mumbai District Hub', lat: 19.0760, lng: 72.8777, stores: [
        { id: 'ST-MH-01', name: 'Andheri MedStore',   lat: 19.1136, lng: 72.8697, risk: 'warning',  batches: 12, exposure: 285000 },
        { id: 'ST-MH-02', name: 'Bandra PharmaHub',   lat: 19.0596, lng: 72.8295, risk: 'safe',     batches:  8, exposure: 145000 },
        { id: 'ST-MH-03', name: 'Borivali Medical',   lat: 19.2307, lng: 72.8567, risk: 'critical', batches:  5, exposure: 420000 },
      ]},
      { id: 'D-MH-02', name: 'Pune District Hub', lat: 18.5204, lng: 73.8567, stores: [
        { id: 'ST-MH-04', name: 'Hadapsar MedStore',  lat: 18.5089, lng: 73.9260, risk: 'safe',     batches:  7, exposure: 112000 },
        { id: 'ST-MH-05', name: 'Kothrud Pharma',     lat: 18.5074, lng: 73.8077, risk: 'warning',  batches:  9, exposure: 198000 },
        { id: 'ST-MH-06', name: 'Wakad MediCorp',     lat: 18.5998, lng: 73.7624, risk: 'safe',     batches:  6, exposure:  89000 },
      ]},
      { id: 'D-MH-03', name: 'Nagpur District Hub', lat: 21.1458, lng: 79.0882, stores: [
        { id: 'ST-MH-07', name: 'Dharampeth MedStore',lat: 21.1300, lng: 79.0693, risk: 'critical', batches: 14, exposure: 510000 },
        { id: 'ST-MH-08', name: 'Sitabuldi PharmaHub',lat: 21.1458, lng: 79.0882, risk: 'warning',  batches: 10, exposure: 245000 },
        { id: 'ST-MH-09', name: 'Wardha Road Medical',lat: 21.1017, lng: 79.0490, risk: 'safe',     batches:  4, exposure:  78000 },
      ]},
    ],
  },
  {
    id: 'SDC-KA', name: 'Karnataka State DC', location: 'Bangalore', lat: 12.9716, lng: 77.5946,
    boundary: [[74.05,15.46],[77.89,18.43],[78.56,16.21],[77.87,12.95],[76.28,11.58],[74.40,11.79],[74.05,13.08],[74.05,15.46]],
    districts: [
      { id: 'D-KA-01', name: 'Bangalore District Hub', lat: 12.9716, lng: 77.5946, stores: [
        { id: 'ST-KA-01', name: 'Koramangala MedHub', lat: 12.9352, lng: 77.6245, risk: 'safe',     batches:  9, exposure: 175000 },
        { id: 'ST-KA-02', name: 'Whitefield Pharma',  lat: 12.9698, lng: 77.7499, risk: 'warning',  batches: 11, exposure: 267000 },
        { id: 'ST-KA-03', name: 'Jayanagar Medical',  lat: 12.9249, lng: 77.5827, risk: 'safe',     batches:  7, exposure: 134000 },
      ]},
      { id: 'D-KA-02', name: 'Mysore District Hub', lat: 12.2958, lng: 76.6394, stores: [
        { id: 'ST-KA-04', name: 'Mysore City MedStore',lat: 12.2958, lng: 76.6394, risk: 'warning', batches:  8, exposure: 189000 },
        { id: 'ST-KA-05', name: 'Nazarbad PharmaHub', lat: 12.3015, lng: 76.6214, risk: 'safe',     batches:  5, exposure:  98000 },
        { id: 'ST-KA-06', name: 'Kuvempunagar Medical',lat: 12.3141, lng: 76.6602, risk: 'safe',    batches:  6, exposure: 112000 },
      ]},
      { id: 'D-KA-03', name: 'Mangalore District Hub', lat: 12.8698, lng: 74.8420, stores: [
        { id: 'ST-KA-07', name: 'Kankanady MedStore',  lat: 12.8698, lng: 74.8420, risk: 'critical',batches: 13, exposure: 478000 },
        { id: 'ST-KA-08', name: 'Hampankatta Pharma',  lat: 12.8625, lng: 74.8453, risk: 'warning',  batches:  9, exposure: 201000 },
        { id: 'ST-KA-09', name: 'Bejai Medical Corp',  lat: 12.8745, lng: 74.8365, risk: 'safe',     batches:  4, exposure:  88000 },
      ]},
    ],
  },
  {
    id: 'SDC-RJ', name: 'Rajasthan State DC', location: 'Jaipur', lat: 26.9124, lng: 75.7873,
    boundary: [[69.49,28.99],[71.98,30.19],[75.48,30.18],[77.81,28.14],[76.71,25.49],[75.04,23.05],[71.00,22.91],[69.49,24.89],[69.49,28.99]],
    districts: [
      { id: 'D-RJ-01', name: 'Jaipur District Hub', lat: 26.9124, lng: 75.7873, stores: [
        { id: 'ST-RJ-01', name: 'Tonk Road MedHub',    lat: 26.8467, lng: 75.8069, risk: 'warning',  batches: 10, exposure: 234000 },
        { id: 'ST-RJ-02', name: 'Mansarovar Pharma',   lat: 26.8473, lng: 75.7496, risk: 'safe',     batches:  7, exposure: 143000 },
        { id: 'ST-RJ-03', name: 'Malviya Nagar Medical',lat: 26.8549, lng: 75.8150, risk: 'safe',    batches:  5, exposure:  97000 },
      ]},
      { id: 'D-RJ-02', name: 'Jodhpur District Hub', lat: 26.2389, lng: 73.0243, stores: [
        { id: 'ST-RJ-04', name: 'Sardarpura MedStore', lat: 26.2389, lng: 73.0243, risk: 'critical', batches: 15, exposure: 567000 },
        { id: 'ST-RJ-05', name: 'Paota Pharma',        lat: 26.2800, lng: 73.0200, risk: 'warning',  batches:  8, exposure: 198000 },
        { id: 'ST-RJ-06', name: 'Ratanada Medical',    lat: 26.2547, lng: 72.9897, risk: 'safe',     batches:  6, exposure: 124000 },
      ]},
      { id: 'D-RJ-03', name: 'Udaipur District Hub', lat: 24.5854, lng: 73.7125, stores: [
        { id: 'ST-RJ-07', name: 'Hiran Magri MedHub',  lat: 24.5854, lng: 73.7125, risk: 'safe',     batches:  6, exposure: 118000 },
        { id: 'ST-RJ-08', name: 'Shastri Circle Pharma',lat: 24.5754, lng: 73.6820, risk: 'warning', batches:  9, exposure: 211000 },
        { id: 'ST-RJ-09', name: 'Chetak Medical',      lat: 24.5962, lng: 73.7234, risk: 'safe',     batches:  4, exposure:  89000 },
      ]},
    ],
  },
  {
    id: 'SDC-WB', name: 'West Bengal State DC', location: 'Kolkata', lat: 22.5726, lng: 88.3639,
    boundary: [[85.82,27.14],[88.12,26.87],[89.87,24.42],[88.75,21.46],[86.94,22.05],[85.82,22.90],[85.82,27.14]],
    districts: [
      { id: 'D-WB-01', name: 'Kolkata District Hub', lat: 22.5726, lng: 88.3639, stores: [
        { id: 'ST-WB-01', name: 'Park Street MedHub',  lat: 22.5546, lng: 88.3508, risk: 'warning',  batches: 11, exposure: 256000 },
        { id: 'ST-WB-02', name: 'Salt Lake Pharma',    lat: 22.5958, lng: 88.4217, risk: 'safe',     batches:  8, exposure: 167000 },
        { id: 'ST-WB-03', name: 'Gariahat Medical',    lat: 22.5196, lng: 88.3642, risk: 'critical', batches: 13, exposure: 489000 },
      ]},
      { id: 'D-WB-02', name: 'Howrah District Hub', lat: 22.5958, lng: 88.2636, stores: [
        { id: 'ST-WB-04', name: 'Shibpur MedStore',    lat: 22.5616, lng: 88.3118, risk: 'safe',     batches:  6, exposure: 123000 },
        { id: 'ST-WB-05', name: 'Howrah Main Pharma',  lat: 22.5958, lng: 88.2636, risk: 'warning',  batches:  9, exposure: 187000 },
        { id: 'ST-WB-06', name: 'Dasnagar Medical',    lat: 22.6126, lng: 88.2987, risk: 'safe',     batches:  5, exposure:  98000 },
      ]},
      { id: 'D-WB-03', name: 'Durgapur District Hub', lat: 23.4818, lng: 87.3232, stores: [
        { id: 'ST-WB-07', name: 'Benachity MedHub',    lat: 23.4818, lng: 87.3232, risk: 'safe',     batches:  7, exposure: 134000 },
        { id: 'ST-WB-08', name: 'Bidhannagar Pharma',  lat: 23.5032, lng: 87.3456, risk: 'warning',  batches:  8, exposure: 178000 },
        { id: 'ST-WB-09', name: 'Steel City Medical',  lat: 23.4658, lng: 87.3098, risk: 'safe',     batches:  4, exposure:  87000 },
      ]},
    ],
  },
  {
    id: 'SDC-PB', name: 'Punjab State DC', location: 'Ludhiana', lat: 30.9010, lng: 75.8573,
    boundary: [[73.88,32.49],[76.89,32.51],[76.91,30.24],[74.86,29.46],[73.88,30.12],[73.88,32.49]],
    districts: [
      { id: 'D-PB-01', name: 'Ludhiana District Hub', lat: 30.9010, lng: 75.8573, stores: [
        { id: 'ST-PB-01', name: 'Civil Lines MedHub',  lat: 30.9010, lng: 75.8573, risk: 'warning',  batches: 10, exposure: 223000 },
        { id: 'ST-PB-02', name: 'Model Town Pharma',   lat: 30.9218, lng: 75.8384, risk: 'safe',     batches:  7, exposure: 147000 },
        { id: 'ST-PB-03', name: 'Sarabha Nagar Medical',lat: 30.8829, lng: 75.8217, risk: 'safe',    batches:  5, exposure: 103000 },
      ]},
      { id: 'D-PB-02', name: 'Amritsar District Hub', lat: 31.6340, lng: 74.8723, stores: [
        { id: 'ST-PB-04', name: 'Lawrence Road MedStore',lat: 31.6340, lng: 74.8723, risk: 'critical',batches: 14, exposure: 534000 },
        { id: 'ST-PB-05', name: 'Ranjit Avenue Pharma',lat: 31.6548, lng: 74.8918, risk: 'warning',  batches:  9, exposure: 212000 },
        { id: 'ST-PB-06', name: 'Green Avenue Medical', lat: 31.6195, lng: 74.8457, risk: 'safe',    batches:  6, exposure: 118000 },
      ]},
      { id: 'D-PB-03', name: 'Chandigarh District Hub', lat: 30.7333, lng: 76.7794, stores: [
        { id: 'ST-PB-07', name: 'Sector 17 MedHub',    lat: 30.7421, lng: 76.7845, risk: 'safe',     batches:  8, exposure: 156000 },
        { id: 'ST-PB-08', name: 'Sector 22 Pharma',    lat: 30.7333, lng: 76.7794, risk: 'warning',  batches:  7, exposure: 168000 },
        { id: 'ST-PB-09', name: 'Sector 35 Medical',   lat: 30.7201, lng: 76.7532, risk: 'safe',     batches:  4, exposure:  91000 },
      ]},
    ],
  },
];

// ── Risk palette ──────────────────────────────────────────────────────────────

const RISK_COLOR = { critical: '#C0392B', warning: '#E67E22', safe: '#27AE60' };

// ── GeoJSON helpers ───────────────────────────────────────────────────────────

const WORLD_RING = [[-180,-85.05],[180,-85.05],[180,85.05],[-180,85.05],[-180,-85.05]];

function maskFeature(polygonRing) {
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [WORLD_RING, polygonRing] } };
}

function districtBoundaryRing(stores, pad) {
  pad = pad || 0.08;
  const lats = stores.map(s => s.lat);
  const lngs = stores.map(s => s.lng);
  const s = Math.min.apply(null, lats) - pad;
  const n = Math.max.apply(null, lats) + pad;
  const w = Math.min.apply(null, lngs) - pad;
  const e = Math.max.apply(null, lngs) + pad;
  const c = pad * 0.35;
  return [[w+c,s],[e-c,s],[e,s+c],[e,n-c],[e-c,n],[w+c,n],[w,n-c],[w,s+c],[w+c,s]];
}

// ── Module state ──────────────────────────────────────────────────────────────

let _map     = null;
let _level   = 'national';
let _stateId = null;
let _distId  = null;
let _lMask   = null;
let _lBound  = null;
let _lMain   = null;
let _backCtl = null;

// ── Public API ────────────────────────────────────────────────────────────────

export function initSupplyChainMap(containerId) {
  if (_map) { _map.remove(); _map = null; }

  const el = document.getElementById(containerId);
  if (!el || typeof L === 'undefined') return;

  _map = L.map(containerId, {
    zoomControl: false,
    maxBoundsViscosity: 0.85,
    minZoom: 4,
  });

  // Zoom control in bottom-right
  L.control.zoom({ position: 'bottomright' }).addTo(_map);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>',
    maxZoom: 18,
  }).addTo(_map);

  _showNational(true);

  setTimeout(function() { if (_map) _map.invalidateSize(true); }, 150);
  setTimeout(function() { if (_map) _map.invalidateSize(true); }, 400);
}

export function destroySupplyChainMap() {
  if (_map) { try { _map.remove(); } catch(e) {} _map = null; }
  _level = 'national'; _stateId = null; _distId = null;
  _lMask = null; _lBound = null; _lMain = null; _backCtl = null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function _clearLayers() {
  [_lMask, _lBound, _lMain].forEach(function(l) { if (l) { try { l.remove(); } catch(e) {} } });
  _lMask = _lBound = _lMain = null;
}

function _removeBack() {
  if (_backCtl) { try { _map.removeControl(_backCtl); } catch(e) {} _backCtl = null; }
}

function _addBack(label, fn) {
  _removeBack();
  _backCtl = L.control({ position: 'topleft' });
  _backCtl.onAdd = function() {
    const d = L.DomUtil.create('div', 'sc-back-ctrl');
    d.innerHTML = '<button>← ' + label + '</button>';
    L.DomEvent.disableClickPropagation(d);
    d.querySelector('button').addEventListener('click', fn);
    return d;
  };
  _backCtl.addTo(_map);
}

function _updateHeader(title, legendType) {
  var t = document.getElementById('sc-map-title');
  var l = document.getElementById('sc-map-legend');
  if (t) t.textContent = title;
  if (l) l.innerHTML = _legendHTML(legendType);
}

function _legendHTML(type) {
  if (type === 'national') return (
    '<span class="legend-item"><span class="sc-dot sc-dot-ndc"></span> National DC</span>' +
    '<span class="legend-item"><span class="sc-dot sc-dot-state"></span> State DCs</span>' +
    '<span class="legend-item sc-legend-hint">Click a State DC to explore</span>'
  );
  if (type === 'state') return (
    '<span class="legend-item"><span class="sc-dot sc-dot-state"></span> State DC</span>' +
    '<span class="legend-item"><span class="sc-dot sc-dot-district"></span> District Hubs</span>' +
    '<span class="legend-item sc-legend-hint">Click a hub to view stores</span>'
  );
  if (type === 'district') return (
    '<span class="legend-item"><span class="sc-dot" style="background:#C0392B"></span> Critical</span>' +
    '<span class="legend-item"><span class="sc-dot" style="background:#E67E22"></span> Warning</span>' +
    '<span class="legend-item"><span class="sc-dot" style="background:#27AE60"></span> Safe</span>' +
    '<span class="legend-item sc-legend-hint">Click a store for details</span>'
  );
  return '';
}

// ── National level ────────────────────────────────────────────────────────────

function _showNational(immediate) {
  _level = 'national'; _stateId = null; _distId = null;
  _clearLayers();
  _removeBack();
  _map.setMaxBounds(null);

  var ndcIcon = L.divIcon({
    html: '<div class="sc-ndc-marker"><div class="sc-ndc-pulse"></div><div class="sc-ndc-core"><svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M8 1L10.5 6H15L11 9.5L12.5 15L8 12L3.5 15L5 9.5L1 6H5.5L8 1Z" fill="white" opacity="0.9"/></svg></div></div>',
    className: '',
    iconSize: [48, 48],
    iconAnchor: [24, 24],
    popupAnchor: [0, -24],
  });

  var ndcMarker = L.marker([NDC.lat, NDC.lng], { icon: ndcIcon, zIndexOffset: 1000 });
  ndcMarker.bindPopup(
    '<div class="sc-popup-title">' + NDC.name + '</div>' +
    '<div class="sc-popup-loc">📍 ' + NDC.location + '</div>' +
    '<div class="sc-popup-stat">SKUs Managed: <strong>' + NDC.sku_count + '</strong></div>' +
    '<div class="sc-popup-stat">Total Batches: <strong>' + NDC.total_batches + '</strong></div>' +
    '<div class="sc-popup-stat">State DCs linked: <strong>' + STATE_DCS.length + '</strong></div>',
    { maxWidth: 220 }
  );

  var group = L.layerGroup();

  STATE_DCS.forEach(function(sd) {
    // Dashed line from NDC
    L.polyline([[NDC.lat, NDC.lng], [sd.lat, sd.lng]], {
      color: '#007A8A', weight: 1.5, opacity: 0.28, dashArray: '6 5',
    }).addTo(group);

    var icon = L.divIcon({
      html: '<div class="sc-state-marker"></div>',
      className: '',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -15],
    });
    var m = L.marker([sd.lat, sd.lng], { icon: icon, zIndexOffset: 500 });
    m.bindTooltip(sd.name, { direction: 'top', offset: [0, -15], className: 'sc-tooltip' });
    m.bindPopup(
      '<div class="sc-popup-title">' + sd.name + '</div>' +
      '<div class="sc-popup-loc">📍 ' + sd.location + '</div>' +
      '<div class="sc-popup-stat">Districts served: <strong>' + sd.districts.length + '</strong></div>' +
      '<div class="sc-popup-stat">Total stores: <strong>' + sd.districts.reduce(function(a, d) { return a + d.stores.length; }, 0) + '</strong></div>' +
      '<div class="sc-popup-action"><button class="sc-popup-btn" id="scbtn-' + sd.id + '">Explore ' + sd.location + ' →</button></div>',
      { maxWidth: 220 }
    );
    m.on('popupopen', (function(id) {
      return function() {
        var btn = document.getElementById('scbtn-' + id);
        if (btn) btn.addEventListener('click', function() { _map.closePopup(); _showState(id); });
      };
    })(sd.id));
    group.addLayer(m);
  });

  _lMain = L.layerGroup([group]).addTo(_map);
  ndcMarker.addTo(_map);
  // store reference so we can remove it on level change
  _lMain._ndcMarker = ndcMarker;

  if (immediate) {
    _map.setView([22.5937, 78.9629], 5);
  } else {
    _map.flyTo([22.5937, 78.9629], 5, { duration: 0.8 });
  }

  _updateHeader('Supply Chain Hierarchy — All India', 'national');
}

// ── State level ───────────────────────────────────────────────────────────────

function _showState(stateId) {
  _level = 'state'; _stateId = stateId; _distId = null;

  // Remove NDC marker if it was added separately
  if (_lMain && _lMain._ndcMarker) {
    try { _lMain._ndcMarker.remove(); } catch(e) {}
  }
  _clearLayers();

  var sd = STATE_DCS.find(function(s) { return s.id === stateId; });
  if (!sd || !_map) return;

  // Dark mask outside state boundary
  _lMask = L.geoJSON(maskFeature(sd.boundary), {
    style: { fillColor: '#0a1628', fillOpacity: 0.58, weight: 0, stroke: false },
  }).addTo(_map);

  // Teal boundary outline
  _lBound = L.geoJSON(
    { type: 'Feature', geometry: { type: 'Polygon', coordinates: [sd.boundary] } },
    { style: { fillColor: '#007A8A', fillOpacity: 0.04, color: '#007A8A', weight: 2.5, opacity: 0.9 } }
  ).addTo(_map);

  var group = L.layerGroup();

  // State DC marker (larger)
  var sdIcon = L.divIcon({
    html: '<div class="sc-state-marker sc-state-marker-lg"></div>',
    className: '',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
  var sdMarker = L.marker([sd.lat, sd.lng], { icon: sdIcon, zIndexOffset: 600 });
  sdMarker.bindPopup(
    '<div class="sc-popup-title">' + sd.name + '</div>' +
    '<div class="sc-popup-loc">🏭 ' + sd.location + '</div>',
    { maxWidth: 200 }
  );
  group.addLayer(sdMarker);

  // District hub markers + connection lines
  sd.districts.forEach(function(d) {
    L.polyline([[sd.lat, sd.lng], [d.lat, d.lng]], {
      color: '#007A8A', weight: 1.5, opacity: 0.5, dashArray: '5 4',
    }).addTo(group);

    var dIcon = L.divIcon({
      html: '<div class="sc-district-marker"></div>',
      className: '',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
      popupAnchor: [0, -12],
    });
    var dm = L.marker([d.lat, d.lng], { icon: dIcon, zIndexOffset: 400 });
    dm.bindTooltip(d.name, { direction: 'top', offset: [0, -12], className: 'sc-tooltip' });

    var critCount = d.stores.filter(function(s) { return s.risk === 'critical'; }).length;
    var warnCount = d.stores.filter(function(s) { return s.risk === 'warning'; }).length;
    dm.bindPopup(
      '<div class="sc-popup-title">' + d.name + '</div>' +
      '<div class="sc-popup-stat">Stores: <strong>' + d.stores.length + '</strong></div>' +
      (critCount ? '<div class="sc-popup-stat" style="color:#C0392B">⚠ Critical stores: <strong>' + critCount + '</strong></div>' : '') +
      (warnCount ? '<div class="sc-popup-stat" style="color:#E67E22">⚠ Warning stores: <strong>' + warnCount + '</strong></div>' : '') +
      '<div class="sc-popup-action"><button class="sc-popup-btn" id="scbtn-' + d.id + '">View Stores →</button></div>',
      { maxWidth: 220 }
    );
    dm.on('popupopen', (function(sid, did) {
      return function() {
        var btn = document.getElementById('scbtn-' + did);
        if (btn) btn.addEventListener('click', function() { _map.closePopup(); _showDistrict(sid, did); });
      };
    })(stateId, d.id));
    group.addLayer(dm);
  });

  _lMain = group.addTo(_map);

  // Fit to state boundary with animation
  var latlngs = sd.boundary.map(function(c) { return [c[1], c[0]]; });
  var bounds = L.latLngBounds(latlngs).pad(0.05);
  _map.once('moveend', function() { _map.setMaxBounds(bounds.pad(0.45)); });
  _map.flyToBounds(bounds, { duration: 0.7, padding: [28, 28] });

  _addBack('All India', function() { _showNational(false); });
  _updateHeader(sd.location + ' State — Distribution Network', 'state');
}

// ── District level ────────────────────────────────────────────────────────────

function _showDistrict(stateId, districtId) {
  _level = 'district'; _stateId = stateId; _distId = districtId;
  _clearLayers();

  var sd = STATE_DCS.find(function(s) { return s.id === stateId; });
  var d  = sd && sd.districts.find(function(dd) { return dd.id === districtId; });
  if (!sd || !d || !_map) return;

  var ring = districtBoundaryRing(d.stores, 0.09);

  // Dark mask outside district
  _lMask = L.geoJSON(maskFeature(ring), {
    style: { fillColor: '#0a1628', fillOpacity: 0.62, weight: 0, stroke: false },
  }).addTo(_map);

  // District boundary (dashed teal)
  _lBound = L.geoJSON(
    { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] } },
    { style: { fillColor: '#007A8A', fillOpacity: 0.06, color: '#007A8A', weight: 2, opacity: 0.85, dashArray: '7 4' } }
  ).addTo(_map);

  // Store circle markers
  var storeGroup = L.featureGroup();
  d.stores.forEach(function(store) {
    var col = RISK_COLOR[store.risk] || RISK_COLOR.safe;
    var cm = L.circleMarker([store.lat, store.lng], {
      radius: 11,
      fillColor: col,
      color: '#FFFFFF',
      weight: 2.5,
      fillOpacity: 0.92,
      opacity: 1,
    });
    cm.bindTooltip(store.name, { direction: 'top', offset: [0, -11], className: 'sc-tooltip' });
    cm.bindPopup(
      '<div class="sc-popup-title">' + store.name + '</div>' +
      '<div class="sc-popup-loc" style="color:' + col + '">⬤ ' + store.risk.charAt(0).toUpperCase() + store.risk.slice(1) + ' Risk</div>' +
      '<div class="sc-popup-stat">Batches at risk: <strong>' + store.batches + '</strong></div>' +
      '<div class="sc-popup-stat">Financial exposure: <strong>₹' + (store.exposure / 100000).toFixed(1) + 'L</strong></div>' +
      '<div class="sc-popup-stat" style="color:var(--text-muted);font-size:11px">District: ' + d.name + '</div>',
      { maxWidth: 220 }
    );
    storeGroup.addLayer(cm);
  });

  _lMain = storeGroup.addTo(_map);

  var storeBounds = storeGroup.getBounds().pad(0.4);
  _map.once('moveend', function() { _map.setMaxBounds(storeBounds.pad(0.55)); });
  _map.flyToBounds(storeBounds, { duration: 0.7, maxZoom: 13 });

  _addBack(sd.location + ' State', function() { _showState(stateId); });
  _updateHeader(d.name + ' — Retail Stores', 'district');
}
