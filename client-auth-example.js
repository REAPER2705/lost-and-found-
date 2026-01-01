// Frontend Authentication Example
// This shows how the frontend should handle authentication with the backend

import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';

// Firebase config (replace with your actual config)
const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

class AuthManager {
  constructor() {
    this.currentUser = null;
    this.idToken = null;
    this.setupAuthListener();
  }

  // Set up auth state listener
  setupAuthListener() {
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        this.currentUser = user;
        // Get fresh ID token
        this.idToken = await user.getIdToken();
        console.log('User signed in:', user.uid, 'Anonymous:', user.isAnonymous);
      } else {
        this.currentUser = null;
        this.idToken = null;
        console.log('User signed out');
        // Trigger silent login
        await this.silentLogin();
      }
    });
  }

  // Silent login - automatically sign in anonymously
  async silentLogin() {
    try {
      console.log('Performing silent login...');
      const userCredential = await signInAnonymously(auth);
      console.log('Silent login successful:', userCredential.user.uid);
      return userCredential.user;
    } catch (error) {
      console.error('Silent login failed:', error);
      throw error;
    }
  }

  // Get current ID token (refresh if needed)
  async getIdToken(forceRefresh = false) {
    if (!this.currentUser) {
      await this.silentLogin();
    }
    
    if (this.currentUser) {
      this.idToken = await this.currentUser.getIdToken(forceRefresh);
      return this.idToken;
    }
    
    throw new Error('No authenticated user');
  }

  // Make authenticated API request
  async apiRequest(endpoint, options = {}) {
    try {
      const token = await this.getIdToken();
      
      const response = await fetch(`http://localhost:3000${endpoint}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...options.headers
        }
      });

      // Handle 401 errors (token expired/invalid)
      if (response.status === 401) {
        console.log('Token expired, refreshing...');
        // Try to refresh token and retry once
        const newToken = await this.getIdToken(true);
        
        const retryResponse = await fetch(`http://localhost:3000${endpoint}`, {
          ...options,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${newToken}`,
            ...options.headers
          }
        });

        if (retryResponse.status === 401) {
          // Still 401, force re-authentication
          await this.silentLogin();
          throw new Error('Authentication failed after retry');
        }

        return retryResponse;
      }

      return response;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Example API calls
  async getUserInfo() {
    const response = await this.apiRequest('/api/user/info');
    return response.json();
  }

  async createItem(itemData) {
    const response = await this.apiRequest('/api/items', {
      method: 'POST',
      body: JSON.stringify(itemData)
    });
    return response.json();
  }

  async getNearbyItems(lat, lng, radius = 10, type = null) {
    const params = new URLSearchParams({
      lat: lat.toString(),
      lng: lng.toString(),
      radius: radius.toString()
    });
    
    if (type) {
      params.append('type', type);
    }

    const response = await this.apiRequest(`/api/items/nearby?${params}`);
    return response.json();
  }
}

// Usage example
const authManager = new AuthManager();

// Example: Create a lost item
async function createLostItem() {
  try {
    const result = await authManager.createItem({
      type: 'lost',
      category: 'electronics',
      description: 'Black iPhone 13 with blue case',
      location: {
        latitude: 40.7128,
        longitude: -74.0060
      }
    });
    console.log('Item created:', result);
  } catch (error) {
    console.error('Failed to create item:', error);
  }
}

// Example: Get nearby items
async function findNearbyItems() {
  try {
    const result = await authManager.getNearbyItems(40.7128, -74.0060, 5, 'found');
    console.log('Nearby found items:', result);
  } catch (error) {
    console.error('Failed to get nearby items:', error);
  }
}

export default AuthManager;