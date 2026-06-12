const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'database.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    therapy_area TEXT NOT NULL,
    category TEXT NOT NULL,
    cold_chain INTEGER DEFAULT 0,
    trade_price REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS stockists (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    region TEXT NOT NULL,
    state TEXT NOT NULL,
    city TEXT NOT NULL,
    lat REAL,
    lng REAL,
    return_rate REAL DEFAULT 0,
    risk_score INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS batches (
    id TEXT PRIMARY KEY,
    batch_number TEXT NOT NULL,
    product_id TEXT NOT NULL,
    mfg_date TEXT NOT NULL,
    expiry_date TEXT NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id)
  );

  CREATE TABLE IF NOT EXISTS inventory_positions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id TEXT NOT NULL,
    stockist_id TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    avg_daily_sales REAL NOT NULL,
    FOREIGN KEY (batch_id) REFERENCES batches(id),
    FOREIGN KEY (stockist_id) REFERENCES stockists(id)
  );
`);

// Clear existing data
db.exec(`
  DELETE FROM inventory_positions;
  DELETE FROM batches;
  DELETE FROM stockists;
  DELETE FROM products;
`);

// ── Products ──────────────────────────────────────────────────────────────────
const products = [
  { id: 'P001', name: 'Metformin 500mg',       therapy_area: 'Diabetology',        category: 'chronic',   cold_chain: 0, trade_price: 42.50 },
  { id: 'P002', name: 'Insulin Glargine 100U', therapy_area: 'Diabetology',        category: 'biologic',  cold_chain: 1, trade_price: 285.00 },
  { id: 'P003', name: 'Atorvastatin 20mg',     therapy_area: 'Cardiology',         category: 'chronic',   cold_chain: 0, trade_price: 68.00 },
  { id: 'P004', name: 'Amlodipine 5mg',        therapy_area: 'Cardiology',         category: 'chronic',   cold_chain: 0, trade_price: 35.00 },
  { id: 'P005', name: 'Amoxicillin 500mg',     therapy_area: 'Infectious Disease', category: 'acute',     cold_chain: 0, trade_price: 28.00 },
  { id: 'P006', name: 'Azithromycin 500mg',    therapy_area: 'Infectious Disease', category: 'acute',     cold_chain: 0, trade_price: 85.00 },
  { id: 'P007', name: 'Paclitaxel 300mg',      therapy_area: 'Oncology',           category: 'specialty', cold_chain: 1, trade_price: 4200.00 },
  { id: 'P008', name: 'OncoClear 200mg',       therapy_area: 'Oncology',           category: 'specialty', cold_chain: 0, trade_price: 1850.00 },
  { id: 'P009', name: 'Pneumovax 23',          therapy_area: 'Vaccines',           category: 'vaccine',   cold_chain: 1, trade_price: 890.00 },
  { id: 'P010', name: 'Adalimumab 40mg',       therapy_area: 'Rheumatology',       category: 'biologic',  cold_chain: 1, trade_price: 3200.00 },
];

const insertProduct = db.prepare(
  'INSERT INTO products (id, name, therapy_area, category, cold_chain, trade_price) VALUES (?, ?, ?, ?, ?, ?)'
);
for (const p of products) {
  insertProduct.run(p.id, p.name, p.therapy_area, p.category, p.cold_chain, p.trade_price);
}

// ── Stockists ─────────────────────────────────────────────────────────────────
const stockists = [
  { id: 'S001', name: 'Delhi MediCorp',         type: 'super_stockist', region: 'North',     state: 'Delhi',          city: 'New Delhi',  lat: 28.6139, lng: 77.2090, return_rate: 4.2, risk_score: 62 },
  { id: 'S002', name: 'Chandigarh PharmaCo',    type: 'stockist',       region: 'North',     state: 'Punjab',         city: 'Chandigarh', lat: 30.7333, lng: 76.7794, return_rate: 2.1, risk_score: 38 },
  { id: 'S003', name: 'Lucknow MedHub',         type: 'stockist',       region: 'North',     state: 'Uttar Pradesh',  city: 'Lucknow',    lat: 26.8467, lng: 80.9462, return_rate: 5.8, risk_score: 71 },
  { id: 'S004', name: 'Hyderabad DrugMart',     type: 'super_stockist', region: 'South',     state: 'Telangana',      city: 'Hyderabad',  lat: 17.3850, lng: 78.4867, return_rate: 7.4, risk_score: 79 },
  { id: 'S005', name: 'Chennai MedStore',       type: 'stockist',       region: 'South',     state: 'Tamil Nadu',     city: 'Chennai',    lat: 13.0827, lng: 80.2707, return_rate: 3.1, risk_score: 45 },
  { id: 'S006', name: 'Bangalore HealthDist',   type: 'sub_stockist',   region: 'South',     state: 'Karnataka',      city: 'Bangalore',  lat: 12.9716, lng: 77.5946, return_rate: 2.8, risk_score: 41 },
  { id: 'S007', name: 'Kolkata PharmaPoint',    type: 'stockist',       region: 'East',      state: 'West Bengal',    city: 'Kolkata',    lat: 22.5726, lng: 88.3639, return_rate: 6.2, risk_score: 68 },
  { id: 'S008', name: 'Bhubaneswar MedCo',      type: 'sub_stockist',   region: 'East',      state: 'Odisha',         city: 'Bhubaneswar',lat: 20.2961, lng: 85.8245, return_rate: 3.5, risk_score: 47 },
  { id: 'S009', name: 'Gujarat MedStore',       type: 'super_stockist', region: 'West',      state: 'Gujarat',        city: 'Ahmedabad',  lat: 23.0225, lng: 72.5714, return_rate: 4.8, risk_score: 55 },
  { id: 'S010', name: 'Mumbai DrugMart',        type: 'super_stockist', region: 'West',      state: 'Maharashtra',    city: 'Mumbai',     lat: 19.0760, lng: 72.8777, return_rate: 5.1, risk_score: 63 },
  { id: 'S011', name: 'Pune HealthDist',        type: 'stockist',       region: 'West',      state: 'Maharashtra',    city: 'Pune',       lat: 18.5204, lng: 73.8567, return_rate: 3.7, risk_score: 49 },
  { id: 'S012', name: 'Indore MediCorp',        type: 'stockist',       region: 'Central',   state: 'Madhya Pradesh', city: 'Indore',     lat: 22.7196, lng: 75.8577, return_rate: 6.8, risk_score: 74 },
  { id: 'S013', name: 'Bhopal PharmaCo',        type: 'sub_stockist',   region: 'Central',   state: 'Madhya Pradesh', city: 'Bhopal',     lat: 23.2599, lng: 77.4126, return_rate: 2.5, risk_score: 36 },
  { id: 'S014', name: 'Guwahati MedHub',        type: 'stockist',       region: 'Northeast', state: 'Assam',          city: 'Guwahati',   lat: 26.1445, lng: 91.7362, return_rate: 8.1, risk_score: 82 },
  { id: 'S015', name: 'Patna DrugMart',         type: 'sub_stockist',   region: 'Northeast', state: 'Bihar',          city: 'Patna',      lat: 25.5941, lng: 85.1376, return_rate: 5.3, risk_score: 58 },
];

const insertStockist = db.prepare(
  'INSERT INTO stockists (id, name, type, region, state, city, lat, lng, return_rate, risk_score) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
);
for (const s of stockists) {
  insertStockist.run(s.id, s.name, s.type, s.region, s.state, s.city, s.lat, s.lng, s.return_rate, s.risk_score);
}

// ── Batches ───────────────────────────────────────────────────────────────────
// Dates relative to 2026-06-09 (today)
const batches = [
  // CRITICAL (≤30 days)
  { id: 'B001', batch_number: 'MET-2310-042', product_id: 'P001', mfg_date: '2024-10-15', expiry_date: '2026-06-27' }, // 18d
  { id: 'B002', batch_number: 'INS-2401-011', product_id: 'P002', mfg_date: '2025-01-20', expiry_date: '2026-06-19' }, // 10d, cold chain
  { id: 'B003', batch_number: 'ATO-2312-033', product_id: 'P003', mfg_date: '2024-12-10', expiry_date: '2026-07-03' }, // 24d
  { id: 'B004', batch_number: 'ONC-2311-015', product_id: 'P008', mfg_date: '2024-11-05', expiry_date: '2026-06-24' }, // 15d
  { id: 'B005', batch_number: 'PAX-2310-008', product_id: 'P007', mfg_date: '2024-10-01', expiry_date: '2026-06-16' }, // 7d, cold chain
  // WARNING (31–60 days)
  { id: 'B006', batch_number: 'AML-2402-019', product_id: 'P004', mfg_date: '2025-02-15', expiry_date: '2026-07-20' }, // 41d
  { id: 'B007', batch_number: 'AMX-2401-027', product_id: 'P005', mfg_date: '2025-01-10', expiry_date: '2026-08-01' }, // 53d
  { id: 'B008', batch_number: 'AZI-2312-044', product_id: 'P006', mfg_date: '2024-12-20', expiry_date: '2026-07-15' }, // 36d
  { id: 'B009', batch_number: 'PNV-2402-003', product_id: 'P009', mfg_date: '2025-02-01', expiry_date: '2026-07-28' }, // 49d, cold chain
  // WATCH (61–90 days)
  { id: 'B010', batch_number: 'MET-2403-051', product_id: 'P001', mfg_date: '2025-03-15', expiry_date: '2026-08-22' }, // 74d
  { id: 'B011', batch_number: 'ADA-2402-007', product_id: 'P010', mfg_date: '2025-02-20', expiry_date: '2026-08-30' }, // 82d, cold chain
  { id: 'B012', batch_number: 'ATO-2403-022', product_id: 'P003', mfg_date: '2025-03-01', expiry_date: '2026-09-01' }, // 84d
  // HEALTHY (>90 days)
  { id: 'B013', batch_number: 'AML-2404-031', product_id: 'P004', mfg_date: '2025-04-10', expiry_date: '2026-11-15' }, // 159d
  { id: 'B014', batch_number: 'AMX-2404-038', product_id: 'P005', mfg_date: '2025-04-20', expiry_date: '2026-12-01' }, // 175d
  { id: 'B015', batch_number: 'INS-2405-014', product_id: 'P002', mfg_date: '2025-05-01', expiry_date: '2026-10-20' }, // 133d, cold chain
  { id: 'B016', batch_number: 'ONC-2404-022', product_id: 'P008', mfg_date: '2025-04-01', expiry_date: '2027-01-15' }, // ~220d
  { id: 'B017', batch_number: 'MET-2405-062', product_id: 'P001', mfg_date: '2025-05-15', expiry_date: '2027-02-28' }, // ~264d
];

const insertBatch = db.prepare(
  'INSERT INTO batches (id, batch_number, product_id, mfg_date, expiry_date) VALUES (?, ?, ?, ?, ?)'
);
for (const b of batches) {
  insertBatch.run(b.id, b.batch_number, b.product_id, b.mfg_date, b.expiry_date);
}

// ── Inventory Positions (34 total) ────────────────────────────────────────────
const positions = [
  // B001 Metformin 500mg — CRITICAL 18d (4 positions)
  { batch_id: 'B001', stockist_id: 'S001', quantity: 280,  avg_daily_sales: 8.5  },
  { batch_id: 'B001', stockist_id: 'S004', quantity: 420,  avg_daily_sales: 3.2  },
  { batch_id: 'B001', stockist_id: 'S009', quantity: 190,  avg_daily_sales: 12.0 },
  { batch_id: 'B001', stockist_id: 'S012', quantity: 150,  avg_daily_sales: 5.5  },

  // B002 Insulin Glargine — CRITICAL 10d cold chain (2 positions)
  { batch_id: 'B002', stockist_id: 'S002', quantity: 120,  avg_daily_sales: 4.5  },
  { batch_id: 'B002', stockist_id: 'S005', quantity: 85,   avg_daily_sales: 3.8  },

  // B003 Atorvastatin — CRITICAL 24d (3 positions)
  { batch_id: 'B003', stockist_id: 'S001', quantity: 310,  avg_daily_sales: 7.2  },
  { batch_id: 'B003', stockist_id: 'S007', quantity: 240,  avg_daily_sales: 4.8  },
  { batch_id: 'B003', stockist_id: 'S010', quantity: 180,  avg_daily_sales: 6.5  },

  // B004 OncoClear — CRITICAL 15d (2 positions)
  { batch_id: 'B004', stockist_id: 'S004', quantity: 18,   avg_daily_sales: 0.8  },
  { batch_id: 'B004', stockist_id: 'S006', quantity: 12,   avg_daily_sales: 0.5  },

  // B005 Paclitaxel — CRITICAL 7d cold chain (2 positions)
  { batch_id: 'B005', stockist_id: 'S004', quantity: 8,    avg_daily_sales: 0.4  },
  { batch_id: 'B005', stockist_id: 'S010', quantity: 5,    avg_daily_sales: 0.3  },

  // B006 Amlodipine — WARNING 41d (3 positions)
  { batch_id: 'B006', stockist_id: 'S001', quantity: 450,  avg_daily_sales: 15.2 },
  { batch_id: 'B006', stockist_id: 'S003', quantity: 280,  avg_daily_sales: 8.8  },
  { batch_id: 'B006', stockist_id: 'S008', quantity: 165,  avg_daily_sales: 4.5  },

  // B007 Amoxicillin — WARNING 53d (3 positions)
  { batch_id: 'B007', stockist_id: 'S005', quantity: 320,  avg_daily_sales: 18.5 },
  { batch_id: 'B007', stockist_id: 'S011', quantity: 195,  avg_daily_sales: 9.2  },
  { batch_id: 'B007', stockist_id: 'S015', quantity: 140,  avg_daily_sales: 6.8  },

  // B008 Azithromycin — WARNING 36d (2 positions)
  { batch_id: 'B008', stockist_id: 'S003', quantity: 210,  avg_daily_sales: 5.6  },
  { batch_id: 'B008', stockist_id: 'S007', quantity: 185,  avg_daily_sales: 7.1  },

  // B009 Pneumovax — WARNING 49d cold chain (2 positions)
  { batch_id: 'B009', stockist_id: 'S002', quantity: 68,   avg_daily_sales: 1.8  },
  { batch_id: 'B009', stockist_id: 'S006', quantity: 45,   avg_daily_sales: 1.4  },

  // B010 Metformin — WATCH 74d (2 positions)
  { batch_id: 'B010', stockist_id: 'S009', quantity: 380,  avg_daily_sales: 11.5 },
  { batch_id: 'B010', stockist_id: 'S012', quantity: 290,  avg_daily_sales: 8.2  },

  // B011 Adalimumab — WATCH 82d cold chain (2 positions)
  { batch_id: 'B011', stockist_id: 'S005', quantity: 22,   avg_daily_sales: 0.7  },
  { batch_id: 'B011', stockist_id: 'S010', quantity: 14,   avg_daily_sales: 0.5  },

  // B012 Atorvastatin — WATCH 84d (2 positions)
  { batch_id: 'B012', stockist_id: 'S001', quantity: 520,  avg_daily_sales: 7.8  },
  { batch_id: 'B012', stockist_id: 'S008', quantity: 315,  avg_daily_sales: 4.2  },

  // B013 Amlodipine — HEALTHY 159d (1 position)
  { batch_id: 'B013', stockist_id: 'S003', quantity: 640,  avg_daily_sales: 9.5  },

  // B014 Amoxicillin — HEALTHY 175d (1 position)
  { batch_id: 'B014', stockist_id: 'S007', quantity: 510,  avg_daily_sales: 12.8 },

  // B015 Insulin — HEALTHY 133d cold chain (1 position)
  { batch_id: 'B015', stockist_id: 'S002', quantity: 160,  avg_daily_sales: 5.2  },

  // B016 OncoClear — HEALTHY ~220d (1 position)
  { batch_id: 'B016', stockist_id: 'S004', quantity: 45,   avg_daily_sales: 1.5  },

  // B017 Metformin — HEALTHY ~264d (1 position)
  { batch_id: 'B017', stockist_id: 'S009', quantity: 850,  avg_daily_sales: 14.5 },
];

const insertPosition = db.prepare(
  'INSERT INTO inventory_positions (batch_id, stockist_id, quantity, avg_daily_sales) VALUES (?, ?, ?, ?)'
);
for (const p of positions) {
  insertPosition.run(p.batch_id, p.stockist_id, p.quantity, p.avg_daily_sales);
}

db.close();

console.log('✓ Database seeded successfully');
console.log(`  → ${products.length} products`);
console.log(`  → ${stockists.length} stockists`);
console.log(`  → ${batches.length} batches`);
console.log(`  → ${positions.length} inventory positions`);
