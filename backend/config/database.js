const path = require('path');
const fs = require('fs');

// Ensure database directory exists
const DB_DIR = path.join(__dirname, '..', 'database');
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const DB_PATH = path.join(DB_DIR, 'apex.sqlite');

// Initialize SQLite database using Node.js 22+ built-in node:sqlite (DatabaseSync)
// with fallback compatibility
let db;
try {
  const { DatabaseSync } = require('node:sqlite');
  db = new DatabaseSync(DB_PATH);
  // Enable foreign keys and WAL mode for high performance
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  console.log(`[DB] Connected to SQLite database at: ${DB_PATH}`);
} catch (err) {
  console.error('[DB] Failed to load node:sqlite. Ensure Node.js v22+ is used.', err);
  throw err;
}

// Database wrapper providing clean helper methods
const Database = {
  raw: db,

  exec(sql) {
    return db.exec(sql);
  },

  run(sql, ...params) {
    const stmt = db.prepare(sql);
    return stmt.run(...params);
  },

  get(sql, ...params) {
    const stmt = db.prepare(sql);
    return stmt.get(...params);
  },

  all(sql, ...params) {
    const stmt = db.prepare(sql);
    return stmt.all(...params);
  },

  initTables() {
    console.log('[DB] Initializing database tables...');

    // 1. Users Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Motorcycle Model Categories Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS bikes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        engine_config TEXT NOT NULL,
        description TEXT,
        default_color TEXT DEFAULT '#ff1e27',
        default_tank TEXT DEFAULT 'superbike',
        seat_type TEXT DEFAULT 'split_sport',
        tyre_type TEXT DEFAULT 'track',
        exhaust_type TEXT DEFAULT 'akrapovic',
        specs_json TEXT NOT NULL,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. User Customization Builds Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS customizations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        model_slug TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#ff1e27',
        finish TEXT NOT NULL DEFAULT 'gloss',
        tank_shape TEXT DEFAULT 'superbike',
        seat_style TEXT DEFAULT 'split_sport',
        front_mudguard TEXT DEFAULT 'sport',
        rear_mudguard TEXT DEFAULT 'hugger',
        tyre_profile TEXT DEFAULT 'track',
        wheel_style TEXT DEFAULT 'forged_y',
        headlight_style TEXT DEFAULT 'twin_eye',
        exhaust_style TEXT DEFAULT 'akrapovic',
        parts_json TEXT NOT NULL,
        specs_json TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (model_slug) REFERENCES bikes(slug) ON UPDATE CASCADE
      );
    `);

    // 4. Favorites Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS favorites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        customization_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, customization_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (customization_id) REFERENCES customizations(id) ON DELETE CASCADE
      );
    `);

    console.log('[DB] Tables verified successfully.');
    this.seedDefaults();
  },

  seedDefaults() {
    // Check if bikes table is seeded
    const countBikes = db.prepare('SELECT COUNT(*) as count FROM bikes;').get();
    if (countBikes.count === 0) {
      console.log('[DB] Seeding default motorcycle models...');
      const insertBike = db.prepare(`
        INSERT INTO bikes (slug, name, category, engine_config, description, default_color, default_tank, seat_type, tyre_type, exhaust_type, specs_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const defaultBikes = [
        {
          slug: 'classic',
          name: 'Apex Classic 650',
          category: 'Classic / Royal Enfield Inspired',
          engine_config: '648cc Parallel-Twin Air/Oil Cooled, 4-Valve SOHC',
          description: 'Timeless retro roadster featuring teardrop tank, round headlamp, laced wire spoke wheels, upright ergonomics, and twin chrome pea-shooter exhausts.',
          default_color: '#1a1a1a',
          default_tank: 'classic_tear',
          seat_type: 'classic_flat',
          tyre_type: 'vintage',
          exhaust_type: 'chrome_classic',
          specs_json: JSON.stringify({ hp: 47, torque: 52, topSpeed: 165, weight: 202, cd: 0.44 })
        },
        {
          slug: 'racing',
          name: 'Apex Corse GP-1',
          category: 'Racing Motorcycle',
          engine_config: '998cc 16V V4 Desmodromic Track-Tuned, 15,200 RPM',
          description: 'Purebred circuit weapon fitted with high-downforce aerodynamic winglets, ram-air scoops, race belly pan, CNC clip-ons, and full titanium under-tail exhaust.',
          default_color: '#ff1e27',
          default_tank: 'race_narrow',
          seat_type: 'monoposto',
          tyre_type: 'slick',
          exhaust_type: 'sc_project',
          specs_json: JSON.stringify({ hp: 218, torque: 118, topSpeed: 335, weight: 168, cd: 0.28 })
        },
        {
          slug: 'adventure',
          name: 'Apex Terra Dakar 1200',
          category: 'Adventure / Touring',
          engine_config: '1,198cc Boxer Twin, Liquid Cooled with ShiftCam',
          description: 'Long-haul globe-trotter with high-clearance front beak, tall touring windshield, crash bars, aluminum pannier mounts, and heavy-duty knobby all-terrain tyres.',
          default_color: '#2a52be',
          default_tank: 'touring_enduro',
          seat_type: 'dual_stepped',
          tyre_type: 'knobby',
          exhaust_type: 'high_mount',
          specs_json: JSON.stringify({ hp: 136, torque: 143, topSpeed: 215, weight: 242, cd: 0.41 })
        },
        {
          slug: 'superbike',
          name: 'Apex V4R Superleggera',
          category: 'Superbike',
          engine_config: '1,103cc Stradale V4 90°, Counter-Rotating Crankshaft',
          description: 'The pinnacle of road-legal hyperbikes. Full carbon fiber bodywork, twin-eye LED projectors, active aero biplane wings, trellis subframe, and titanium Akrapovič exhaust.',
          default_color: '#ff1e27',
          default_tank: 'superbike',
          seat_type: 'split_sport',
          tyre_type: 'track',
          exhaust_type: 'akrapovic',
          specs_json: JSON.stringify({ hp: 221, torque: 124, topSpeed: 320, weight: 172, cd: 0.31 })
        }
      ];

      for (const b of defaultBikes) {
        insertBike.run(
          b.slug,
          b.name,
          b.category,
          b.engine_config,
          b.description,
          b.default_color,
          b.default_tank,
          b.seat_type,
          b.tyre_type,
          b.exhaust_type,
          b.specs_json
        );
      }
      console.log(`[DB] Seeded ${defaultBikes.length} motorcycle models.`);
    }

    // Check if default admin exists
    const adminCheck = db.prepare("SELECT id FROM users WHERE email = 'admin@apex.atelier';").get();
    if (!adminCheck) {
      console.log('[DB] Seeding default administrator account...');
      const { hashPassword } = require('../utils/auth');
      const adminPassHash = hashPassword('ApexAdmin2026!');
      db.prepare(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ('Apex Atelier Admin', 'admin@apex.atelier', ?, 'admin')
      `).run(adminPassHash);
      console.log('[DB] Default admin created: admin@apex.atelier / ApexAdmin2026!');
    }
  }
};

module.exports = Database;
