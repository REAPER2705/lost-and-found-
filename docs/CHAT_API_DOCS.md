# Chat System API Documentation

## Overview

The Lost & Found Chat System enables secure communication between users who have matching lost and found items. It includes privacy protection, security controls, and message filtering.

## Features

- ✅ **Secure Chat Sessions** - Only match participants can communicate
- ✅ **Privacy Protection** - Auto-redacts phone numbers, emails, URLs
- ✅ **Message History** - Persistent chat history with pagination
- ✅ **Status Management** - Active, closed, archived chat states
- ✅ **Security Rules** - Firestore rules prevent unauthorized access

## API Endpoints

### 1. Create Chat Session

**POST** `/api/chats/create`

Creates a new chat session between two users based on a match.

**Headers:**
```
Authorization: Bearer <firebase-id-token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "matchId": "match_12345"
}
```

**Response:**
```json
{
  "success": true,
  "chatId": "chat_67890",
  "chat": {
    "id": "chat_67890",
    "matchId": "match_12345",
    "participants": ["user1_uid", "user2_uid"],
    "lostItemId": "item_lost_123",
    "foundItemId": "item_found_456",
    "createdAt": "2024-01-01T12:00:00Z",
    "status": "active",
    "messageCount": 0
  },
  "isNew": true
}
```

### 2. Send Message

**POST** `/api/chats/{chatId}/messages`

Sends a message in a chat session with automatic privacy filtering.

**Headers:**
```
Authorization: Bearer <firebase-id-token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "text": "Hi! I think you found my backpack. My phone is 555-123-4567"
}
```

**Response:**
```json
{
  "success": true,
  "messageId": "msg_789",
  "message": {
    "id": "msg_789",
    "chatId": "chat_67890",
    "senderId": "user1_uid",
    "text": "Hi! I think you found my backpack. My phone is [PHONE REDACTED]",
    "hasRedactions": true,
    "timestamp": "2024-01-01T12:05:00Z"
  },
  "privacyInfo": {
    "hasRedactions": true,
    "redactionCount": 1,
    "redactionTypes": ["phone"]
  }
}
```

### 3. Get Chat History

**GET** `/api/chats/{chatId}/messages`

Retrieves message history for a chat session.

**Headers:**
```
Authorization: Bearer <firebase-id-token>
```

**Query Parameters:**
- `limit` (optional): Number of messages to retrieve (default: 50)
- `startAfter` (optional): Message ID for pagination

**Response:**
```json
{
  "success": true,
  "chatId": "chat_67890",
  "messages": [
    {
      "id": "msg_789",
      "senderId": "user1_uid",
      "text": "Hi! I think you found my backpack. My phone is [PHONE REDACTED]",
      "hasRedactions": true,
      "timestamp": "2024-01-01T12:05:00Z"
    },
    {
      "id": "msg_790",
      "senderId": "user2_uid", 
      "text": "Yes! I found a blue backpack near the library.",
      "hasRedactions": false,
      "timestamp": "2024-01-01T12:06:00Z"
    }
  ],
  "messageCount": 2,
  "hasMore": false,
  "chatInfo": {
    "participants": ["user1_uid", "user2_uid"],
    "matchId": "match_12345",
    "status": "active",
    "totalMessages": 2
  }
}
```

### 4. Get User's Chats

**GET** `/api/chats/user`

Retrieves all chat sessions for the authenticated user.

**Headers:**
```
Authorization: Bearer <firebase-id-token>
```

**Response:**
```json
{
  "success": true,
  "chats": [
    {
      "id": "chat_67890",
      "matchId": "match_12345",
      "participants": ["user1_uid", "user2_uid"],
      "lastMessage": "Yes! I found a blue backpack near the library.",
      "lastMessageAt": "2024-01-01T12:06:00Z",
      "messageCount": 2,
      "status": "active"
    }
  ],
  "count": 1
}
```

### 5. Update Chat Status

**PATCH** `/api/chats/{chatId}/status`

Updates the status of a chat session.

**Headers:**
```
Authorization: Bearer <firebase-id-token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "status": "closed"
}
```

**Valid Status Values:**
- `active` - Chat is active and accepting messages
- `closed` - Chat is closed but history remains
- `archived` - Chat is archived and hidden from main list

