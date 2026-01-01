// Firebase Configuration for Lost & Found Frontend
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { getStorage } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js';

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDimPLQ6SlmlG_WO8vaxZw9RbB-VS9R6z0",
  authDomain: "global-lost-and-found.firebaseapp.com",
  projectId: "global-lost-and-found",
  storageBucket: "global-lost-and-found.appspot.com",
  messagingSenderId: "1040378089270",
  appId: "1:1040378089270:web:88cbbafdd739b171c6d97",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Authentication Manager
class AuthManager {
  constructor() {
    this.currentUser = null;
    this.idToken = null;
    this.setupAuthListener();
  }

  setupAuthListener() {
    onAuthStateChanged(this.auth, async (user) => {
      if (user) {
        this.currentUser = user;
        this.idToken = await user.getIdToken();
        this.updateUserStatus(`Signed in as ${user.isAnonymous ? 'Anonymous User' : user.email}`);
        console.log('🔐 User signed in:', user.uid, 'Anonymous:', user.isAnonymous);
      } else {
        this.currentUser = null;
        this.idToken = null;
        this.updateUserStatus('Connecting...');
        await this.silentLogin();
      }
    });
  }

  async silentLogin() {
    try {
      console.log('🔄 Performing silent anonymous login...');
      this.updateUserStatus('Signing in...');
      
      const userCredential = await signInAnonymously(this.auth);
      console.log('✅ Silent login successful:', userCredential.user.uid);
      
      return userCredential.user;
    } catch (error) {
      console.error('❌ Silent login failed:', error);
      this.updateUserStatus('Connection failed');
      throw error;
    }
  }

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

  updateUserStatus(status) {
    const userStatusElement = document.getElementById('user-status');
    if (userStatusElement) {
      userStatusElement.textContent = status;
    }
  }

  getCurrentUser() {
    return this.currentUser;
  }

  async signOut() {
    try {
      await this.auth.signOut();
      this.updateUserStatus('Signed out');
    } catch (error) {
      console.error('Sign out failed:', error);
      throw error;
    }
  }
}

// API Client
class APIClient {
  constructor(baseURL = 'http://localhost:3000') {
    this.baseURL = baseURL;
  }

  async request(endpoint, options = {}) {
    try {
      const token = await window.authManager.getIdToken();
      
      const response = await fetch(`${this.baseURL}${endpoint}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...options.headers
        }
      });

      if (response.status === 401) {
        console.log('🔄 Token expired, refreshing...');
        const newToken = await window.authManager.getIdToken(true);
        
        const retryResponse = await fetch(`${this.baseURL}${endpoint}`, {
          ...options,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${newToken}`,
            ...options.headers
          }
        });

        if (retryResponse.status === 401) {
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

  // API Methods
  async reportItem(itemData) {
    const response = await this.request('/report-item', {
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

    const response = await this.request(`/api/items/nearby?${params}`);
    return response.json();
  }

  async getUserItems() {
    const response = await this.request('/api/items/user');
    return response.json();
  }

  async createChatSession(matchId) {
    const response = await this.request('/api/chats/create', {
      method: 'POST',
      body: JSON.stringify({ matchId })
    });
    return response.json();
  }

  async sendMessage(chatId, text) {
    const response = await this.request(`/api/chats/${chatId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text })
    });
    return response.json();
  }

  async getChatHistory(chatId) {
    const response = await this.request(`/api/chats/${chatId}/messages`);
    return response.json();
  }

  async getUserChats() {
    const response = await this.request('/api/chats/user');
    return response.json();
  }
}

// Initialize global instances
window.authManager = new AuthManager();
window.authManager.auth = auth;
window.api = new APIClient();

console.log('🔥 Firebase initialized successfully');
console.log('🔐 Authentication manager ready');
console.log('📡 API client ready');