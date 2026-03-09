/**
 * KGL Frontend Global Application Manager
 * Handles API communication, authentication, and state management
 */

const KGL = {
  // Configuration
  config: {
    apiBaseUrl: window.location.origin, // Base URL for all API calls
    timeout: 30000 // Request timeout in milliseconds
  },

  authKeys: ['token', 'role', 'branch', 'username'],
  approvedProduceCatalog: ['Beans', 'Grain Maize', 'Cow peas', 'G-nuts', 'Soybeans'],

  isLoginPage: function(pathname = window.location.pathname) {
    const page = (pathname || '').toLowerCase();
    return page === '/' || page.endsWith('/index.html') || page.endsWith('index.html');
  },

  getDashboardForRole: function(role) {
    const normalizedRole = (role || '').toLowerCase();
    if (normalizedRole === 'director') return 'director.html';
    if (normalizedRole === 'manager') return 'manager.html';
    if (normalizedRole === 'salesagent' || normalizedRole === 'sales agent') return 'agent.html';
    return 'home.html';
  },

  isProtectedPage: function(pathname = window.location.pathname) {
    return !this.isLoginPage(pathname);
  },

  enforceRouteProtection: function() {
    const token = this.getToken();

    if (this.isProtectedPage() && !token) {
      this.forceRedirectToLogin();
      return false;
    }

    if (this.isLoginPage() && token) {
      window.location.replace(this.getDashboardForRole(this.getRole()));
      return false;
    }

    return true;
  },

  setupNavigationGuards: function() {
    window.addEventListener('pageshow', () => this.enforceRouteProtection());
    window.addEventListener('popstate', () => this.enforceRouteProtection());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.enforceRouteProtection();
      }
    });
    window.addEventListener('storage', (event) => {
      if (!event.key || this.authKeys.includes(event.key) || event.key === 'logoutTime') {
        this.enforceRouteProtection();
      }
    });
  },

  // Initialize store - checks if user is logged in and redirects appropriately
  initializeStore: function() {
    this.setupNavigationGuards();
    this.enforceRouteProtection();
  },

  // Get stored authentication token
  getToken: function() {
    return localStorage.getItem('token');
  },

  // Get stored user role
  getRole: function() {
    return localStorage.getItem('role');
  },

  // Get stored branch
  getBranch: function() {
    return localStorage.getItem('branch');
  },

  // Get stored username
  getUsername: function() {
    return localStorage.getItem('username');
  },

  // Build produce catalog from inventory with fallback to the approved defaults.
  async getProduceCatalog() {
    const produceMap = new Map();
    this.approvedProduceCatalog.forEach((name) => {
      produceMap.set(name, { types: new Set(), stockKg: 0, sellingPrice: null });
    });

    const branch = this.getBranch();
    const role = (this.getRole() || '').toLowerCase();
    const limitToBranch = role === 'manager' || role === 'salesagent' || role === 'sales agent';
    const inventoryResult = await this.getInventory();

    if (inventoryResult.success) {
      const payload = inventoryResult.data || {};
      const inventory = Array.isArray(payload?.data?.inventory)
        ? payload.data.inventory
        : (Array.isArray(payload?.inventory) ? payload.inventory : []);

      inventory
        .filter((item) => !limitToBranch || !branch || item.branch === branch)
        .forEach((item) => {
          const name = item.produceName;
          if (!name) return;

          if (!produceMap.has(name)) {
            produceMap.set(name, { types: new Set(), stockKg: 0, sellingPrice: null });
          }

          const details = produceMap.get(name);
          if (item.produceType) details.types.add(item.produceType);
          details.stockKg += Number(item.stockKg || 0);
          if (details.sellingPrice == null && item.sellingPrice != null) {
            details.sellingPrice = Number(item.sellingPrice);
          }
        });
    }

    return produceMap;
  },

  // Populate multiple select elements with produce values from the shared catalog.
  populateProduceSelects: function(selectIds, produceMap, placeholder = 'Select Produce') {
    const names = Array.from(produceMap.keys()).sort((a, b) => a.localeCompare(b));
    selectIds.forEach((id) => {
      const select = document.getElementById(id);
      if (!select) return;

      const currentValue = select.value;
      select.innerHTML = `<option value="">${placeholder}</option>`;
      names.forEach((name) => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = name;
        select.appendChild(option);
      });

      if (currentValue && names.includes(currentValue)) {
        select.value = currentValue;
      }
    });
  },

  // Fill produce type field based on selected produce.
  bindProduceTypeField: function(selectId, inputId, produceMap) {
    const select = document.getElementById(selectId);
    const input = document.getElementById(inputId);
    if (!select || !input) return;

    const applyType = () => {
      const selectedProduce = select.value;
      if (!selectedProduce || !produceMap.has(selectedProduce)) {
        return;
      }

      const details = produceMap.get(selectedProduce);
      const firstType = Array.from(details.types)[0] || '';
      if (firstType) {
        input.value = firstType;
      }
    };

    select.addEventListener('change', applyType);
    applyType();
  },

  // Clear authentication data (logout)
  clearAuth: function() {
    localStorage.setItem('logoutTime', Date.now().toString());
    this.authKeys.forEach((key) => localStorage.removeItem(key));
    sessionStorage.setItem('justLoggedOut', '1');
    this.forceRedirectToLogin();
  },

  // Check if user has logged out since page load
  checkLogoutStatus: function() {
    const logoutTime = localStorage.getItem('logoutTime');
    const token = this.getToken();

    if (!token) {
      if (logoutTime) {
        this.forceRedirectToLogin();
      }
      return false;
    }

    return true;
  },

  // Force redirect to login page
  forceRedirectToLogin: function() {
    this.authKeys.forEach((key) => localStorage.removeItem(key));
    window.history.pushState(null, '', 'index.html');
    window.location.replace('index.html');
  },

  // Generic fetch wrapper with auth header and error handling
  async apiCall(endpoint, options = {}) {
    const url = `${this.config.apiBaseUrl}${endpoint}`;
    const token = this.getToken();
    
    const defaultHeaders = {
      'Content-Type': 'application/json'
    };

    if (token) {
      defaultHeaders['Authorization'] = `Bearer ${token}`;
    }

    const finalOptions = {
      ...options,
      headers: {
        ...defaultHeaders,
        ...(options.headers || {})
      }
    };

    try {
      const response = await fetch(url, finalOptions);
      let data = {};
      try {
        data = await response.json();
      } catch (_parseError) {
        data = {};
      }

      if (!response.ok) {
        if (response.status === 401) {
          // Token expired or invalid
          this.clearAuth();
        }
        const validationMessage = Array.isArray(data.errors) && data.errors.length > 0
          ? data.errors[0].msg
          : null;
        const requestError = new Error(
          data.message || data.error || validationMessage || `HTTP Error: ${response.status}`
        );
        requestError.status = response.status;
        throw requestError;
      }

      return { success: true, data };
    } catch (error) {
      return { 
        success: false, 
        error: error.message || 'Request failed',
        status: error?.status || null
      };
    }
  },

  // User Authentication Methods

  // Login user with username and password
  async login(username, password) {
    return this.apiCall('/api/users/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
  },

  // Logout user
  logout: function() {
    this.clearAuth();
  },

  // Procurement Methods

  // Create new procurement record
  async createProcurement(procurementData) {
    return this.apiCall('/api/procurement', {
      method: 'POST',
      body: JSON.stringify(procurementData)
    });
  },

  // Get all procurements
  async getProcurements(filter = {}) {
    const params = new URLSearchParams(filter);
    return this.apiCall(`/api/procurement?${params}`);
  },

  // Get procurement by ID
  async getProcurementById(id) {
    return this.apiCall(`/api/procurement/${id}`);
  },

  // Update procurement
  async updateProcurement(id, data) {
    return this.apiCall(`/api/procurement/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  // Delete procurement
  async deleteProcurement(id) {
    return this.apiCall(`/api/procurement/${id}`, {
      method: 'DELETE'
    });
  },

  // Sales Methods

  // Create cash sale
  async createCashSale(saleData) {
    return this.apiCall('/api/sales/cash', {
      method: 'POST',
      body: JSON.stringify(saleData)
    });
  },

  // Create credit sale
  async createCreditSale(saleData) {
    return this.apiCall('/api/sales/credit', {
      method: 'POST',
      body: JSON.stringify(saleData)
    });
  },

  // Get all sales
  async getSales(filter = {}) {
    const params = new URLSearchParams(filter);
    return this.apiCall(`/api/sales?${params}`);
  },

  // Get sale by ID
  async getSaleById(id) {
    return this.apiCall(`/api/sales/${id}`);
  },

  // Get sales report/totals
  async getSalesReport(filter = {}) {
    const params = new URLSearchParams(filter);
    return this.apiCall(`/api/sales/totals?${params}`);
  },

  // Get director sales totals report
  async getSalesTotalsReport(filter = {}) {
    const params = new URLSearchParams(filter);
    return this.apiCall(`/api/sales/reports/totals?${params}`);
  },

  // Update sale
  async updateSale(id, data) {
    return this.apiCall(`/api/sales/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  // Delete sale
  async deleteSale(id) {
    return this.apiCall(`/api/sales/${id}`, {
      method: 'DELETE'
    });
  },

  // Get inventory
  async getInventory(filter = {}) {
    const params = new URLSearchParams(filter);
    return this.apiCall(`/api/inventory?${params}`);
  },

  // User Management Methods

  // Get all users
  async getUsers(filter = {}) {
    const params = new URLSearchParams(filter);
    return this.apiCall(`/api/users?${params}`);
  },

  // Get user by ID
  async getUserById(id) {
    return this.apiCall(`/api/users/${id}`);
  },

  // Create user
  async createUser(userData) {
    return this.apiCall('/api/users', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
  },

  // Update user
  async updateUser(id, data) {
    return this.apiCall(`/api/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  },

  // Delete user
  async deleteUser(id) {
    return this.apiCall(`/api/users/${id}`, {
      method: 'DELETE'
    });
  },

  // Get current user profile
  async getCurrentUser() {
    return this.apiCall('/api/users/profile');
  },

  // Update current user profile
  async updateProfile(data) {
    return this.apiCall('/api/users/profile', {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  },

  // Notification Methods

  // Get all notifications
  async getNotifications(filter = {}) {
    const params = new URLSearchParams(filter);
    return this.apiCall(`/api/notifications?${params}`);
  },

  // Get notification by ID
  async getNotificationById(id) {
    return this.apiCall(`/api/notifications/${id}`);
  },

  // Create notification
  async createNotification(notificationData) {
    return this.apiCall('/api/notifications', {
      method: 'POST',
      body: JSON.stringify(notificationData)
    });
  },

  // Mark notification as read
  async markNotificationAsRead(id) {
    return this.apiCall(`/api/notifications/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ isRead: true })
    });
  },

  // Utility Methods

  // Format date to locale string
  formatDate: function(date) {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  },

  // Format currency to UGX
  formatCurrency: function(amount) {
    return new Intl.NumberFormat('en-UG', {
      style: 'currency',
      currency: 'UGX'
    }).format(amount);
  },

  // Format number with commas
  formatNumber: function(num) {
    return new Intl.NumberFormat('en-UG').format(num);
  },

  // Show notification (can be extended for UI notifications)
  showNotification: function(message, type = 'info') {
    console.log(`[${type.toUpperCase()}] ${message}`);
    // This can be extended to show toast notifications
  },

  // Validate email
  isValidEmail: function(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  // Validate phone number
  isValidPhone: function(phone) {
    const phoneRegex = /^\+?[0-9]{10,15}$/;
    return phoneRegex.test(phone);
  },

  // Generic per-field validation used across all forms
  getOrCreateFieldFeedback: function(field) {
    if (!field || !field.parentElement) return null;

    if (!field.id) {
      const base = (field.name || 'field').replace(/[^a-zA-Z0-9_-]/g, '_');
      field.id = `kgl_${base}_${Math.random().toString(36).slice(2, 8)}`;
    }

    let feedback = field.parentElement.querySelector(`[data-kgl-feedback-for="${field.id}"]`);
    if (!feedback) {
      feedback = document.createElement('div');
      feedback.className = 'invalid-feedback';
      feedback.setAttribute('data-kgl-feedback-for', field.id);
      field.insertAdjacentElement('afterend', feedback);
    }

    return feedback;
  },

  updateFieldValidationUI: function(field, isValid, message = '') {
    if (!field || field.type === 'hidden' || field.disabled) return;

    const value = typeof field.value === 'string' ? field.value.trim() : field.value;
    const required = field.hasAttribute('required');
    const isEmpty = value === '' || value == null;
    const feedback = this.getOrCreateFieldFeedback(field);

    if (isEmpty && !required) {
      field.classList.remove('is-valid', 'is-invalid');
      if (feedback) {
        feedback.textContent = '';
      }
      return;
    }

    if (isValid) {
      field.classList.remove('is-invalid');
      field.classList.add('is-valid');
      if (feedback) {
        feedback.textContent = '';
      }
    } else {
      field.classList.remove('is-valid');
      field.classList.add('is-invalid');
      if (feedback) {
        feedback.textContent = message || 'Invalid value.';
      }
    }
  },

  validateField: function(field) {
    if (!field || field.disabled || field.type === 'hidden') {
      return true;
    }

    const value = typeof field.value === 'string' ? field.value.trim() : field.value;
    const required = field.hasAttribute('required');
    const tag = (field.tagName || '').toLowerCase();
    const type = (field.type || '').toLowerCase();

    field.setCustomValidity('');
    let errorMessage = '';

    if (required && !value) {
      errorMessage = 'This field is required.';
    } else if (value) {
      if (type === 'email' && !this.isValidEmail(value)) {
        errorMessage = 'Please enter a valid email address.';
      } else if (type === 'tel' && !this.isValidPhone(value)) {
        errorMessage = 'Please enter a valid phone number (10-15 digits).';
      } else if (type === 'number') {
        const numeric = Number(value);
        if (Number.isNaN(numeric)) {
          errorMessage = 'Please enter a valid number.';
        } else if (field.min !== '' && numeric < Number(field.min)) {
          errorMessage = `Value must be at least ${field.min}.`;
        } else if (field.max !== '' && numeric > Number(field.max)) {
          errorMessage = `Value must be at most ${field.max}.`;
        }
      }

      if (!errorMessage && field.pattern) {
        const pattern = new RegExp(`^(?:${field.pattern})$`);
        if (!pattern.test(value)) {
          errorMessage = 'Please match the requested format.';
        }
      }

      if (!errorMessage && field.minLength > 0 && value.length < field.minLength) {
        errorMessage = `Please enter at least ${field.minLength} characters.`;
      }

      if (!errorMessage && field.maxLength > -1 && value.length > field.maxLength) {
        errorMessage = `Please enter no more than ${field.maxLength} characters.`;
      }

      if (!errorMessage && (type === 'date' || tag === 'input') && /duedate/i.test(field.id || field.name || '')) {
        const today = new Date().toISOString().split('T')[0];
        if (value <= today) {
          errorMessage = 'Due date must be in the future.';
        }
      }

      if (!errorMessage && /confirmpassword/i.test(field.id || field.name || '')) {
        const form = field.form;
        if (form) {
          const passwordField = form.querySelector('#profilePassword, #password, input[name="password"]');
          if (passwordField && value !== (passwordField.value || '')) {
            errorMessage = 'Passwords do not match.';
          }
        }
      }
    }

    field.setCustomValidity(errorMessage);
    this.updateFieldValidationUI(field, !errorMessage, errorMessage);
    return !errorMessage;
  },

  // Attach validation handlers to every form so checks happen before submit handlers
  enableGlobalFormValidation: function() {
    const forms = document.querySelectorAll('form');
    forms.forEach((form) => {
      const fields = form.querySelectorAll('input, select, textarea');

      fields.forEach((field) => {
        field.addEventListener('input', () => this.validateField(field));
        field.addEventListener('blur', () => this.validateField(field));
        field.addEventListener('change', () => this.validateField(field));
      });

      form.addEventListener('submit', (event) => {
        let allValid = true;

        fields.forEach((field) => {
          const valid = this.validateField(field);
          if (!valid) {
            allValid = false;
          }
        });

        if (!allValid || !form.checkValidity()) {
          event.preventDefault();
          event.stopImmediatePropagation();
          form.reportValidity();
        }
      }, true);
    });
  }
};

// Auto-initialize on page load
document.addEventListener('DOMContentLoaded', function() {
  if (KGL && KGL.initializeStore) {
    KGL.initializeStore();
  }
  if (KGL && KGL.enableGlobalFormValidation) {
    KGL.enableGlobalFormValidation();
  }
});
