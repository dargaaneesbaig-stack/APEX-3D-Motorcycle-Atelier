const Database = require('../config/database');

const customizationController = {
  /**
   * GET /api/customizations
   * Returns list of saved motorcycle builds for the logged-in user
   */
  getCustomizations(req, res) {
    try {
      const userId = req.user.id;
      const sql = `
        SELECT c.*,
          b.name as model_name,
          b.category as model_category,
          CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END as is_favorite
        FROM customizations c
        LEFT JOIN bikes b ON c.model_slug = b.slug
        LEFT JOIN favorites f ON f.customization_id = c.id AND f.user_id = ?
        WHERE c.user_id = ?
        ORDER BY c.updated_at DESC
      `;

      const rows = Database.all(sql, userId, userId);
      const formatted = rows.map(r => ({
        ...r,
        is_favorite: Boolean(r.is_favorite),
        parts: JSON.parse(r.parts_json || '{}'),
        specs: JSON.parse(r.specs_json || '{}')
      }));

      return res.status(200).json({
        success: true,
        count: formatted.length,
        data: formatted
      });
    } catch (err) {
      console.error('[CustomizationController.getCustomizations] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve saved builds.'
      });
    }
  },

  /**
   * GET /api/customizations/:id
   * Get single saved motorcycle build by ID
   */
  getCustomizationById(req, res) {
    try {
      const userId = req.user.id;
      const id = Number(req.params.id);

      const sql = `
        SELECT c.*,
          b.name as model_name,
          b.category as model_category,
          CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END as is_favorite
        FROM customizations c
        LEFT JOIN bikes b ON c.model_slug = b.slug
        LEFT JOIN favorites f ON f.customization_id = c.id AND f.user_id = ?
        WHERE c.id = ?
      `;

      const item = Database.get(sql, userId, id);
      if (!item) {
        return res.status(404).json({
          success: false,
          message: 'Saved build not found.'
        });
      }

      // Security check: Must belong to requesting user or user must be admin
      if (item.user_id !== userId && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You do not have permission to view this build.'
        });
      }

      return res.status(200).json({
        success: true,
        data: {
          ...item,
          is_favorite: Boolean(item.is_favorite),
          parts: JSON.parse(item.parts_json || '{}'),
          specs: JSON.parse(item.specs_json || '{}')
        }
      });
    } catch (err) {
      console.error('[CustomizationController.getCustomizationById] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve build details.'
      });
    }
  },

  /**
   * POST /api/customizations
   * Save a new motorcycle build configuration
   */
  createCustomization(req, res) {
    try {
      const userId = req.user.id;
      const {
        name,
        model_slug,
        color,
        finish,
        tank_shape,
        seat_style,
        front_mudguard,
        rear_mudguard,
        tyre_profile,
        wheel_style,
        headlight_style,
        exhaust_style,
        parts,
        specs,
        notes
      } = req.body || {};

      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a name for your custom build.'
        });
      }

      const cleanSlug = (model_slug || 'superbike').toLowerCase();
      const partsStr = typeof parts === 'object' ? JSON.stringify(parts) : (parts || '{}');
      const specsStr = typeof specs === 'object' ? JSON.stringify(specs) : (specs || '{}');

      const sql = `
        INSERT INTO customizations (
          user_id, name, model_slug, color, finish,
          tank_shape, seat_style, front_mudguard, rear_mudguard,
          tyre_profile, wheel_style, headlight_style, exhaust_style,
          parts_json, specs_json, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const result = Database.run(
        sql,
        userId,
        name.trim(),
        cleanSlug,
        color || '#ff1e27',
        finish || 'gloss',
        tank_shape || 'superbike',
        seat_style || 'split_sport',
        front_mudguard || 'sport',
        rear_mudguard || 'hugger',
        tyre_profile || 'track',
        wheel_style || 'forged_y',
        headlight_style || 'twin_eye',
        exhaust_style || 'akrapovic',
        partsStr,
        specsStr,
        notes || ''
      );

      const newId = Number(result.lastInsertRowid);
      const saved = Database.get('SELECT * FROM customizations WHERE id = ?', newId);

      return res.status(201).json({
        success: true,
        message: `Build '${name.trim()}' saved to your garage!`,
        data: {
          ...saved,
          is_favorite: false,
          parts: JSON.parse(saved.parts_json || '{}'),
          specs: JSON.parse(saved.specs_json || '{}')
        }
      });
    } catch (err) {
      console.error('[CustomizationController.createCustomization] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to save motorcycle customization.'
      });
    }
  },

  /**
   * PUT /api/customizations/:id
   * Update an existing motorcycle build (ownership verified)
   */
  updateCustomization(req, res) {
    try {
      const userId = req.user.id;
      const id = Number(req.params.id);

      const existing = Database.get('SELECT * FROM customizations WHERE id = ?', id);
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Build not found.'
        });
      }

      if (existing.user_id !== userId && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only modify your own builds.'
        });
      }

      const {
        name,
        model_slug,
        color,
        finish,
        tank_shape,
        seat_style,
        front_mudguard,
        rear_mudguard,
        tyre_profile,
        wheel_style,
        headlight_style,
        exhaust_style,
        parts,
        specs,
        notes
      } = req.body || {};

      const partsStr = parts !== undefined
        ? (typeof parts === 'object' ? JSON.stringify(parts) : parts)
        : existing.parts_json;

      const specsStr = specs !== undefined
        ? (typeof specs === 'object' ? JSON.stringify(specs) : specs)
        : existing.specs_json;

      const sql = `
        UPDATE customizations SET
          name = COALESCE(?, name),
          model_slug = COALESCE(?, model_slug),
          color = COALESCE(?, color),
          finish = COALESCE(?, finish),
          tank_shape = COALESCE(?, tank_shape),
          seat_style = COALESCE(?, seat_style),
          front_mudguard = COALESCE(?, front_mudguard),
          rear_mudguard = COALESCE(?, rear_mudguard),
          tyre_profile = COALESCE(?, tyre_profile),
          wheel_style = COALESCE(?, wheel_style),
          headlight_style = COALESCE(?, headlight_style),
          exhaust_style = COALESCE(?, exhaust_style),
          parts_json = COALESCE(?, parts_json),
          specs_json = COALESCE(?, specs_json),
          notes = COALESCE(?, notes),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `;

      Database.run(
        sql,
        name ? name.trim() : null,
        model_slug ? model_slug.toLowerCase() : null,
        color,
        finish,
        tank_shape,
        seat_style,
        front_mudguard,
        rear_mudguard,
        tyre_profile,
        wheel_style,
        headlight_style,
        exhaust_style,
        partsStr,
        specsStr,
        notes,
        id
      );

      const updated = Database.get('SELECT * FROM customizations WHERE id = ?', id);

      return res.status(200).json({
        success: true,
        message: 'Build updated successfully.',
        data: {
          ...updated,
          parts: JSON.parse(updated.parts_json || '{}'),
          specs: JSON.parse(updated.specs_json || '{}')
        }
      });
    } catch (err) {
      console.error('[CustomizationController.updateCustomization] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to update build.'
      });
    }
  },

  /**
   * DELETE /api/customizations/:id
   * Delete build configuration (ownership verified)
   */
  deleteCustomization(req, res) {
    try {
      const userId = req.user.id;
      const id = Number(req.params.id);

      const existing = Database.get('SELECT * FROM customizations WHERE id = ?', id);
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Build not found.'
        });
      }

      if (existing.user_id !== userId && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only delete your own builds.'
        });
      }

      Database.run('DELETE FROM customizations WHERE id = ?', id);

      return res.status(200).json({
        success: true,
        message: `Build '${existing.name}' has been deleted.`
      });
    } catch (err) {
      console.error('[CustomizationController.deleteCustomization] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete build.'
      });
    }
  },

  /**
   * POST /api/customizations/:id/duplicate
   * Clones an existing build as a new copy
   */
  duplicateCustomization(req, res) {
    try {
      const userId = req.user.id;
      const id = Number(req.params.id);

      const existing = Database.get('SELECT * FROM customizations WHERE id = ?', id);
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Original build not found.'
        });
      }

      const copyName = `${existing.name} (Copy)`;

      const sql = `
        INSERT INTO customizations (
          user_id, name, model_slug, color, finish,
          tank_shape, seat_style, front_mudguard, rear_mudguard,
          tyre_profile, wheel_style, headlight_style, exhaust_style,
          parts_json, specs_json, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const result = Database.run(
        sql,
        userId,
        copyName,
        existing.model_slug,
        existing.color,
        existing.finish,
        existing.tank_shape,
        existing.seat_style,
        existing.front_mudguard,
        existing.rear_mudguard,
        existing.tyre_profile,
        existing.wheel_style,
        existing.headlight_style,
        existing.exhaust_style,
        existing.parts_json,
        existing.specs_json,
        existing.notes
      );

      const newId = Number(result.lastInsertRowid);
      const cloned = Database.get('SELECT * FROM customizations WHERE id = ?', newId);

      return res.status(201).json({
        success: true,
        message: `Build duplicated as '${copyName}'!`,
        data: {
          ...cloned,
          is_favorite: false,
          parts: JSON.parse(cloned.parts_json || '{}'),
          specs: JSON.parse(cloned.specs_json || '{}')
        }
      });
    } catch (err) {
      console.error('[CustomizationController.duplicateCustomization] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to duplicate build.'
      });
    }
  }
};

module.exports = customizationController;
