const express = require('express');
const router = express.Router();
const customizationController = require('../controllers/customizationController');
const { authenticateToken } = require('../middleware/authMiddleware');

// All customization routes require user authentication
router.use(authenticateToken);

// GET /api/customizations - List user's builds
router.get('/', customizationController.getCustomizations);

// GET /api/customizations/:id - Get specific build
router.get('/:id', customizationController.getCustomizationById);

// POST /api/customizations - Save new build
router.post('/', customizationController.createCustomization);

// PUT /api/customizations/:id - Update build
router.put('/:id', customizationController.updateCustomization);

// DELETE /api/customizations/:id - Delete build
router.delete('/:id', customizationController.deleteCustomization);

// POST /api/customizations/:id/duplicate - Duplicate build
router.post('/:id/duplicate', customizationController.duplicateCustomization);

module.exports = router;
