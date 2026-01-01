/**
 * Firebase Authentication Manager
 * Handles anonymous authentication and token management
 */

class AuthManager {
  constructor(auth) {
    this.auth = auth;
    this.currentUser = null;
    this.idToken = null;
    this.setupAuthListener();
  }

  /**
   * Set up authentication state listener
   */
  setupAuthListener() {
    this.auth.onAuthStateChanged(async (user) => {
      if (user) {
        this.currentUser = user;
        this.idToken = await user.getIdToken();
        console.log('User signed in:', user.uid, 'Anonymous:', user.isAnonymous);
        
        // Trigger custom event for UI updates
        this.dispatchAuthEvent('signed-in', user);
      } else {
        this.currentUser = null;
        this.idToken = null;
        console.log('User signed out');
        
        // Automatically sign in anonymously
        await this.silentLogin();
      }
    });
  }

  /**
   * Silent anonymous login
   */
  async silentLogin() {
    try {
      console.log('Performing silent anonymous login...');
      const { signInAnonymously } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');
      
      const userCredential = await signInAnonymously(this.auth);
      console.log('Silent login successful:', userCredential.user.uid);
      
      this.dispatchAuthEvent('anonymous-signin', userCredential.user);
      return userCredential.user;
    } catch (error) {
      console.error('Silent login failed:', error);
      this.dispatchAuthEvent('auth-error', error);
      throw error;
    }
  }

  /**
   * Get current ID token (refresh if needed)
   */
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

  /**
   * Get current user info
   */
  getCurrentUser() {
    return this.currentUser;
  }

  /**
   * Check if user is signed in
   */
  isSignedIn() {
    return !!this.currentUser;
  }

  /**
   * Sign out user
   */
  async signOut() {
    try {
      await this.auth.signOut();
      this.dispatchAuthEvent('signed-out', null);
    } catch (error) {
      console.error('Sign out failed:', error);
      throw error;
    }
  }

  /**
   * Dispatch custom authentication events
   */
  dispatchAuthEvent(type, data) {
    const event = new CustomEvent(`auth-${type}`, {
      detail: data
    });
    window.dispatchEvent(event);
  }

  /**
   * Listen for authentication events
   */
  onAuthEvent(type, callback) {
    window.addEventListener(`auth-${type}`, (event) => {
      callback(event.detail);
    });
  }
}

// Export for both CommonJS and ES modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AuthManager;
} else {
  window.AuthManager = AuthManager;
}