const db = require('./db');

function runMigrations() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS transfer_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id TEXT NOT NULL,
      from_stockist_id TEXT NOT NULL,
      to_stockist_id TEXT NOT NULL,
      recommended_qty INTEGER NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now')),
      actioned_at TEXT
    );

    CREATE TABLE IF NOT EXISTS write_off_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id TEXT NOT NULL,
      stockist_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      trade_price REAL NOT NULL,
      write_off_value REAL NOT NULL,
      write_off_date TEXT NOT NULL,
      region TEXT,
      therapy_area TEXT,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS replenishment_config (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT UNIQUE,
      target_doh INTEGER,
      safety_stock_days INTEGER
    );

    CREATE TABLE IF NOT EXISTS alert_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      role TEXT NOT NULL,
      territory TEXT,
      whatsapp INTEGER DEFAULT 1,
      sms_fallback INTEGER DEFAULT 0,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS alert_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_user_id INTEGER,
      message_type TEXT,
      recipient_phone TEXT,
      batch_ids TEXT,
      stockist_ids TEXT,
      message_body TEXT,
      status TEXT,
      sent_at TEXT DEFAULT (datetime('now')),
      acknowledged_at TEXT,
      provider_message_id TEXT
    );

    CREATE TABLE IF NOT EXISTS digest_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL,
      region TEXT,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS digest_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sent_at TEXT DEFAULT (datetime('now')),
      recipient_count INTEGER,
      subject TEXT,
      status TEXT,
      error_msg TEXT
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id      TEXT    NOT NULL,
      stockist_id   TEXT,
      task_type     TEXT    NOT NULL,
      assignee_id   INTEGER,
      due_date      DATE,
      notes         TEXT,
      status        TEXT    DEFAULT 'pending',
      created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS distribution_centers (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      name      TEXT    NOT NULL,
      city      TEXT    NOT NULL,
      state     TEXT    NOT NULL,
      latitude  REAL    NOT NULL,
      longitude REAL    NOT NULL,
      region    TEXT    NOT NULL
    );
  `);

  const configs = [
    ['chronic', 45, 7], ['acute', 21, 5], ['specialty', 30, 5],
    ['vaccine', 14, 3], ['biologic', 21, 5]
  ];
  const ins = db.prepare('INSERT OR IGNORE INTO replenishment_config (category, target_doh, safety_stock_days) VALUES (?, ?, ?)');
  for (const [c, t, s] of configs) ins.run(c, t, s);

  // Torrent Pharmaceuticals product rebrand (renames pre-existing seeded rows in-place)
  const rename = db.prepare("UPDATE products SET name = ? WHERE name LIKE ?");
  rename.run('Storvas 20mg',        '%Atorvastatin%');
  rename.run('Oncotaxel 300mg',     '%Paclitaxel%');
  rename.run('Insuman Basal 100U',  '%Insulin Glargine%');
  rename.run('Gluconorm-G 500mg',   '%Metformin%');
  rename.run('Amoxyclav 500mg',     '%Amoxicillin%');
  rename.run('Azibact 500mg',       '%Azithromycin%');
  rename.run('Amloz 5mg',           '%Amlodipine%');

  // Torrent Distribution Centers
  if (db.prepare('SELECT COUNT(*) as c FROM distribution_centers').get().c === 0) {
    const dcIns = db.prepare(
      'INSERT INTO distribution_centers (name, city, state, latitude, longitude, region) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const dcs = [
      ['Torrent DC Ahmedabad', 'Ahmedabad', 'Gujarat',       23.0225,  72.5714, 'West'],
      ['Torrent DC Mumbai',    'Mumbai',    'Maharashtra',   19.0760,  72.8777, 'West'],
      ['Torrent DC Delhi',     'New Delhi', 'Delhi',         28.6139,  77.2090, 'North'],
      ['Torrent DC Bangalore', 'Bangalore', 'Karnataka',     12.9716,  77.5946, 'South'],
      ['Torrent DC Kolkata',   'Kolkata',   'West Bengal',   22.5726,  88.3639, 'East'],
      ['Torrent DC Hyderabad', 'Hyderabad', 'Telangana',     17.3850,  78.4867, 'South'],
      ['Torrent DC Chennai',   'Chennai',   'Tamil Nadu',    13.0827,  80.2707, 'South'],
      ['Torrent DC Lucknow',   'Lucknow',   'Uttar Pradesh', 26.8467,  80.9462, 'North'],
    ];
    for (const dc of dcs) dcIns.run(...dc);
  }

  // Task assignee emails: add `email` column to alert_users for email notifications
  const alertUserCols = db.prepare("PRAGMA table_info(alert_users)").all().map(c => c.name);
  if (!alertUserCols.includes('email')) {
    db.exec('ALTER TABLE alert_users ADD COLUMN email TEXT');
  }
  const emailMap = {
    'Rahul Sharma': 'rahul.sharma@torrentpharma.com',
    'Priya Nair':   'priya.nair@torrentpharma.com',
    'Vikram Patel': 'vikram.patel@torrentpharma.com',
  };
  const emailUpdate = db.prepare('UPDATE alert_users SET email = ? WHERE name = ? AND (email IS NULL OR email = ?)');
  for (const [name, email] of Object.entries(emailMap)) emailUpdate.run(email, name, '');

  // Geo drill-down: add `town` column to stockists (state/city/lat/lng already present)
  const stockistCols = db.prepare("PRAGMA table_info(stockists)").all().map(c => c.name);
  if (!stockistCols.includes('town')) {
    db.exec('ALTER TABLE stockists ADD COLUMN town TEXT');
  }
  const townMap = {
    'Guwahati MedHub':      'Paltan Bazar',
    'Hyderabad DrugMart':   'Secunderabad',
    'Indore MediCorp':      'Vijay Nagar',
    'Lucknow MedHub':       'Hazratganj',
    'Kolkata PharmaPoint':  'Behala',
    'Mumbai DrugMart':      'Andheri West',
    'Delhi MediCorp':       'Connaught Place',
    'Patna DrugMart':       'Boring Road',
    'Gujarat MedStore':     'Navrangpura',
    'Chandigarh PharmaCo':  'Sector 17',
    'Chennai MedStore':     'T. Nagar',
    'Bangalore HealthDist': 'Koramangala',
    'Bhubaneswar MedCo':    'Saheed Nagar',
    'Pune HealthDist':      'Shivaji Nagar',
    'Bhopal PharmaCo':      'MP Nagar',
  };
  const townUpdate = db.prepare('UPDATE stockists SET town = ? WHERE name = ? AND (town IS NULL OR town = ?)');
  for (const [name, town] of Object.entries(townMap)) townUpdate.run(town, name, '');

  console.log('✓ Migrations complete');
}

module.exports = { runMigrations };
