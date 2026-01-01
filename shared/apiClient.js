/**
 * API Client for Lost & Found Backend
 * Handles all communication between frontend and backend
 */

class LostAndFoundAPI {
  constructor(baseURL = 'http://localhost:3000', getAuthToken) {
    this.baseURL = baseURL;
    this.getAuthToken = getAuthToken;
  }

  /**
   * Make authenticated API request
   */
  async request(endpoint, options = {}) {
    try {
      const token = await this.getAuthToken();
      
      const response = await fetch(`${this.baseURL}${endpoint}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...options.headers
        }
      });

      if (response.status === 401) {
        // Token expired, try to refresh
        console.log('Token expired, attempting refresh...');
        const newToken = await this.getAuthToken(true); // Force refresh
        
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

  /**
   * Report a lost or found item
   */
  async reportItem(itemData) {
    const response = await this.request('/report-item', {
      method: 'POST',
      body: JSON.stringify(itemData)
    });
    return response.json();
  }

  /**
   * Get nearby items
   */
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

  /**
   * Get user's items
   */
  async getUserItems() {
    const response = await this.request('/api/items/user');
    return response.json();
  }

  /**
   * Get user info
   */
  async getUserInfo() {
    const response = await this.request('/api/user/info');
    return response.json();
  }

  /**
   * Create chat session from match
   */
  async createChatSession(matchId) {
    const response = await this.request('/api/chats/create', {
      method: 'POST',
      body: JSON.stringify({ matchId })
    });
    return response.json();
  }

  /**
   * Send message in chat
   */
  async sendMessage(chatId, text) {
    const response = await this.request(`/api/chats/${chatId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text })
    });
    return response.json();
  }

  /**
   * Get chat history
   */
  async getChatHistory(chatId, limit = 50, startAfter = null) {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (startAfter) {
      params.append('startAfter', startAfter);
    }

    const response = await this.request(`/api/chats/${chatId}/messages?${params}`);
    return response.json();
  }

  /**
   * Get user's chats
   */
  async getUserChats() {
    const response = await this.request('/api/chats/user');
    return response.json();
  }

  /**
   * Update chat status
   */
  async updateChatStatus(chatId, status) {
    const response = await this.request(`/api/chats/${chatId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    return response.json();
  }

  /**
   * Upload image (if backend supports it)
   */
  async uploadImage(file) {
    const formData = new FormData();
    formData.append('image', file);

    const token = await this.getAuthToken();
    
    const response = await fetch(`${this.baseURL}/api/upload/image`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    return response.json();
  }
}

// Export for both CommonJS and ES modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LostAndFoundAPI;
} else {
  window.LostAndFoundAPI = LostAndFoundAPI;
}