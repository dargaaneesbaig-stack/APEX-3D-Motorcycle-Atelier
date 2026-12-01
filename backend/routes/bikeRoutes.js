const express = require('express');
const router = express.Router();
const bikeController = require('../controllers/bikeController');
const { authenticateToken, adminOnly } = require('../middleware/authMiddleware');

// Public endpoints
// GET /api/bikes
router.get('/', bikeController.getAllBikes);

// GET /api/bikes/:id (id or slug)
router.get('/:id', bikeController.getBikeById);

// Admin-only endpoints
// POST /api/bikes
router.post('/', authenticateToken, adminOnly, bikeController.createBike);

// PUT /api/bikes/:id
router.put('/:id', authenticateToken, adminOnly, bikeController.updateBike);

// DELETE /api/bikes/:id
router.delete('/:id', authenticateToken, adminOnly, bikeController.deleteBike);

module.exports = router;
