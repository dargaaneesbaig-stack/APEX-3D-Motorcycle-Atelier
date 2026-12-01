const { verifyToken } = require('../utils/auth');
const Database = require('../config/database');

/**
 * Authentication Middleware: Verifies JWT token and attaches user to req
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No authorization header provided.'
    });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    return res.status(401).json({
      success: false,
      message: 'Invalid authorization format. Format must be: Bearer <token>'
    });
  }

  const token = parts[1];
  const decoded = verifyToken(token);

  if (!decoded || !decoded.id) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token. Please log in again.'
    });
  }

  // Look up user in database
  const user = Database.get('SELECT id, name, email, role, created_at FROM users WHERE id = ?', decoded.id);
  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'User account associated with this token no longer exists.'
    });
  }

  req.user = user;
  next();
}

/**
 * Optional Authentication: Attaches user if valid token exists, otherwise proceeds as guest
 */
function optionalAuth(req, res, next) {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  if (authHeader) {
    const parts = authHeader.split(' ');
    if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
      const decoded = verifyToken(parts[1]);
      if (decoded && decoded.id) {
        const user = Database.get('SELECT id, name, email, role, created_at FROM users WHERE id = ?', decoded.id);
        if (user) {
          req.user = user;
        }
      }
    }
  }
  next();
}

/**
 * Admin Authorization Middleware: Ensures authenticated user has 'admin' role
 */
function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden. Administrator privileges required.'
    });
  }
  next();
}

module.exports = {
  authenticateToken,
  optionalAuth,
  adminOnly
};
