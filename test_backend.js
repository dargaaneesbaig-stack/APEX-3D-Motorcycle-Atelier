const path = require('path');
const Database = require('./backend/config/database');
const { hashPassword, verifyPassword, generateToken, verifyToken } = require('./backend/utils/auth');

console.log('>>> [TEST] Running APEX Backend Verification Suite...');

// 1. Initialize Tables
Database.initTables();

// 2. Check Seeded Bikes
const bikes = Database.all('SELECT * FROM bikes');
console.log(`[TEST] Seeded Bikes: ${bikes.length} models found.`);
if (bikes.length < 4) throw new Error('Expected at least 4 default motorcycle models');

// 3. Test Password Hashing & Verification
const testPass = 'Superbike2026!';
const hashed = hashPassword(testPass);
const isValid = verifyPassword(testPass, hashed);
const isInvalid = verifyPassword('WrongPassword', hashed);
console.log('[TEST] Password Hashing:', isValid ? 'PASS' : 'FAIL', !isInvalid ? 'PASS' : 'FAIL');
if (!isValid || isInvalid) throw new Error('Password verification failed');

// 4. Test JWT Generation & Verification
const payload = { id: 99, email: 'rider@apex.atelier', role: 'user' };
const token = generateToken(payload);
const decoded = verifyToken(token);
console.log('[TEST] JWT Token:', decoded && decoded.id === 99 ? 'PASS' : 'FAIL');
if (!decoded || decoded.id !== 99) throw new Error('JWT verification failed');

// 5. Test User Registration in DB
const testEmail = `test_${Date.now()}@example.com`;
const userResult = Database.run(
  'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
  'Apex Test Rider',
  testEmail,
  hashed,
  'user'
);
const testUserId = Number(userResult.lastInsertRowid);
console.log(`[TEST] User created with ID: ${testUserId}`);

// 6. Test Customization CRUD
const partsMock = {
  fuelTank: { visible: true, shape: 'superbike' },
  riderSeat: { visible: true, style: 'split_sport' }
};
const specsMock = { hp: 221, topSpeed: 320 };

const customResult = Database.run(
  `INSERT INTO customizations (
    user_id, name, model_slug, color, finish,
    tank_shape, seat_style, front_mudguard, rear_mudguard,
    tyre_profile, wheel_style, headlight_style, exhaust_style,
    parts_json, specs_json, notes
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  testUserId,
  'Project HyperSport 01',
  'superbike',
  '#ff1e27',
  'gloss',
  'superbike',
  'split_sport',
  'sport',
  'hugger',
  'track',
  'forged_y',
  'twin_eye',
  'akrapovic',
  JSON.stringify(partsMock),
  JSON.stringify(specsMock),
  'First test build'
);
const customId = Number(customResult.lastInsertRowid);
console.log(`[TEST] Customization saved with ID: ${customId}`);

// 7. Test Favorite Toggle
Database.run('INSERT INTO favorites (user_id, customization_id) VALUES (?, ?)', testUserId, customId);
const favCount = Database.get('SELECT COUNT(*) as c FROM favorites WHERE user_id = ?', testUserId).c;
console.log(`[TEST] Favorites count: ${favCount}`);
if (favCount !== 1) throw new Error('Favorite insert failed');

// 8. Clean up test records
Database.run('DELETE FROM users WHERE id = ?', testUserId);
console.log('[TEST] Cleaned up test user and cascading data.');

console.log('>>> [TEST] ALL BACKEND SUITE TESTS PASSED 100%! <<<');
