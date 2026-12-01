const Database = require('../config/database');

const bikeController = {
  /**
   * GET /api/bikes
   * Returns list of all active motorcycle models
   */
  getAllBikes(req, res) {
    try {
      const bikes = Database.all('SELECT * FROM bikes WHERE is_active = 1 ORDER BY id ASC');
      // Parse specs_json for each bike
      const formatted = bikes.map(b => ({
        ...b,
        specs: JSON.parse(b.specs_json || '{}')
      }));

      return res.status(200).json({
        success: true,
        count: formatted.length,
        data: formatted
      });
    } catch (err) {
      console.error('[BikeController.getAllBikes] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve motorcycle models from database.'
      });
    }
  },

  /**
   * GET /api/bikes/:id
   * Returns single motorcycle model by ID or slug
   */
  getBikeById(req, res) {
    try {
      const param = req.params.id;
      let bike;

      if (!isNaN(param)) {
        bike = Database.get('SELECT * FROM bikes WHERE id = ?', Number(param));
      } else {
        bike = Database.get('SELECT * FROM bikes WHERE slug = ?', param.toLowerCase());
      }

      if (!bike) {
        return res.status(404).json({
          success: false,
          message: `Motorcycle model '${param}' not found.`
        });
      }

      return res.status(200).json({
        success: true,
        data: {
          ...bike,
          specs: JSON.parse(bike.specs_json || '{}')
        }
      });
    } catch (err) {
      console.error('[BikeController.getBikeById] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve motorcycle model.'
      });
    }
  },

  /**
   * POST /api/bikes
   * Create a new motorcycle model preset (Admin only)
   */
  createBike(req, res) {
    try {
      const {
        slug,
        name,
        category,
        engine_config,
        description,
        default_color,
        default_tank,
        seat_type,
        tyre_type,
        exhaust_type,
        specs
      } = req.body || {};

      if (!slug || !name || !category || !engine_config) {
        return res.status(400).json({
          success: false,
          message: 'Required fields missing: slug, name, category, and engine_config are required.'
        });
      }

      const cleanSlug = slug.trim().toLowerCase();
      const existing = Database.get('SELECT id FROM bikes WHERE slug = ?', cleanSlug);
      if (existing) {
        return res.status(409).json({
          success: false,
          message: `A motorcycle model with slug '${cleanSlug}' already exists.`
        });
      }

      const specsStr = typeof specs === 'object' ? JSON.stringify(specs) : (specs || '{}');

      const result = Database.run(
        `INSERT INTO bikes (slug, name, category, engine_config, description, default_color, default_tank, seat_type, tyre_type, exhaust_type, specs_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        cleanSlug,
        name.trim(),
        category.trim(),
        engine_config.trim(),
        description || '',
        default_color || '#ff1e27',
        default_tank || 'superbike',
        seat_type || 'split_sport',
        tyre_type || 'track',
        exhaust_type || 'akrapovic',
        specsStr
      );

      const newId = Number(result.lastInsertRowid);
      const created = Database.get('SELECT * FROM bikes WHERE id = ?', newId);

      return res.status(201).json({
        success: true,
        message: 'Motorcycle model preset created successfully.',
        data: {
          ...created,
          specs: JSON.parse(created.specs_json || '{}')
        }
      });
    } catch (err) {
      console.error('[BikeController.createBike] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to create motorcycle model preset.'
      });
    }
  },

  /**
   * PUT /api/bikes/:id
   * Update an existing motorcycle model preset (Admin only)
   */
  updateBike(req, res) {
    try {
      const param = req.params.id;
      const bike = !isNaN(param)
        ? Database.get('SELECT * FROM bikes WHERE id = ?', Number(param))
        : Database.get('SELECT * FROM bikes WHERE slug = ?', param.toLowerCase());

      if (!bike) {
        return res.status(404).json({
          success: false,
          message: `Motorcycle model '${param}' not found.`
        });
      }

      const {
        name,
        category,
        engine_config,
        description,
        default_color,
        default_tank,
        seat_type,
        tyre_type,
        exhaust_type,
        specs,
        is_active
      } = req.body || {};

      const updatedSpecs = specs !== undefined
        ? (typeof specs === 'object' ? JSON.stringify(specs) : specs)
        : bike.specs_json;

      Database.run(
        `UPDATE bikes SET
          name = COALESCE(?, name),
          category = COALESCE(?, category),
          engine_config = COALESCE(?, engine_config),
          description = COALESCE(?, description),
          default_color = COALESCE(?, default_color),
          default_tank = COALESCE(?, default_tank),
          seat_type = COALESCE(?, seat_type),
          tyre_type = COALESCE(?, tyre_type),
          exhaust_type = COALESCE(?, exhaust_type),
          specs_json = COALESCE(?, specs_json),
          is_active = COALESCE(?, is_active),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`,
        name,
        category,
        engine_config,
        description,
        default_color,
        default_tank,
        seat_type,
        tyre_type,
        exhaust_type,
        updatedSpecs,
        is_active,
        bike.id
      );

      const updated = Database.get('SELECT * FROM bikes WHERE id = ?', bike.id);

      return res.status(200).json({
        success: true,
        message: 'Motorcycle model updated successfully.',
        data: {
          ...updated,
          specs: JSON.parse(updated.specs_json || '{}')
        }
      });
    } catch (err) {
      console.error('[BikeController.updateBike] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to update motorcycle model.'
      });
    }
  },

  /**
   * DELETE /api/bikes/:id
   * Soft-delete or remove motorcycle model preset (Admin only)
   */
  deleteBike(req, res) {
    try {
      const param = req.params.id;
      const bike = !isNaN(param)
        ? Database.get('SELECT * FROM bikes WHERE id = ?', Number(param))
        : Database.get('SELECT * FROM bikes WHERE slug = ?', param.toLowerCase());

      if (!bike) {
        return res.status(404).json({
          success: false,
          message: `Motorcycle model '${param}' not found.`
        });
      }

      // Check if default core models are being deleted
      if (['classic', 'racing', 'adventure', 'superbike'].includes(bike.slug)) {
        return res.status(400).json({
          success: false,
          message: `Cannot delete core APEX model '${bike.name}'. You may deactivate it instead.`
        });
      }

      Database.run('DELETE FROM bikes WHERE id = ?', bike.id);

      return res.status(200).json({
        success: true,
        message: `Motorcycle model '${bike.name}' removed successfully.`
      });
    } catch (err) {
      console.error('[BikeController.deleteBike] Error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete motorcycle model.'
      });
    }
  }
};

module.exports = bikeController;
