const admin = require('firebase-admin');
require('dotenv').config();

let db, auth, storage;

// MOCK FIRESTORE IMPLEMENTATION
class MockFirestore {
  constructor() {
    this.data = {
      chats: new Map(),
      messages: new Map(),
      matches: new Map(),
      items: new Map()
    };
    console.log('⚠️  MockFirestore Initialized');
  }

  collection(name) {
    return new MockCollection(this.data, name);
  }
}

class MockCollection {
  constructor(dbData, name) {
    this.dbData = dbData;
    this.name = name;
    this.filters = [];
    this.sorts = [];
    this.limitVal = null;
  }

  doc(id) {
    return new MockDoc(this.dbData, this.name, id);
  }

  async add(data) {
    const id = 'mock_id_' + Date.now() + Math.random().toString(36).substr(2, 5);
    if (!this.dbData[this.name]) this.dbData[this.name] = new Map();
    
    // Handle subcollections (hacky support for chats/messages)
    // If this is a subcollection like 'chats/chatId/messages', we need to store it carefully
    // But typically collection() is called on db or doc.
    // Wait, the real SDK allows db.collection('chats').doc('id').collection('messages')
    
    // Simple flat storage for demo
    const docData = { ...data, id };
    this.dbData[this.name].set(id, docData);
    return { id, ...docData };
  }

  where(field, op, val) {
    this.filters.push({ field, op, val });
    return this;
  }

  orderBy(field, dir) {
    this.sorts.push({ field, dir });
    return this;
  }

  limit(n) {
    this.limitVal = n;
    return this;
  }
  
  startAfter(doc) {
      return this;
  }

  async get() {
    let results = [];
    if (this.dbData[this.name]) {
      results = Array.from(this.dbData[this.name].values());
    }

    // Apply filters
    for (const filter of this.filters) {
      results = results.filter(item => {
        if (filter.op === '==') return item[filter.field] === filter.val;
        if (filter.op === 'array-contains') return Array.isArray(item[filter.field]) && item[filter.field].includes(filter.val);
        return true;
      });
    }

    // Apply sorts
    for (const sort of this.sorts) {
      results.sort((a, b) => {
        const valA = a[sort.field];
        const valB = b[sort.field];
        if (valA < valB) return sort.dir === 'desc' ? 1 : -1;
        if (valA > valB) return sort.dir === 'desc' ? -1 : 1;
        return 0;
      });
    }

    // Apply limit
    if (this.limitVal) {
      results = results.slice(0, this.limitVal);
    }

    return {
      empty: results.length === 0,
      size: results.length,
      docs: results.map(data => ({
        id: data.id,
        exists: true,
        data: () => data
      })),
      forEach: (cb) => results.forEach(data => cb({
        id: data.id,
        data: () => data
      }))
    };
  }
}

class MockDoc {
  constructor(dbData, colName, id) {
    this.dbData = dbData;
    this.colName = colName;
    this.id = id;
  }

  collection(subColName) {
      // Hack for nested collections in flat map: 'chats_messages'
      // ChatModel does: db.collection('chats').doc(chatId).collection('messages')
      // We'll simulate this by using a composite key or specific MockCollection logic
      // Easier: Store messages in a top-level 'messages' collection with 'chatId' field
      if (this.colName === 'chats' && subColName === 'messages') {
          const col = new MockCollection(this.dbData, 'messages');
          col.where('chatId', '==', this.id);
          // Override add to include chatId
          const originalAdd = col.add.bind(col);
          col.add = async (data) => {
              return originalAdd({ ...data, chatId: this.id });
          };
          return col;
      }
      return new MockCollection(this.dbData, subColName);
  }

  async get() {
    if (!this.dbData[this.colName]) this.dbData[this.colName] = new Map();
    const data = this.dbData[this.colName].get(this.id);
    return {
      exists: !!data,
      id: this.id,
      data: () => data
    };
  }

  async set(data) {
    if (!this.dbData[this.colName]) this.dbData[this.colName] = new Map();
    this.dbData[this.colName].set(this.id, { ...data, id: this.id });
  }

  async update(data) {
    if (!this.dbData[this.colName]) return;
    const existing = this.dbData[this.colName].get(this.id);
    if (existing) {
      // Handle Firestore.FieldValue.increment
      const newData = { ...existing };
      for (const [key, val] of Object.entries(data)) {
          if (val && val.constructor && val.constructor.name === 'NumericIncrementTransform') {
               newData[key] = (newData[key] || 0) + val.operand;
          } else {
               newData[key] = val;
          }
      }
      this.dbData[this.colName].set(this.id, newData);
    }
  }
}

// Mock Auth
const mockAuth = {
  verifyIdToken: async (token) => {
    return {
      uid: 'mock-user-123',
      email: 'mock@example.com',
      firebase: { sign_in_provider: 'anonymous' },
      auth_time: Date.now() / 1000,
      iat: Date.now() / 1000,
      exp: (Date.now() / 1000) + 3600
    };
  }
};

// Mock Storage
const mockStorage = {
    bucket: () => ({
        upload: async () => {},
        file: () => ({
            getSignedUrl: async () => ['https://mock-url.com']
        })
    })
};


// INITIALIZATION LOGIC
if (process.env.NODE_ENV === 'development' && process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PRIVATE_KEY) {
  // Use real Firebase with environment variables
  console.log('🔥 Initializing Firebase with environment variables...');
  
  if (!admin.apps.length) {
    try {
      const serviceAccount = {
        type: "service_account",
        project_id: process.env.FIREBASE_PROJECT_ID,
        private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
        private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        client_email: `firebase-adminsdk-fbsvc@${process.env.FIREBASE_PROJECT_ID}.iam.gserviceaccount.com`,
        client_id: process.env.FIREBASE_CLIENT_ID,
        auth_uri: process.env.FIREBASE_AUTH_URI,
        token_uri: process.env.FIREBASE_TOKEN_URI,
        auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
        client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL
      };

      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: process.env.FIREBASE_PROJECT_ID,
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET
      });
      
      console.log('✅ Firebase Admin initialized with real credentials');
      
      db = admin.firestore();
      auth = admin.auth();
      storage = admin.storage();
      
    } catch (error) {
      console.error('❌ Failed to initialize Firebase Admin:', error.message);
      console.log('⚠️  Falling back to mock mode');
      
      // Fall back to mock mode
      db = new MockFirestore();
      auth = mockAuth;
      storage = mockStorage;
    }
  }
  
} else {
  console.log('⚠️  RUNNING IN MOCK MODE - USING IN-MEMORY DB');
  db = new MockFirestore();
  auth = mockAuth;
  storage = mockStorage;
  
  // Mock Admin types for Timestamps and FieldValue
  admin.firestore.Timestamp = {
      now: () => new Date()
  };
  admin.firestore.FieldValue = {
      increment: (n) => ({ constructor: { name: 'NumericIncrementTransform' }, operand: n }),
      arrayUnion: (el) => [el]
  };
}

module.exports = {
  admin,
  db,
  auth,
  storage
};
