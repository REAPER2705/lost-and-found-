# 🔍 Lost & Found System

A complete full-stack application for reporting and finding lost items with AI-powered matching, real-time chat, and geospatial search capabilities.

## 🏗️ Project Structure

```
lost-and-found-system/
├── backend/                 # Node.js Express API Server
│   ├── server.js           # Main server entry point
│   ├── firebaseConfig.js   # Firebase Admin SDK setup
│   ├── middleware/         # Authentication middleware
│   ├── models/            # Database models and schemas
│   ├── src/               # Additional services
│   └── test-*.js          # Comprehensive test suites
├── frontend/              # Vanilla JavaScript Frontend
│   ├── public/           # Static web files
│   ├── src/              # Frontend source code
│   └── firebase.json     # Firebase hosting config
├── shared/               # Shared utilities
│   ├── apiClient.js     # Backend API client
│   └── authManager.js   # Firebase auth helper
├── docs/                # Documentation
│   ├── README.md        # This file
│   ├── CHAT_API_DOCS.md # Chat system documentation
│   └── *.txt           # Firebase rules and setup
└── package.json        # Root package.json (monorepo)
```

## ✨ Features

### 🔥 Backend Features
- **🔐 Firebase Authentication** - Anonymous user support with automatic token management
- **📍 Geospatial Matching** - 10-character geohash-based proximity search
- **🧠 AI-Powered Matching** - Semantic categories, fuzzy matching, confidence scoring
- **💬 Real-time Chat** - Secure messaging with privacy filters
- **🖼️ Image Processing** - Cloudinary integration with AI tagging
- **🛡️ Security** - Comprehensive Firestore security rules

### 🎨 Frontend Features
- **📱 Responsive Design** - Mobile-first vanilla JavaScript interface
- **🔄 Real-time Updates** - Firebase real-time database integration
- **🗺️ Interactive Maps** - Location-based item reporting and search
- **💬 Live Chat** - Real-time messaging between users
- **📸 Image Upload** - Drag & drop image upload with preview

### 🤖 AI & Matching
- **Semantic Categories** - Groups similar items (Electronics, Bags, Accessories)
- **Privacy Filters** - Auto-redact phone numbers, emails, URLs
- **High-Value Words** - Boost matching for descriptive terms
- **Confidence Scoring** - 0-100 match quality assessment

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ 
- Firebase project with Firestore and Authentication enabled
- Cloudinary account (optional, for AI image tagging)

### 1. Clone Repository
```bash
git clone https://github.com/REAPER2705/lost-and-found-system-.git
cd lost-and-found-system
```

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Configure Firebase

**Backend Setup:**
```bash
cd backend
cp .env.example .env
# Add your Firebase service account key as serviceAccountKey.json.json
# Update .env with your Firebase project details
```

**Frontend Setup:**
```bash
cd frontend/src
# Update firebase.js with your Firebase web config
```

### 4. Start Development Servers
```bash
# Start both backend and frontend
npm run dev

# Or start individually
npm run dev:backend  # Backend on http://localhost:3000
npm run dev:frontend # Frontend on http://localhost:3001
```

## 🧪 Testing

### Backend Tests
```bash
cd backend

# Run all tests
npm test

# Individual test suites
npm run test-mock      # Mock Firebase tests
npm run test-chat      # Chat system tests
npm run test-scoring   # AI matching tests
npm run test-semantic  # Semantic categories
npm run test-ai        # AI tagging simulation
```

### Test Coverage
- ✅ **Geospatial Matching** - Location-based search and proximity
- ✅ **AI Scoring System** - Semantic matching with confidence scores
- ✅ **Chat Security** - Participant-only access and privacy filters
- ✅ **Privacy Protection** - Auto-redaction of sensitive information
- ✅ **Firebase Integration** - Authentication and database operations

## 📡 API Endpoints

### Items
- `POST /report-item` - Report lost/found item with automatic matching
- `GET /api/items/nearby` - Get items within radius
- `GET /api/items/user` - Get current user's items

### Chat
- `POST /api/chats/create` - Create chat from match
- `POST /api/chats/{id}/messages` - Send message
- `GET /api/chats/{id}/messages` - Get chat history
- `GET /api/chats/user` - Get user's chats

### Authentication
- `GET /api/user/info` - Get current user info

## 🔧 Configuration

### Environment Variables

**Backend (.env):**
```env
# Firebase
GOOGLE_APPLICATION_CREDENTIALS='./serviceAccountKey.json.json'
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com

# Cloudinary (optional)
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Server
PORT=3000
NODE_ENV=development
```

### Firebase Rules

Apply the security rules from `docs/` directory:
- `firestore-chat-rules.txt` - Database security rules
- `firebase-storage-rules.txt` - Storage security rules

## 🏗️ Architecture

### Backend Architecture
```
Express.js Server
├── Authentication Middleware (Firebase ID tokens)
├── Geospatial Engine (GeoFire + 10-char geohash)
├── AI Matching Engine (Semantic categories + fuzzy matching)
├── Chat System (Real-time messaging + privacy filters)
├── Image Service (Cloudinary + AI tagging)
└── Firebase Admin SDK (Firestore + Auth + Storage)
```

### Frontend Architecture
```
Vanilla JavaScript SPA
├── Firebase Web SDK (Auth + Firestore + Storage)
├── Auth Manager (Anonymous authentication)
├── API Client (Backend communication)
├── Real-time Updates (Firestore listeners)
└── Responsive UI (Mobile-first design)
```

## 🔒 Security

### Authentication
- **Anonymous Users** - Automatic anonymous authentication
- **Token Management** - Automatic token refresh and validation
- **Secure Headers** - All API requests include Firebase ID tokens

### Data Protection
- **Participant-Only Chat** - Only match participants can access chats
- **Privacy Filters** - Auto-redact sensitive information in messages
- **Firestore Rules** - Database-level access control
- **Input Validation** - Server-side validation for all inputs

### Privacy Features
- **Phone Numbers** - `555-123-4567` → `[PHONE REDACTED]`
- **Email Addresses** - `user@email.com` → `[EMAIL REDACTED]`
- **URLs** - `https://site.com` → `[LINK REDACTED]`
- **Social Media** - `@username` → `[SOCIAL REDACTED]`

## 📊 Matching Algorithm

### Scoring System (0-105 points)
- **Category Matching** (40 points max)
  - Exact match: 40 points
  - Same semantic group: 30 points
  - Partial match: 20 points
- **Description Similarity** (35 points max)
  - Common words: up to 20 points
  - High-value word pairs: +15 points
  - Single high-value word: +8 points
- **Proximity** (30 points max)
  - Distance-based scoring with quality labels

### Semantic Categories
- **Electronics** - phone, laptop, tablet, camera, etc.
- **Accessories** - wallet, keys, glasses, watch, etc.
- **Bags** - backpack, suitcase, briefcase, etc.
- **Clothing** - jacket, shoes, hat, etc.
- **Documents** - passport, license, ID, etc.

## 🚀 Deployment

### Backend Deployment
```bash
cd backend
npm run build
# Deploy to your preferred platform (Heroku, Railway, etc.)
```

### Frontend Deployment
```bash
cd frontend
npm run build
firebase deploy  # Deploy to Firebase Hosting
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Firebase for authentication and real-time database
- Cloudinary for AI-powered image processing
- GeoFire for efficient geospatial queries
- Express.js for robust API framework

## 📞 Support

For support, email your-email@example.com or create an issue on GitHub.

---

**Built with ❤️ by REAPER2705**