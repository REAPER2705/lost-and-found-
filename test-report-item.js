// Test script for the /report-item endpoint
// This demonstrates how to use the API

const testReportItem = async () => {
  console.log('🧪 Testing /report-item endpoint\n');

  // Sample item data
  const testItems = [
    {
      lat: 40.7580,
      lng: -73.9855,
      type: 'lost',
      category: 'electronics',
      description: 'Black iPhone 13 with blue case, lost near Times Square',
      images: ['image1.jpg'],
      contactInfo: { phone: '555-0123' }
    },
    {
      lat: 40.7829,
      lng: -73.9654,
      type: 'found',
      category: 'electronics', 
      description: 'Found iPhone with cracked screen in Central Park',
      images: ['image2.jpg']
    },
    {
      lat: 40.7061,
      lng: -73.9969,
      type: 'lost',
      category: 'accessories',
      description: 'Brown leather wallet with ID cards',
      contactInfo: { email: 'user@example.com' }
    }
  ];

  console.log('📝 Sample requests for /report-item:');
  console.log('='.repeat(50));

  testItems.forEach((item, index) => {
    console.log(`\n${index + 1}. Report ${item.type} ${item.category}:`);
    console.log('POST /report-item');
    console.log('Headers: { "Authorization": "Bearer <firebase-id-token>" }');
    console.log('Body:', JSON.stringify(item, null, 2));
  });

  console.log('\n📋 Expected Response Format:');
  console.log('='.repeat(30));
  console.log(`{
  "success": true,
  "item": {
    "id": "generated-firestore-id",
    "type": "lost",
    "category": "electronics", 
    "description": "Black iPhone 13...",
    "location": { "latitude": 40.7580, "longitude": -73.9855 },
    "geohash": "dr5regw3p6",
    "timestamp": "2024-01-01T12:00:00Z",
    "reporterId": "firebase-user-id",
    "status": "active",
    "images": ["image1.jpg"]
  },
  "message": "Item reported successfully",
  "potentialMatches": 2,
  "matchCheckCompleted": true
}`);

  console.log('\n🔍 Automatic Match Checking:');
  console.log('='.repeat(35));
  console.log('After saving each item, the server automatically:');
  console.log('1. Calls checkMatches(newItemId)');
  console.log('2. Searches for opposite type items (lost ↔ found)');
  console.log('3. Finds items within 5km radius');
  console.log('4. Returns potential match count in response');
  console.log('5. Logs detailed match information to console');

  console.log('\n⚠️  Error Handling:');
  console.log('='.repeat(20));
  console.log('Missing fields → 400 Bad Request');
  console.log('Invalid coordinates → 400 Bad Request');
  console.log('Invalid type → 400 Bad Request');
  console.log('No auth token → 401 Unauthorized');
  console.log('Server error → 500 Internal Server Error');

  console.log('\n🚀 To test with real requests:');
  console.log('='.repeat(30));
  console.log('1. Start server: npm run dev');
  console.log('2. Get Firebase ID token from frontend');
  console.log('3. Use curl or Postman:');
  console.log(`
curl -X POST http://localhost:3000/report-item \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_FIREBASE_ID_TOKEN" \\
  -d '{
    "lat": 40.7580,
    "lng": -73.9855,
    "type": "lost",
    "category": "electronics",
    "description": "Black iPhone 13 with blue case"
  }'`);
};

// Run the test
testReportItem().catch(console.error);