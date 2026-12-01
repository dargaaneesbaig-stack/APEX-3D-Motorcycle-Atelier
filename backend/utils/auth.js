const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET || 'apex-superbike-jwt-secret-key-atelier-v6-2026';
const JWT_EXPIRES_IN_SECONDS = 7 * 24 * 60 * 60; // 7 days

// Helper for Base64URL encoding/decoding (RFC 7519)
function base64UrlEncode(str) {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) {
    str += '=';
  }
  return Buffer.from(str, 'base64').toString('utf8');
}

/**
 * Hash password securely
 */
function hashPassword(password) {
  try {
    const bcrypt = require('bcryptjs');
    return bcrypt.hashSync(password, 10);
  } catch {
    // Standard cryptographically secure PBKDF2 hashing fallback
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    return `pbkdf2$${salt}$${hash}`;
  }
}

/**
 * Verify password against stored hash
 */
function verifyPassword(password, storedHash) {
  if (!storedHash || !password) return false;

  if (storedHash.startsWith('pbkdf2$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const salt = parts[1];
    const originalHash = parts[2];
    const testHash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    return crypto.timingSafeEqual(Buffer.from(testHash, 'hex'), Buffer.from(originalHash, 'hex'));
  }

  try {
    const bcrypt = require('bcryptjs');
    return bcrypt.compareSync(password, storedHash);
  } catch {
    // If bcrypt wasn't available when checked, attempt PBKDF2
    return false;
  }
}

/**
 * Generate standard RFC 7519 JWT Token
 */
function generateToken(payload) {
  try {
    const jwt = require('jsonwebtoken');
    return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
  } catch {
    const header = {
      alg: 'HS256',
      typ: 'JWT'
    };

    const exp = Math.floor(Date.now() / 1000) + JWT_EXPIRES_IN_SECONDS;
    const fullPayload = {
      ...payload,
      iat: Math.floor(Date.now() / 1000),
      exp
    };

    const encHeader = base64UrlEncode(JSON.stringify(header));
    const encPayload = base64UrlEncode(JSON.stringify(fullPayload));
    const signature = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${encHeader}.${encPayload}`)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    return `${encHeader}.${encPayload}.${signature}`;
  }
}

/**
 * Verify and decode JWT Token
 */
function verifyToken(token) {
  if (!token) return null;

  try {
    const jwt = require('jsonwebtoken');
    return jwt.verify(token, JWT_SECRET);
  } catch {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [encHeader, encPayload, signature] = parts;
    const expectedSig = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${encHeader}.${encPayload}`)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
      return null;
    }

    try {
      const payload = JSON.parse(base64UrlDecode(encPayload));
      const now = Math.floor(Date.now() / 1000);
      if (payload.exp && payload.exp < now) {
        return null; // Expired
      }
      return payload;
    } catch {
      return null;
    }
  }
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken,
  JWT_SECRET
};
