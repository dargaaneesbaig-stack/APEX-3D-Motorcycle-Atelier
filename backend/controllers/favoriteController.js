const Database = require('../config/database');

const favoriteController = {
  /**
   * GET /api/favorites
   * List all favorite builds for the logged-in user
   */
  getFavorites(req, res) {
    try {
      const userId = req.user.id;
      const sql = `
        SELECT c.*,
          b.name as model_name,
          b.category as model_category,
          1 as is_favorite
        FROM favorites f
        JOIN customizations c ON f.customization_id = c.id
        LEFT JOIN bikes b ON c.model_slug = b.slug
        WHERE f.user_id = ?
        ORDER BY f.created_at DESC
      `;

      const rows = Database.all(sql, userId);
      const formatted = rows.map(r => ({
        ...r,
        is_favorite: true,
        parts: JSON.parse(r.parts_json || '{}'),
        specs: JSON.parse(r.specs_json || '{}')
      }));

      return res.status(200).json({
        success: true,
        count: formatted.length,
        data: formatted
      });
    } catch (err) {
      console.error('[FavoriteController.getFavorites] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve favorite builds.'
      });
    }
  },

  /**
   * POST /api/favorites/:id
   * Add a build to user's favorites
   */
  addFavorite(req, res) {
    try {
      const userId = req.user.id;
      const customizationId = Number(req.params.id);

      const build = Database.get('SELECT id, name FROM customizations WHERE id = ?', customizationId);
      if (!build) {
        return res.status(404).json({
          success: false,
          message: 'Build not found.'
        });
      }

      // Check if already favorited
      const existing = Database.get(
        'SELECT id FROM favorites WHERE user_id = ? AND customization_id = ?',
        userId,
        customizationId
      );

      if (existing) {
        return res.status(200).json({
          success: true,
          message: 'Build is already marked as a favorite.',
          is_favorite: true
        });
      }

      Database.run(
        'INSERT INTO favorites (user_id, customization_id) VALUES (?, ?)',
        userId,
        customizationId
      );

      return res.status(201).json({
        success: true,
        message: `Build '${build.name}' added to favorites!`,
        is_favorite: true
      });
    } catch (err) {
      console.error('[FavoriteController.addFavorite] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to add build to favorites.'
      });
    }
  },

  /**
   * DELETE /api/favorites/:id
   * Remove build from favorites
   */
  removeFavorite(req, res) {
    try {
      const userId = req.user.id;
      const customizationId = Number(req.params.id);

      Database.run(
        'DELETE FROM favorites WHERE user_id = ? AND customization_id = ?',
        userId,
        customizationId
      );

      return res.status(200).json({
        success: true,
        message: 'Build removed from favorites.',
        is_favorite: false
      });
    } catch (err) {
      console.error('[FavoriteController.removeFavorite] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to remove favorite.'
      });
    }
  }
};

module.exports = favoriteController;
