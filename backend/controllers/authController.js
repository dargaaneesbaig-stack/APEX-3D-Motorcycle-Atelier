const Database = require('../config/database');
const { hashPassword, verifyPassword, generateToken } = require('../utils/auth');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const authController = {
  /**
   * POST /api/auth/register
   * Registers a new user account
   */
  register(req, res) {
    try {
      const { name, email, password } = req.body || {};

      // Input Validation
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Full name is required and must be at least 2 characters.'
        });
      }

      if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        return res.status(400).json({
          success: false,
          message: 'A valid email address is required.'
        });
      }

      if (!password || typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 6 characters in length.'
        });
      }

      const cleanEmail = email.trim().toLowerCase();
      const cleanName = name.trim();

      // Check for duplicate account
      const existingUser = Database.get('SELECT id FROM users WHERE email = ?', cleanEmail);
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email address already exists. Please log in.'
        });
      }

      // Hash password & save
      const passwordHash = hashPassword(password);
      const result = Database.run(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        cleanName,
        cleanEmail,
        passwordHash,
        'user'
      );

      const userId = Number(result.lastInsertRowid);
      const token = generateToken({ id: userId, email: cleanEmail, role: 'user' });

      return res.status(201).json({
        success: true,
        message: 'Account created successfully. Welcome to APEX Atelier!',
        token,
        user: {
          id: userId,
          name: cleanName,
          email: cleanEmail,
          role: 'user'
        }
      });
    } catch (err) {
      console.error('[AuthController.register] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'An unexpected server error occurred during registration.'
      });
    }
  },

  /**
   * POST /api/auth/login
   * Authenticates user and returns JWT token
   */
  login(req, res) {
    try {
      const { email, password } = req.body || {};

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: 'Please provide both email and password.'
        });
      }

      const cleanEmail = email.trim().toLowerCase();
      const user = Database.get('SELECT id, name, email, password_hash, role FROM users WHERE email = ?', cleanEmail);

      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password.'
        });
      }

      const isMatch = verifyPassword(password, user.password_hash);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password.'
        });
      }

      const token = generateToken({ id: user.id, email: user.email, role: user.role });

      return res.status(200).json({
        success: true,
        message: 'Authenticated successfully.',
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role
        }
      });
    } catch (err) {
      console.error('[AuthController.login] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'An unexpected server error occurred during login.'
      });
    }
  },

  /**
   * GET /api/auth/profile
   * Returns current authenticated user's profile and atelier stats
   */
  getProfile(req, res) {
    try {
      const userId = req.user.id;

      // Fetch build and favorite counts
      const buildsCount = Database.get('SELECT COUNT(*) as count FROM customizations WHERE user_id = ?', userId)?.count || 0;
      const favoritesCount = Database.get('SELECT COUNT(*) as count FROM favorites WHERE user_id = ?', userId)?.count || 0;

      return res.status(200).json({
        success: true,
        user: {
          id: req.user.id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
          created_at: req.user.created_at,
          stats: {
            savedBuilds: buildsCount,
            favorites: favoritesCount
          }
        }
      });
    } catch (err) {
      console.error('[AuthController.getProfile] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve user profile.'
      });
    }
  }
};

module.exports = authController;
