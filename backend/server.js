const express = require('express');
const cors = require('cors');
require('dotenv').config();
const path = require('path');

const IdentityManager = require('./middleware/identityManager');
const { FirestoreSchema } = require('./models/firestoreSchema');
const { ChatModel } = require('./src/models/chatModel');
const { db } = require('./firebaseConfig');

const app = express();
const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

// Middleware
app.use(cors());
app.use(express.json()); // body-parser is built into Express now
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'Global Lost & Found Backend'
  });
});

// Serve frontend statically
app.use('/', express.static(FRONTEND_DIR));
app.get('/', (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

// Public endpoint to get server info (no auth required)
app.get('/info', (req, res) => {
  res.json({
    name: 'Global Lost & Found Backend',
    version: '1.0.0',
    status: 'running',
    endpoints: [
      'POST /report-item - Report a lost or found item',
      'GET /api/items/nearby - Find nearby items',
      'GET /api/user/info - Get user information'
    ]
  });
});

/**
 * Placeholder function for match checking
 * This will be implemented in the next step
 */
async function checkMatches(newItemId) {
  try {
    console.log(`🔍 Checking matches for item: ${newItemId}`);
    
    // Temporarily disabled AI matching to avoid errors
    console.log('⚠️ AI matching temporarily disabled');
    
    return [];
  } catch (error) {
    console.error('❌ Error checking matches:', error);
    return [];
  }
}

// Apply identity middleware to protected routes (temporarily disabled for testing)
// app.use('/api/*', IdentityManager.verifyToken);
// app.use('/report-item', IdentityManager.verifyToken);

// User info endpoint
app.get('/api/user/info', async (req, res) => {
  try {
    res.json({
      success: true,
      user: {
        uid: req.user.uid,
        email: req.user.email,
        isAnonymous: req.user.isAnonymous,
        authTime: req.user.authTime,
        issuedAt: req.user.issuedAt,
        expiresAt: req.user.expiresAt
      }
    });
  } catch (error) {
    console.error('Error getting user info:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user info'
    });
  }
});

// Main route: Report a lost or found item (temporarily without auth for testing)
app.post('/report-item', async (req, res) => {
  try {
    // Use a mock user ID for testing
    const mockUserId = 'test-user-' + Date.now();
    console.log(`📝 New item report from user: ${mockUserId}`);
    
    // Validate required fields
    const { lat, lng, type, category, description } = req.body;
    
    if (!lat || !lng || !type || !category || !description) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: lat, lng, type, category, description',
        required: ['lat', 'lng', 'type', 'category', 'description']
      });
    }

    // Validate type
    if (!['lost', 'found'].includes(type)) {
      return res.status(400).json({
        success: false,
        error: 'Type must be either "lost" or "found"'
      });
    }

    // Validate coordinates
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({
        success: false,
        error: 'Invalid coordinates. Latitude must be between -90 and 90, longitude between -180 and 180'
      });
    }

    // Prepare item data
    const itemData = {
      lat: parseFloat(lat),
      lng: parseFloat(lng),
      type: type,
      category: category,
      description: description,
      reporterId: mockUserId, // Use mock user ID
      // Optional fields
      images: req.body.images || [],
      contactInfo: req.body.contactInfo || null,
      status: 'active',
      timestamp: new Date()
    };

    console.log(`📍 Reporting ${type} ${category} at [${lat}, ${lng}]`);

    // Add item to database
    const result = await FirestoreSchema.addItem(itemData);
    
    if (result.success) {
      console.log(`✅ Item saved with ID: ${result.id}`);
      
      // Automatically trigger match checking
      try {
        const matches = await checkMatches(result.id);
        
        // Include match information in response
        res.json({
          success: true,
          item: result.item,
          message: 'Item reported successfully',
          potentialMatches: matches ? matches.length : 0,
          matchCheckCompleted: true
        });
      } catch (matchError) {
        console.error('⚠️  Match checking failed, but item was saved:', matchError);
        
        // Still return success since the item was saved
        res.json({
          success: true,
          item: result.item,
          message: 'Item reported successfully, but match checking failed',
          potentialMatches: 0,
          matchCheckCompleted: false,
          matchError: matchError.message
        });
      }
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to save item'
      });
    }
  } catch (error) {
    console.error('❌ Error reporting item:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to report item',
      details: error.message
    });
  }
});

// Get all items (for listing/viewing)
app.get('/api/items/all', async (req, res) => {
  try {
    const { type } = req.query; // optional: 'lost', 'found', or all if not specified
    
    let query = db.collection('items');
    
    if (type && ['lost', 'found'].includes(type)) {
      query = query.where('type', '==', type);
    }
    
    // Order by timestamp (newest first)
    query = query.orderBy('timestamp', 'desc').limit(50);
    
    const snapshot = await query.get();
    const items = [];
    
    snapshot.forEach(doc => {
      items.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    res.json({
      success: true,
      items: items,
      count: items.length
    });
    
  } catch (error) {
    console.error('Error getting all items:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get items'
    });
  }
});

// Get nearby items
app.get('/api/items/nearby', async (req, res) => {
  try {
    const { lat, lng, radius = 10, type } = req.query;
    
    if (!lat || !lng) {
      return res.status(400).json({
        success: false,
        error: 'Latitude and longitude are required'
      });
    }

    const items = await FirestoreSchema.findProximityMatches(
      parseFloat(lat), 
      parseFloat(lng), 
      parseFloat(radius), 
      type
    );
    
    res.json({
      success: true,
      items: items,
      count: items.length,
      searchParams: {
        center: [parseFloat(lat), parseFloat(lng)],
        radius: parseFloat(radius),
        type: type || 'all'
      }
    });
  } catch (error) {
    console.error('Error getting nearby items:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get nearby items'
    });
  }
});

