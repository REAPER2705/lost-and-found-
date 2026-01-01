# Global Lost & Found Backend

A Firebase-powered backend for a lost and found application with anonymous user support, geospatial queries, and real-time chat functionality.

## Features

- **Anonymous Authentication**: Automatic anonymous user creation and management
- **Geospatial Queries**: Location-based item search using geohashes
- **Real-time Chat**: Chat rooms for item matches
- **Image Upload**: Firebase Storage integration with user-specific folders
- **Secure**: Firestore and Storage security rules included

## Setup Instructions

### 1. Firebase Project Setup

1. Create a new Firebase project at [Firebase Console](https://console.firebase.google.com)
2. Enable Authentication with Anonymous sign-in
3. Enable Firestore Database
4. Enable Storage
5. Generate a service account key:
   - Go to Project Settings → Service Accounts
   - Click "Generate new private key"
   - Download the JSON file

### 2. Environment Configuration

1. Copy `.env.example` to `.env`
2. Fill in your Firebase configuration from the service account JSON:
   ```bash
   cp .env.example .env
   ```
3. Update the values in `.env` with your Firebase project details

### 3. Firebase Rules Setup

1. **Firestore Rules**: Copy the content from `firestore-rules.txt` to your Firestore Rules in Firebase Console
2. **Storage Rules**: Copy the content from `firebase-storage-rules.txt` to your Storage Rules in Firebase Console

### 4. Install and Run

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Run in production mode
npm start
```

## API Endpoints

### Authentication
- `POST /auth/anonymous` - Create new anonymous user

### Items
- `POST /api/items` - Create new lost/found item
- `GET /api/items/nearby?lat={lat}&lng={lng}&radius={km}&type={lost|found}` - Get nearby items
- `GET /api/items/user` - Get current user's items

### Matches
- `POST /api/matches` - Create item match

### Chat
- `POST /api/chat-rooms` - Create chat room

## Data Schema

### Items Collection
```javascript
{
  type: 'lost' | 'found',
  category: string,
  description: string,
  location: GeoPoint,
  geohash: string,
  timestamp: Timestamp,
  reporterId: string,
  status: 'active' | 'matched' | 'resolved' | 'expired',
  images: array,
  contactInfo: object
}
```

### Matches Collection
```javascript
{
  lostItemId: string,
  foundItemId: string,
  score: number,
  status: 'pending' | 'confirmed' | 'rejected',
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### Chat Rooms Collection
```javascript
{
  participants: array,
  itemId: string,
  createdAt: Timestamp,
  lastMessage: string,
  lastMessageAt: Timestamp,
  status: 'active' | 'closed'
}
```

## Security

- All API endpoints require valid anonymous authentication
- Users can only access their own items and chat rooms they participate in
- Storage uploads are restricted to user-specific folders
- Firestore rules prevent unauthorized data access

## Development

The server includes:
- CORS enabled for cross-origin requests
- Express.js with JSON parsing
- Error handling middleware
- Health check endpoint at `/health`
- Identity management middleware for all protected routes