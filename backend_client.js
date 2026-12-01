/**
 * APEX 3D MOTORCYCLE ATELIER — BACKEND REST API CLIENT
 * Handles authentication, garage builds, favorites, and 3D state syncing
 */

const ApexAPI = (function () {
  const BASE_URL = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
    ? ''
    : ''; // Relative URL works seamlessly when served from Express backend

  const STORAGE_KEY_TOKEN = 'apex_auth_token';
  const STORAGE_KEY_USER = 'apex_auth_user';

  let token = localStorage.getItem(STORAGE_KEY_TOKEN) || null;
  let currentUser = null;

  try {
    const storedUser = localStorage.getItem(STORAGE_KEY_USER);
    if (storedUser) currentUser = JSON.parse(storedUser);
  } catch (e) {
    currentUser = null;
  }

  // Core Request Helper
  async function request(endpoint, options = {}) {
    const url = `${BASE_URL}/api${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || `Request failed with status ${res.status}`);
      }

      return data;
    } catch (err) {
      console.warn(`[ApexAPI] Request error on ${endpoint}:`, err.message);
      throw err;
    }
  }

  return {
    // --- AUTHENTICATION ---
    async register(name, email, password) {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password })
      });
      if (res.token) {
        token = res.token;
        currentUser = res.user;
        localStorage.setItem(STORAGE_KEY_TOKEN, token);
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(currentUser));
        window.dispatchEvent(new CustomEvent('apex:auth-change', { detail: { user: currentUser } }));
      }
      return res;
    },

    async login(email, password) {
      const res = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      if (res.token) {
        token = res.token;
        currentUser = res.user;
        localStorage.setItem(STORAGE_KEY_TOKEN, token);
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(currentUser));
        window.dispatchEvent(new CustomEvent('apex:auth-change', { detail: { user: currentUser } }));
      }
      return res;
    },

    logout() {
      token = null;
      currentUser = null;
      localStorage.removeItem(STORAGE_KEY_TOKEN);
      localStorage.removeItem(STORAGE_KEY_USER);
      window.dispatchEvent(new CustomEvent('apex:auth-change', { detail: { user: null } }));
    },

    async getProfile() {
      if (!token) return null;
      try {
        const res = await request('/auth/profile');
        if (res.user) {
          currentUser = res.user;
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(currentUser));
          window.dispatchEvent(new CustomEvent('apex:auth-change', { detail: { user: currentUser } }));
        }
        return res.user;
      } catch (err) {
        this.logout();
        return null;
      }
    },

    getUser() {
      return currentUser;
    },

    isAuthenticated() {
      return Boolean(token && currentUser);
    },

    // --- MOTORCYCLE MODELS ---
    async getBikes() {
      return await request('/bikes');
    },

    async getBike(idOrSlug) {
      return await request(`/bikes/${idOrSlug}`);
    },

    // --- USER CUSTOMIZATION BUILDS ---
    async getCustomizations() {
      return await request('/customizations');
    },

    async getCustomization(id) {
      return await request(`/customizations/${id}`);
    },

    async saveCustomization(buildData) {
      return await request('/customizations', {
        method: 'POST',
        body: JSON.stringify(buildData)
      });
    },

    async updateCustomization(id, buildData) {
      return await request(`/customizations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(buildData)
      });
    },

    async deleteCustomization(id) {
      return await request(`/customizations/${id}`, {
        method: 'DELETE'
      });
    },

    async duplicateCustomization(id) {
      return await request(`/customizations/${id}/duplicate`, {
        method: 'POST'
      });
    },

    // --- FAVORITES ---
    async getFavorites() {
      return await request('/favorites');
    },

    async addFavorite(customizationId) {
      return await request(`/favorites/${customizationId}`, {
        method: 'POST'
      });
    },

    async removeFavorite(customizationId) {
      return await request(`/favorites/${customizationId}`, {
        method: 'DELETE'
      });
    },

    // Server health
    async checkHealth() {
      try {
        const res = await fetch(`${BASE_URL}/api/health`);
        return res.ok;
      } catch {
        return false;
      }
    }
  };
})();

// UI Toast Notification Helper
function showApexToast(message, type = 'info') {
  let container = document.getElementById('apex-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'apex-toast-container';
    container.className = 'apex-toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `apex-toast apex-toast-${type}`;
  const icon = type === 'success' ? '✓' : (type === 'error' ? '✕' : 'ℹ');
  toast.innerHTML = `<span class="toast-icon">${icon}</span> <span class="toast-msg">${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 400);
  }, 3500);
}

window.ApexAPI = ApexAPI;
window.showApexToast = showApexToast;