**Response:**
```json
{
  "success": true,
  "chatId": "chat_67890",
  "newStatus": "closed"
}
```

## Privacy Protection

The system automatically filters sensitive information from messages:

### Filtered Content Types

1. **Phone Numbers**
   - `123-456-7890` → `[PHONE REDACTED]`
   - `(555) 123-4567` → `[PHONE REDACTED]`
   - `5551234567` → `[PHONE REDACTED]`

2. **Email Addresses**
   - `user@example.com` → `[EMAIL REDACTED]`

3. **Social Media**
   - `@username` → `[SOCIAL REDACTED]`
   - `instagram.com/user` → `[SOCIAL REDACTED]`

4. **URLs**
   - `https://website.com` → `[LINK REDACTED]`
   - `www.site.com` → `[LINK REDACTED]`

### Privacy Filter Example

```javascript
// Original message
"Hi! Call me at 555-123-4567 or email john@example.com"

// Filtered message  
"Hi! Call me at [PHONE REDACTED] or email [EMAIL REDACTED]"

// Redaction info
{
  "hasRedactions": true,
  "redactionCount": 2,
  "redactionTypes": ["phone", "email"]
}
```

## Security Rules

### Chat Access Control

1. **Participant-Only Access**: Only users listed in `participants` array can access the chat
2. **Message Sender Verification**: Messages can only be sent by authenticated participants
3. **History Protection**: Chat history is only visible to participants
4. **Status Updates**: Only participants can update chat status

### Firestore Security Rules

```javascript
// Chat sessions - only participants can access
match /chats/{chatId} {
  allow read, write: if request.auth != null && 
    request.auth.uid in resource.data.participants;
    
  // Messages subcollection
  match /messages/{messageId} {
    allow read: if isParticipant();
    allow create: if isParticipant() && 
      request.auth.uid == request.resource.data.senderId;
  }
}
```

## Error Handling

### Common Error Responses

**401 Unauthorized**
```json
{
  "success": false,
  "error": "No authorization token provided",
  "code": "AUTH_TOKEN_MISSING"
}
```

**403 Forbidden**
```json
{
  "success": false,
  "error": "Unauthorized: User is not a participant in this chat"
}
```

**404 Not Found**
```json
{
  "success": false,
  "error": "Chat session not found"
}
```

**400 Bad Request**
```json
{
  "success": false,
  "error": "Message text is required"
}
```

## Usage Examples

### Frontend Integration

```javascript
// Create chat from match
const createChat = async (matchId) => {
  const response = await fetch('/api/chats/create', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ matchId })
  });
  return response.json();
};

// Send message
const sendMessage = async (chatId, text) => {
  const response = await fetch(`/api/chats/${chatId}/messages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text })
  });
  return response.json();
};

// Get chat history
const getChatHistory = async (chatId) => {
  const response = await fetch(`/api/chats/${chatId}/messages`, {
    headers: {
      'Authorization': `Bearer ${idToken}`
    }
  });
  return response.json();
};
```

### Real-time Updates (Optional)

For real-time messaging, consider using Firebase Realtime Database or Firestore real-time listeners:

```javascript
// Listen for new messages
const unsubscribe = db.collection('chats')
  .doc(chatId)
  .collection('messages')
  .orderBy('timestamp', 'desc')
  .limit(1)
  .onSnapshot((snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'added') {
        // New message received
        const message = change.doc.data();
        displayMessage(message);
      }
    });
  });
```

## Testing

Run the chat system tests:

```bash
npm run test-chat
```

This tests:
- Privacy filtering functionality
- Chat creation and messaging
- Security access controls
- Message history retrieval

## Database Schema

### Chats Collection

```javascript
{
  "matchId": "string",
  "participants": ["uid1", "uid2"],
  "lostItemId": "string",
  "foundItemId": "string", 
  "createdAt": "timestamp",
  "lastMessageAt": "timestamp",
  "lastMessage": "string",
  "messageCount": "number",
  "status": "active|closed|archived"
}
```

### Messages Subcollection

```javascript
{
  "chatId": "string",
  "senderId": "string",
  "text": "string",
  "originalText": "string|null",
  "redactions": "array",
  "hasRedactions": "boolean",
  "timestamp": "timestamp",
  "edited": "boolean",
  "deleted": "boolean"
}
```