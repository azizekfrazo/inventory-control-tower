# Geo Inventory & User Hierarchy Setup Guide

## Overview

The Geo Inventory module adds:
1. **User Hierarchy** — 3 role levels (General Manager, State Owner, District Manager)
2. **Regional Map View** — Interactive regional inventory cards with health color-coding
3. **Filtered KPIs** — Role-based data visibility
4. **Critical Alerts** — Regional expiry warnings

---

## User Hierarchy Levels

### 1. General Manager (Default)
- **Access**: All regions across India
- **View**: National-level KPIs, all regional data
- **Use Case**: Oversight of entire supply chain

### 2. State Owner
- **Access**: Single state
- **View**: State-level KPIs, state-specific stockists
- **Use Case**: Manage inventory in one state
- *Future: Link to login system for state assignment*

### 3. District Manager
- **Access**: Single district within a state
- **View**: District-level stockists, local batch data
- **Use Case**: Manage district-level operations
- *Future: Link to login system for district assignment*

---

## Feature Components

### Left Sidebar (`geo-sidebar`)
- **Regional Filters** — Click to filter by region
- **KPI Summary** — Role-scoped metrics (total regions, healthy/warning/critical count)
- **Critical Alerts** — Top 5 expiring batches
- **Top Stockists** — Highest-risk stockists in visible scope

### Right Map Area
- **Regional Cards Grid** — Each region shows:
  - Color-coded health (green/amber/red)
  - Health % on hover
  - Critical batch count
  - Stockist count
  - Exposure value (₹)
  
- **Map Controls**:
  - `Reset Zoom` — Reset to full view
  - `Export` — Export data (currently stubbed)

---

## Integration with Your API

The geo inventory fetches from these endpoints:

```javascript
GET /api/dashboard/summary    // Overall KPIs
GET /api/stockists            // Stockist data with risk_score, region
GET /api/batches              // Batch data with tier, days_to_expiry
```

### Required Fields

**Stockists endpoint must include**:
```json
{
  "id": "S001",
  "name": "Store Name",
  "region": "North|South|East|West|Central|Northeast",
  "state": "State Name",
  "risk_score": 75,
  "batches_at_risk": 3,
  "risk_value": 45000
}
```

**Batches endpoint must include**:
```json
{
  "id": "B001",
  "product_name": "Product Name",
  "batch_number": "BATCH-001",
  "days_to_expiry": 18,
  "tier": "critical|warning|watch|healthy",
  "risk_value": 50000
}
```

---

## Extending User Hierarchy

### Adding Login Integration

In `geo-inventory.js`, update the hierarchy selector to fetch from auth:

```javascript
async function loadUserRole() {
  const user = await fetch('/api/auth/me').then(r => r.json());
  currentRole = user.hierarchy;  // 'general_manager', 'state_owner', etc.
  currentState = user.state;     // null for GM, state name for SO
  currentDistrict = user.district; // null for GM/SO, district for DM
}
```

### Storing User State

When integrating with a backend auth system:

```javascript
// In your backend (express):
app.get('/api/auth/me', (req, res) => {
  res.json({
    id: req.user.id,
    name: req.user.name,
    hierarchy: 'state_owner',  // 'general_manager', 'state_owner', 'district_manager'
    state: 'Maharashtra',       // null if not applicable
    district: null              // null if not applicable
  });
});
```

### Custom Role Definitions

Modify `USER_HIERARCHIES` in `geo-inventory.js`:

```javascript
const USER_HIERARCHIES = {
  'general_manager': { ... },
  'state_owner': { ... },
  'district_manager': { ... },
  // Add more:
  'area_head': {
    label: 'Area Head',
    scope: 'multiple_districts',
    icon: '🗺️',
    description: 'Manage multiple districts in a region'
  }
};
```

---

## Styling Customization

### Dark Theme Variables

All colors inherit from `:root` in `style.css`:

```css
--critical: #ef4444        /* Red — urgent */
--warning: #f59e0b         /* Amber — caution */
--healthy: #10b981         /* Green — good */
--accent: #6366f1          /* Indigo — interactive */
```

To match your brand, override these in a theme file.

### Regional Card Styling

Modify `geo-regions-grid` and `.geo-region-card` classes to:
- Change grid columns: `grid-template-columns: repeat(auto-fit, minmax(200px, 1fr))`
- Customize card height: `aspect-ratio: 1` → any ratio
- Add animations to `.region-card-overlay`

---

## Future Enhancements

### 1. Interactive D3 Map
Replace regional cards with an actual India map (use IndiaMap.jsx component):
```javascript
import IndiaMap from './IndiaMap.jsx';

// In renderMapWithRole:
<IndiaMap 
  colorScheme="classic"
  selectedState={currentState}
  onStateSelect={handleStateSelect}
/>
```

### 2. Drill-Down by District
Add district-level view when clicking a state card:
```javascript
async function selectRegion(region) {
  const statesInRegion = STATE_TO_REGIONS[region];
  // Fetch district data for each state
  // Render district sub-cards
}
```

### 3. Export Functionality
```javascript
document.getElementById('map-export').addEventListener('click', () => {
  const data = {
    role: currentRole,
    timestamp: new Date().toISOString(),
    regions: buildRegionData(...)
  };
  downloadJSON(data, `inventory-${Date.now()}.json`);
});
```

### 4. Time-Series Trends
Add sparklines to regional cards showing 7-day health trend:
```javascript
const regionData = {
  health: 72,
  sparkline: [65, 68, 70, 69, 71, 72, 74]  // % health per day
};
```

### 5. Alerts & Notifications
```javascript
async function fetchRegionalAlerts(role, state) {
  const res = await fetch(`/api/alerts?role=${role}&state=${state}`);
  return res.json();
}
```

---

## Testing

### Local Testing

1. Start the server:
   ```
   npm start
   ```

2. Navigate to `http://localhost:3000/geo`

3. Switch roles in the dropdown — verify:
   - UI updates instantly
   - KPIs change based on role scope
   - Alerts filter correctly

### Role Filtering Test Cases

| Role | Expected Behavior |
|------|-------------------|
| General Manager | All 6 regions visible, all stockists in KPIs |
| State Owner | Only that state's region card shows up |
| District Manager | Only district-level stockists in sidebar |

---

## API Contract (Current Mock)

The current implementation uses **mock data** from the existing `/api/stockists` and `/api/batches` endpoints.

To enable real regional aggregation:

```javascript
// Add new endpoint
GET /api/regions/summary
Response:
{
  "regions": [
    {
      "name": "North",
      "health": 72,
      "batches_at_risk": 5,
      "stockist_count": 12,
      "risk_value": 245000
    }
  ]
}
```

---

## Troubleshooting

### Issue: User role dropdown not updating data
**Solution**: Check that `bindUserHierarchy()` is called after DOM renders.

### Issue: Regional cards show 0 for all metrics
**Solution**: Verify stockist data includes `region` field matching STATE_TO_REGIONS keys.

### Issue: Alerts section empty
**Solution**: Ensure `/api/batches` returns batches with `tier` field set to 'critical', 'warning', etc.

---

## Support

For questions on extending this feature:
- Check `geo-inventory.js` comments
- Review `filterByRole()` function for role-based logic
- Extend `buildRegionData()` for custom aggregations
