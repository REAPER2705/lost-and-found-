const { db, admin } = require('../../firebaseConfig');
const { FirestoreSchema } = require('../../models/firestoreSchema');

/**
 * Privacy filters for chat messages
 */
class PrivacyFilter {
  /**
   * Regex patterns for sensitive information
   */
  static patterns = {
    // Phone numbers (various formats)
    phone: [
      /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g, // 123-456-7890, 123.456.7890, 1234567890
      /\b\(\d{3}\)\s?\d{3}[-.]?\d{4}\b/g, // (123) 456-7890, (123)456-7890
      /\b\+?1?[-.\s]?\(?(\d{3})\)?[-.\s]?(\d{3})[-.\s]?(\d{4})\b/g, // +1-123-456-7890
      /\b\d{10,11}\b/g // 10-11 digit numbers
    ],
    // Email addresses
    email: [
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g
    ],
    // Social media handles
    social: [
      /@[A-Za-z0-9_]+/g, // @username
      /instagram\.com\/[A-Za-z0-9_.]+/gi,
      /facebook\.com\/[A-Za-z0-9_.]+/gi,
      /twitter\.com\/[A-Za-z0-9_]+/gi
    ],
    // URLs
    urls: [
      /https?:\/\/[^\s]+/g,
      /www\.[^\s]+/g
    ]
  };

  /**
   * Filter and mask sensitive information in text
   */
  static filterMessage(text) {
    if (!text || typeof text !== 'string') return text;

    let filteredText = text;
    const redactions = [];

    // Filter phone numbers
    this.patterns.phone.forEach(pattern => {
      const matches = filteredText.match(pattern);
      if (matches) {
        matches.forEach(match => {
          redactions.push({ type: 'phone', original: match });
          filteredText = filteredText.replace(pattern, '[PHONE REDACTED]');
        });
      }
    });

    // Filter email addresses
    this.patterns.email.forEach(pattern => {
      const matches = filteredText.match(pattern);
      if (matches) {
        matches.forEach(match => {
          redactions.push({ type: 'email', original: match });
          filteredText = filteredText.replace(pattern, '[EMAIL REDACTED]');
        });
      }
    });

    // Filter social media handles
    this.patterns.social.forEach(pattern => {
      const matches = filteredText.match(pattern);
      if (matches) {
        matches.forEach(match => {
          redactions.push({ type: 'social', original: match });
          filteredText = filteredText.replace(pattern, '[SOCIAL REDACTED]');
        });
      }
    });

    // Filter URLs
    this.patterns.urls.forEach(pattern => {
      const matches = filteredText.match(pattern);
      if (matches) {
        matches.forEach(match => {
          redactions.push({ type: 'url', original: match });
          filteredText = filteredText.replace(pattern, '[LINK REDACTED]');
        });
      }
    });

    return {
      filteredText: filteredText,
      originalText: text,
      redactions: redactions,
      hasRedactions: redactions.length > 0
    };
  }
}

/**
 * Chat Model for Lost & Found messaging system
 */
