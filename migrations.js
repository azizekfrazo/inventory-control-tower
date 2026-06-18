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
  `);

  const configs = [
    ['chronic', 45, 7], ['acute', 21, 5], ['specialty', 30, 5],
    ['vaccine', 14, 3], ['biologic', 21, 5]
  ];
  const ins = db.prepare('INSERT OR IGNORE INTO replenishment_config (category, target_doh, safety_stock_days) VALUES (?, ?, ?)');
  for (const [c, t, s] of configs) ins.run(c, t, s);

  console.log('✓ Migrations complete');
}

module.exports = { runMigrations };
