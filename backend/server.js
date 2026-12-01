const path = require('path');
const fs = require('fs');
const http = require('http');

// Load environment variables from .env if present
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  });
}

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..');

// Initialize Database & Seed Models/Admin
const Database = require('./config/database');
Database.initTables();

let app;
let useNativeExpress = false;

try {
  const express = require('express');
  const cors = require('cors');

  app = express();
  useNativeExpress = true;

  // Middlewares
  app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Request logger
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
  });

  // REST API Routes
  app.use('/api/auth', require('./routes/authRoutes'));
  app.use('/api/bikes', require('./routes/bikeRoutes'));
  app.use('/api/customizations', require('./routes/customizationRoutes'));
  app.use('/api/favorites', require('./routes/favoriteRoutes'));

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'online',
      service: 'APEX 3D Motorcycle Atelier REST API',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    });
  });

  // Serve static frontend files
  app.use(express.static(PUBLIC_DIR, { index: 'index.html' }));

  // Fallback to index.html for SPA-like navigation
  app.get('*', (req, res) => {
    const indexPath = path.join(PUBLIC_DIR, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      res.status(404).send('Page Not Found');
    }
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`========================================================`);
    console.log(`  🚀 APEX 3D MOTORCYCLE ATELIER — FULL-STACK SERVER   `);
    console.log(`  Technology: Node.js + Express.js + SQLite           `);
    console.log(`  Server URL: http://localhost:${PORT}/                `);
    console.log(`  API Status: http://localhost:${PORT}/api/health      `);
    console.log(`========================================================`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[SERVER] Port ${PORT} is in use. Try a different port in .env`);
    } else {
      console.error('[SERVER] Server error:', err);
    }
  });

} catch (e) {
  // Fallback: Ultra-reliable zero-dependency HTTP dispatcher if Express is not installed
  console.log('[SERVER] Express not installed in node_modules. Starting built-in high-performance REST dispatcher...');
  startBuiltinDispatcher();
}

function startBuiltinDispatcher() {
  const authController = require('./controllers/authController');
  const bikeController = require('./controllers/bikeController');
  const customizationController = require('./controllers/customizationController');
  const favoriteController = require('./controllers/favoriteController');
  const { authenticateToken, adminOnly } = require('./middleware/authMiddleware');

  const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf'
  };

  const server = http.createServer((req, res) => {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const [urlPath, queryString] = req.url.split('?');
    req.path = urlPath;
    req.query = {};
    if (queryString) {
      const qParams = new URLSearchParams(queryString);
      qParams.forEach((v, k) => { req.query[k] = v; });
    }

    // Helper functions on res
    res.status = function (code) {
      this.statusCode = code;
      return this;
    };
    res.json = function (data) {
      this.writeHead(this.statusCode || 200, { 'Content-Type': 'application/json; charset=utf-8' });
      this.end(JSON.stringify(data));
    };

    let bodyData = '';
    req.on('data', chunk => { bodyData += chunk; });
    req.on('end', () => {
      try {
        req.body = bodyData ? JSON.parse(bodyData) : {};
      } catch {
        req.body = {};
      }

      console.log(`[HTTP] ${req.method} ${urlPath}`);

      // Handle REST API routes
      if (urlPath.startsWith('/api/')) {
        handleApiRoute(req, res, urlPath);
        return;
      }

      // Serve Static Files
      let filePath = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
      if (!filePath.startsWith(PUBLIC_DIR)) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Forbidden');
        return;
      }

      fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
          // SPA fallback to index.html
          filePath = path.join(PUBLIC_DIR, 'index.html');
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        fs.readFile(filePath, (readErr, content) => {
          if (readErr) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('File Not Found');
            return;
          }
          res.writeHead(200, {
            'Content-Type': contentType,
            'Content-Length': content.length,
            'Cache-Control': 'no-cache'
          });
          res.end(content);
        });
      });
    });
  });

  function handleApiRoute(req, res, urlPath) {
    // Health
    if (urlPath === '/api/health' && req.method === 'GET') {
      return res.status(200).json({
        status: 'online',
        service: 'APEX 3D Motorcycle Atelier REST API (Native Dispatcher)',
        version: '1.0.0',
        timestamp: new Date().toISOString()
      });
    }

    // Auth Routes
    if (urlPath === '/api/auth/register' && req.method === 'POST') {
      return authController.register(req, res);
    }
    if (urlPath === '/api/auth/login' && req.method === 'POST') {
      return authController.login(req, res);
    }
    if (urlPath === '/api/auth/profile' && req.method === 'GET') {
      return authenticateToken(req, res, () => authController.getProfile(req, res));
    }

    // Bike Routes
    if (urlPath === '/api/bikes' && req.method === 'GET') {
      return bikeController.getAllBikes(req, res);
    }
    const bikeIdMatch = urlPath.match(/^\/api\/bikes\/([^/]+)$/);
    if (bikeIdMatch) {
      req.params = { id: bikeIdMatch[1] };
      if (req.method === 'GET') return bikeController.getBikeById(req, res);
      if (req.method === 'PUT') {
        return authenticateToken(req, res, () => adminOnly(req, res, () => bikeController.updateBike(req, res)));
      }
      if (req.method === 'DELETE') {
        return authenticateToken(req, res, () => adminOnly(req, res, () => bikeController.deleteBike(req, res)));
      }
    }
    if (urlPath === '/api/bikes' && req.method === 'POST') {
      return authenticateToken(req, res, () => adminOnly(req, res, () => bikeController.createBike(req, res)));
    }

    // Customization Routes
    if (urlPath === '/api/customizations' && req.method === 'GET') {
      return authenticateToken(req, res, () => customizationController.getCustomizations(req, res));
    }
    if (urlPath === '/api/customizations' && req.method === 'POST') {
      return authenticateToken(req, res, () => customizationController.createCustomization(req, res));
    }

    const duplicateMatch = urlPath.match(/^\/api\/customizations\/(\d+)\/duplicate$/);
    if (duplicateMatch && req.method === 'POST') {
      req.params = { id: duplicateMatch[1] };
      return authenticateToken(req, res, () => customizationController.duplicateCustomization(req, res));
    }

    const custIdMatch = urlPath.match(/^\/api\/customizations\/(\d+)$/);
    if (custIdMatch) {
      req.params = { id: custIdMatch[1] };
      if (req.method === 'GET') return authenticateToken(req, res, () => customizationController.getCustomizationById(req, res));
      if (req.method === 'PUT') return authenticateToken(req, res, () => customizationController.updateCustomization(req, res));
      if (req.method === 'DELETE') return authenticateToken(req, res, () => customizationController.deleteCustomization(req, res));
    }

    // Favorite Routes
    if (urlPath === '/api/favorites' && req.method === 'GET') {
      return authenticateToken(req, res, () => favoriteController.getFavorites(req, res));
    }
    const favIdMatch = urlPath.match(/^\/api\/favorites\/(\d+)$/);
    if (favIdMatch) {
      req.params = { id: favIdMatch[1] };
      if (req.method === 'POST') return authenticateToken(req, res, () => favoriteController.addFavorite(req, res));
      if (req.method === 'DELETE') return authenticateToken(req, res, () => favoriteController.removeFavorite(req, res));
    }

    // 404 for unhandled API route
    return res.status(404).json({
      success: false,
      message: `Endpoint ${req.method} ${urlPath} not found.`
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`========================================================`);
    console.log(`  🚀 APEX 3D MOTORCYCLE ATELIER — FULL-STACK SERVER   `);
    console.log(`  Engine: Built-in Native REST Dispatcher (Node.js 24)`);
    console.log(`  Database: SQLite (apex.sqlite)                      `);
    console.log(`  Server URL: http://localhost:${PORT}/                `);
    console.log(`  API Status: http://localhost:${PORT}/api/health      `);
    console.log(`========================================================`);
  });
}