class ChatModel {
  /**
   * Create a new chat session between two users based on a match
   * @param {string} matchId - The match ID that connects lost and found items
   * @param {string} currentUserId - The ID of the user creating the chat (required for demo/mock)
   * @returns {Object} - Success response with chat session details
   */
  static async createChatSession(matchId, currentUserId) {
    try {
      console.log(`💬 Creating chat session for match: ${matchId}`);

      // Handle DEMO/MOCK matches
      if (matchId.startsWith('demo')) {
        console.log('⚠️ Creating DEMO chat session');
        
        // Use matchId as chatId for simplicity in demo
        const demoChatId = `chat_${matchId}`;
        const demoParticipants = [currentUserId, 'demo-partner-id'];

        // Check if chat already exists
        const chatDoc = await db.collection('chats').doc(demoChatId).get();
        
        if (chatDoc.exists) {
          console.log(`💬 Demo chat session already exists: ${demoChatId}`);
          return {
            success: true,
            chatId: demoChatId,
            chat: { id: demoChatId, ...chatDoc.data() },
            isNew: false
          };
        }

        // Create new demo chat
        const chatData = {
          matchId: matchId,
          participants: demoParticipants,
          lostItemId: 'demo-lost-item',
          foundItemId: 'demo-found-item',
          createdAt: admin.firestore.Timestamp.now(),
          lastMessageAt: admin.firestore.Timestamp.now(),
          lastMessage: 'Welcome to the demo chat!',
          messageCount: 1,
          status: 'active',
          isDemo: true
        };

        await db.collection('chats').doc(demoChatId).set(chatData);
        
        // Add initial welcome message
        await db.collection('chats').doc(demoChatId).collection('messages').add({
            chatId: demoChatId,
            senderId: 'demo-partner-id',
            text: 'Hello! I think I found your item. Can you describe it?',
            timestamp: admin.firestore.Timestamp.now(),
            edited: false,
            deleted: false
        });

        console.log(`✅ Demo chat session created: ${demoChatId}`);
        return {
          success: true,
          chatId: demoChatId,
          chat: { id: demoChatId, ...chatData },
          isNew: true
        };
      }

      // Get the match details to find the participants
      const matchDoc = await db.collection('matches').doc(matchId).get();
      
      if (!matchDoc.exists) {
        throw new Error('Match not found');
      }

      const matchData = matchDoc.data();
      const { lostItemId, foundItemId } = matchData;

      // Get the items to find the reporter IDs
      const [lostItemDoc, foundItemDoc] = await Promise.all([
        db.collection('items').doc(lostItemId).get(),
        db.collection('items').doc(foundItemId).get()
      ]);

      if (!lostItemDoc.exists || !foundItemDoc.exists) {
        throw new Error('One or both items not found');
      }

      const lostItem = lostItemDoc.data();
      const foundItem = foundItemDoc.data();
      
      const participants = [lostItem.reporterId, foundItem.reporterId];

      // Check if chat session already exists for this match
      const existingChatQuery = await db.collection('chats')
        .where('matchId', '==', matchId)
        .limit(1)
        .get();

      if (!existingChatQuery.empty) {
        const existingChat = existingChatQuery.docs[0];
        console.log(`💬 Chat session already exists: ${existingChat.id}`);
        return {
          success: true,
          chatId: existingChat.id,
          chat: { id: existingChat.id, ...existingChat.data() },
          isNew: false
        };
      }

      // Create new chat session
      const chatData = {
        matchId: matchId,
        participants: participants,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        createdAt: admin.firestore.Timestamp.now(),
        lastMessageAt: admin.firestore.Timestamp.now(),
        lastMessage: '',
        messageCount: 0,
        status: 'active'
      };

      const chatRef = await db.collection('chats').add(chatData);
      
      console.log(`✅ Chat session created: ${chatRef.id}`);
      
      return {
        success: true,
        chatId: chatRef.id,
        chat: { id: chatRef.id, ...chatData },
        isNew: true
      };

    } catch (error) {
      console.error('❌ Error creating chat session:', error);
      throw error;
    }
  }

  /**
   * Send a message in a chat session
   * @param {string} chatId - The chat session ID
   * @param {string} senderId - The user ID sending the message
   * @param {string} text - The message text
   * @returns {Object} - Success response with message details
   */
  static async sendMessage(chatId, senderId, text) {
    try {
      console.log(`📤 Sending message in chat ${chatId} from user ${senderId}`);

      // Validate input
      if (!chatId || !senderId || !text || text.trim().length === 0) {
        throw new Error('Missing required fields: chatId, senderId, text');
      }

      // Get chat session to verify security
      const chatDoc = await db.collection('chats').doc(chatId).get();
      
      if (!chatDoc.exists) {
        throw new Error('Chat session not found');
      }

      const chatData = chatDoc.data();

      // Security Rule: Only allow participants to send messages
      if (!chatData.participants.includes(senderId)) {
        throw new Error('Unauthorized: User is not a participant in this chat');
      }

      // Privacy Filter: Filter sensitive information
      const filterResult = PrivacyFilter.filterMessage(text.trim());
      
      // Create message document
      const messageData = {
        chatId: chatId,
        senderId: senderId,
        text: filterResult.filteredText,
        originalText: filterResult.hasRedactions ? filterResult.originalText : null,
        redactions: filterResult.redactions,
        hasRedactions: filterResult.hasRedactions,
        timestamp: admin.firestore.Timestamp.now(),
        edited: false,
        deleted: false
      };

      // Save message to messages subcollection
      const messageRef = await db.collection('chats')
        .doc(chatId)
        .collection('messages')
        .add(messageData);

      // Update chat session with last message info
      await db.collection('chats').doc(chatId).update({
        lastMessage: filterResult.filteredText.substring(0, 100), // First 100 chars
        lastMessageAt: admin.firestore.Timestamp.now(),
        messageCount: admin.firestore.FieldValue.increment(1)
      });

      console.log(`✅ Message sent: ${messageRef.id}`);
      
      if (filterResult.hasRedactions) {
        console.log(`🔒 Privacy filter applied: ${filterResult.redactions.length} redactions`);
      }

      return {
        success: true,
        messageId: messageRef.id,
        message: { id: messageRef.id, ...messageData },
        privacyInfo: {
          hasRedactions: filterResult.hasRedactions,
          redactionCount: filterResult.redactions.length,
          redactionTypes: [...new Set(filterResult.redactions.map(r => r.type))]
        }
      };

    } catch (error) {
      console.error('❌ Error sending message:', error);
      throw error;
    }
  }