// Get user's items
app.get('/api/items/user', async (req, res) => {
  try {
    const items = await FirestoreSchema.getUserItems(req.user.uid);
    res.json({
      success: true,
      items: items,
      count: items.length
    });
  } catch (error) {
    console.error('Error getting user items:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user items'
    });
  }
});

// Get specific item by ID
app.get('/api/items/:id', async (req, res) => {
  try {
    const item = await FirestoreSchema.getItemById(req.params.id);
    
    if (!item) {
      return res.status(404).json({
        success: false,
        error: 'Item not found'
      });
    }
    
    res.json({
      success: true,
      item: item
    });
  } catch (error) {
    console.error('Error getting item:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get item'
    });
  }
});

// Matches endpoints
app.post('/api/matches', async (req, res) => {
  try {
    const result = await FirestoreSchema.createMatch(req.body);
    res.json(result);
  } catch (error) {
    console.error('Error creating match:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create match'
    });
  }
});

// Chat endpoints
app.post('/api/chats/create', async (req, res) => {
  try {
    const { matchId } = req.body;
    
    if (!matchId) {
      return res.status(400).json({
        success: false,
        error: 'Match ID is required'
      });
    }

    const result = await ChatModel.createChatSession(matchId, req.user.uid);
    res.json(result);
  } catch (error) {
    console.error('Error creating chat session:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create chat session',
      details: error.message
    });
  }
});

app.post('/api/chats/:chatId/messages', async (req, res) => {
  try {
    const { chatId } = req.params;
    const { text } = req.body;
    const senderId = req.user.uid;
    
    if (!text || text.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Message text is required'
      });
    }

    const result = await ChatModel.sendMessage(chatId, senderId, text);
    res.json(result);
  } catch (error) {
    console.error('Error sending message:', error);
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({
        success: false,
        error: error.message
      });
    }
    
    res.status(500).json({
      success: false,
      error: 'Failed to send message',
      details: error.message
    });
  }
});

app.get('/api/chats/:chatId/messages', async (req, res) => {
  try {
    const { chatId } = req.params;
    const { limit = 50, startAfter } = req.query;
    const userId = req.user.uid;

    const result = await ChatModel.getChatHistory(
      chatId, 
      userId, 
      parseInt(limit), 
      startAfter
    );
    res.json(result);
  } catch (error) {
    console.error('Error getting chat history:', error);
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({
        success: false,
        error: error.message
      });
    }
    
    res.status(500).json({
      success: false,
      error: 'Failed to get chat history',
      details: error.message
    });
  }
});

app.get('/api/chats/user', IdentityManager.verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const result = await ChatModel.getUserChats(userId);
    res.json(result);
  } catch (error) {
    console.error('Error getting user chats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user chats',
      details: error.message
    });
  }
});

app.patch('/api/chats/:chatId/status', async (req, res) => {
  try {
    const { chatId } = req.params;
    const { status } = req.body;
    const userId = req.user.uid;
    
    if (!status || !['active', 'closed', 'archived'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'Valid status is required (active, closed, archived)'
      });
    }

    const result = await ChatModel.updateChatStatus(chatId, userId, status);
    res.json(result);
  } catch (error) {
    console.error('Error updating chat status:', error);
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({
        success: false,
        error: error.message
      });
    }
    
    res.status(500).json({
      success: false,
      error: 'Failed to update chat status',
      details: error.message
    });
  }
});

// Chat rooms endpoints (legacy - keeping for backward compatibility)
app.post('/api/chat-rooms', async (req, res) => {
  try {
    const chatData = {
      ...req.body,
      participants: [req.user.uid, ...req.body.participants]
    };
    
    const result = await FirestoreSchema.createChatRoom(chatData);
    res.json(result);
  } catch (error) {
    console.error('Error creating chat room:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create chat room'
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('🚨 Unhandled error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    availableEndpoints: [
      'GET /health',
      'GET /info', 
      'POST /report-item',
      'GET /api/items/nearby',
      'GET /api/user/info'
    ]
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Lost & Found Backend running on port ${PORT}`);
  console.log(`📍 Health check: http://localhost:${PORT}/health`);
  console.log(`📝 Report items: POST http://localhost:${PORT}/report-item`);
  console.log(`🔍 Find nearby: GET http://localhost:${PORT}/api/items/nearby?lat=40.7580&lng=-73.9855&radius=5`);
});