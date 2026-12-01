const express = require('express');
const router = express.Router();
const favoriteController = require('../controllers/favoriteController');
const { authenticateToken } = require('../middleware/authMiddleware');

// All favorite routes require authentication
router.use(authenticateToken);

// GET /api/favorites - List user's favorites
router.get('/', favoriteController.getFavorites);

// POST /api/favorites/:id - Mark as favorite
router.post('/:id', favoriteController.addFavorite);

// DELETE /api/favorites/:id - Remove from favorites
router.delete('/:id', favoriteController.removeFavorite);

module.exports = router;