  /**
   * Get chat history for a chat session
   * @param {string} chatId - The chat session ID
   * @param {string} userId - The user requesting the history (for security)
   * @param {number} limit - Maximum number of messages to retrieve (default: 50)
   * @param {string} startAfter - Message ID to start after (for pagination)
   * @returns {Object} - Success response with message history
   */
  static async getChatHistory(chatId, userId, limit = 50, startAfter = null) {
    try {
      console.log(`📜 Getting chat history for ${chatId}, user: ${userId}`);

      // Validate input
      if (!chatId || !userId) {
        throw new Error('Missing required fields: chatId, userId');
      }

      // Get chat session to verify security
      const chatDoc = await db.collection('chats').doc(chatId).get();
      
      if (!chatDoc.exists) {
        throw new Error('Chat session not found');
      }

      const chatData = chatDoc.data();

      // Security Rule: Only allow participants to view messages
      if (!chatData.participants.includes(userId)) {
        throw new Error('Unauthorized: User is not a participant in this chat');
      }

      // Build query for messages
      let query = db.collection('chats')
        .doc(chatId)
        .collection('messages')
        .where('deleted', '==', false)
        .orderBy('timestamp', 'desc')
        .limit(limit);

      // Add pagination if startAfter is provided
      if (startAfter) {
        const startAfterDoc = await db.collection('chats')
          .doc(chatId)
          .collection('messages')
          .doc(startAfter)
          .get();
        
        if (startAfterDoc.exists) {
          query = query.startAfter(startAfterDoc);
        }
      }

      // Execute query
      const messagesSnapshot = await query.get();
      
      const messages = [];
      messagesSnapshot.forEach(doc => {
        const messageData = doc.data();
        messages.push({
          id: doc.id,
          ...messageData,
          timestamp: messageData.timestamp.toDate().toISOString()
        });
      });

      // Reverse to get chronological order (oldest first)
      messages.reverse();

      console.log(`📜 Retrieved ${messages.length} messages`);

      return {
        success: true,
        chatId: chatId,
        messages: messages,
        messageCount: messages.length,
        hasMore: messagesSnapshot.size === limit,
        chatInfo: {
          participants: chatData.participants,
          matchId: chatData.matchId,
          status: chatData.status,
          createdAt: chatData.createdAt.toDate().toISOString(),
          totalMessages: chatData.messageCount || 0
        }
      };

    } catch (error) {
      console.error('❌ Error getting chat history:', error);
      throw error;
    }
  }

  /**
   * Get all chat sessions for a user
   * @param {string} userId - The user ID
   * @returns {Object} - Success response with user's chat sessions
   */
  static async getUserChats(userId) {
    try {
      console.log(`💬 Getting chat sessions for user: ${userId}`);

      const chatsSnapshot = await db.collection('chats')
        .where('participants', 'array-contains', userId)
        .orderBy('lastMessageAt', 'desc')
        .get();

      const chats = [];
      chatsSnapshot.forEach(doc => {
        const chatData = doc.data();
        chats.push({
          id: doc.id,
          ...chatData,
          createdAt: chatData.createdAt.toDate().toISOString(),
          lastMessageAt: chatData.lastMessageAt.toDate().toISOString()
        });
      });

      console.log(`💬 Found ${chats.length} chat sessions`);

      return {
        success: true,
        chats: chats,
        count: chats.length
      };

    } catch (error) {
      console.error('❌ Error getting user chats:', error);
      throw error;
    }
  }

  /**
   * Update chat status (e.g., close chat)
   * @param {string} chatId - The chat session ID
   * @param {string} userId - The user making the request
   * @param {string} status - New status ('active', 'closed', 'archived')
   * @returns {Object} - Success response
   */
  static async updateChatStatus(chatId, userId, status) {
    try {
      console.log(`🔄 Updating chat ${chatId} status to: ${status}`);

      // Get chat session to verify security
      const chatDoc = await db.collection('chats').doc(chatId).get();
      
      if (!chatDoc.exists) {
        throw new Error('Chat session not found');
      }

      const chatData = chatDoc.data();

      // Security Rule: Only allow participants to update status
      if (!chatData.participants.includes(userId)) {
        throw new Error('Unauthorized: User is not a participant in this chat');
      }

      // Update status
      await db.collection('chats').doc(chatId).update({
        status: status,
        updatedAt: admin.firestore.Timestamp.now(),
        updatedBy: userId
      });

      console.log(`✅ Chat status updated to: ${status}`);

      return {
        success: true,
        chatId: chatId,
        newStatus: status
      };

    } catch (error) {
      console.error('❌ Error updating chat status:', error);
      throw error;
    }
  }
}

module.exports = {
  ChatModel,
  PrivacyFilter
};