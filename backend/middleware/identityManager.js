const { auth } = require('../firebaseConfig');

class IdentityManager {
  /**
   * Middleware to verify Firebase ID token
   * Extracts Authorization header, verifies the ID token, and attaches user to request
   * Returns 401 if no token provided, forcing frontend to trigger silent login
   */
  static async verifyToken(req, res, next) {
    try {
      // Mock mode bypass
      if (process.env.FIREBASE_PROJECT_ID === 'mock-project-id') {
        console.log('⚠️ Using MOCK AUTH (Dev Mode)');
        req.user = {
          uid: 'mock-user-123',
          email: 'mock@example.com',
          isAnonymous: true,
          authTime: Date.now() / 1000,
          issuedAt: Date.now() / 1000,
          expiresAt: (Date.now() / 1000) + 3600
        };
        return next();
      }

      // Extract Authorization header
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          error: 'No authorization token provided',
          code: 'AUTH_TOKEN_MISSING'
        });
      }

      // Extract the ID token
      const idToken = authHeader.replace('Bearer ', '');

      if (!idToken) {
        return res.status(401).json({
          success: false,
          error: 'Invalid authorization format',
          code: 'AUTH_TOKEN_INVALID_FORMAT'
        });
      }

      // Verify the ID token using Firebase Admin
      const decodedToken = await auth.verifyIdToken(idToken);
      
      // Attach decoded token info to request
      req.user = {
        uid: decodedToken.uid,
        email: decodedToken.email || null,
        isAnonymous: decodedToken.firebase?.sign_in_provider === 'anonymous',
        authTime: decodedToken.auth_time,
        issuedAt: decodedToken.iat,
        expiresAt: decodedToken.exp,
        decodedToken: decodedToken
      };

      next();
    } catch (error) {
      console.error('Token verification error:', error);
      
      // Handle specific Firebase Auth errors
      if (error.code === 'auth/id-token-expired') {
        return res.status(401).json({
          success: false,
          error: 'Token has expired',
          code: 'AUTH_TOKEN_EXPIRED'
        });
      }
      
      if (error.code === 'auth/id-token-revoked') {
        return res.status(401).json({
          success: false,
          error: 'Token has been revoked',
          code: 'AUTH_TOKEN_REVOKED'
        });
      }
      
      if (error.code === 'auth/invalid-id-token') {
        return res.status(401).json({
          success: false,
          error: 'Invalid token format',
          code: 'AUTH_TOKEN_INVALID'
        });
      }

      // Generic auth error
      return res.status(401).json({
        success: false,
        error: 'Authentication failed',
        code: 'AUTH_FAILED'
      });
    }
  }

  /**
   * Optional middleware for routes that can work with or without authentication
   * Attaches user info if token is valid, but doesn't block if no token
   */
  static async optionalAuth(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        req.user = null;
        return next();
      }

      const idToken = authHeader.replace('Bearer ', '');
      const decodedToken = await auth.verifyIdToken(idToken);
      
      req.user = {
        uid: decodedToken.uid,
        email: decodedToken.email || null,
        isAnonymous: decodedToken.firebase?.sign_in_provider === 'anonymous',
        authTime: decodedToken.auth_time,
        issuedAt: decodedToken.iat,
        expiresAt: decodedToken.exp,
        decodedToken: decodedToken
      };

      next();
    } catch (error) {
      // If token verification fails, continue without user
      req.user = null;
      next();
    }
  }

  /**
   * Middleware to ensure user is authenticated (not anonymous)
   * Use this for routes that require a real user account
   */
  static async requireRealUser(req, res, next) {
    // First verify the token
    await IdentityManager.verifyToken(req, res, () => {
      if (req.user && req.user.isAnonymous) {
        return res.status(403).json({
          success: false,
          error: 'This action requires a registered user account',
          code: 'ANONYMOUS_USER_FORBIDDEN'
        });
      }
      next();
    });
  }

  /**
   * Get user info from Firebase (useful for admin operations)
   */
  static async getUserInfo(uid) {
    try {
      const userRecord = await auth.getUser(uid);
      return {
        success: true,
        user: {
          uid: userRecord.uid,
          email: userRecord.email,
          emailVerified: userRecord.emailVerified,
          disabled: userRecord.disabled,
          metadata: userRecord.metadata,
          customClaims: userRecord.customClaims
        }
      };
    } catch (error) {
      console.error('Error getting user info:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = IdentityManager;