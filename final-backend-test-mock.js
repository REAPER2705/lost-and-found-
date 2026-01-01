// Mock Final Backend Test - Lost & Found Matching System
// This version simulates Firebase operations without requiring actual Firebase connection

const { geohashForLocation, distanceBetween } = require('geofire-common');

// Import the enhanced scoring system
const {
  CATEGORY_GROUPS,
  STOP_WORDS,
  HIGH_VALUE_WORDS,
  StringCleaner,
  MatchingScorer
} = require('./models/firestoreSchema');

// Mock user IDs
const USER_A_ID = 'test-user-a-' + Date.now();
const USER_B_ID = 'test-user-b-' + Date.now();

// Mock database to simulate Firestore
const mockDatabase = {
  items: new Map(),
  matches: new Map(),
  nextId: 1
};

/**
 * Mock Firestore Schema with same interface as real one
 */
class MockFirestoreSchema {
  static async addItem(itemData) {
    try {
      const { lat, lng, type, category, description, reporterId, ...otherData } = itemData;

      // Validate required fields
      if (!lat || !lng || !type || !category || !description || !reporterId) {
        throw new Error('Missing required fields: lat, lng, type, category, description, reporterId');
      }

      // Calculate 10-character geohash
      const geohash = geohashForLocation([lat, lng], 10);

      // Create item document
      const id = `item_${mockDatabase.nextId++}`;
      const item = {
        id: id,
        type: type,
        category: category,
        description: description,
        location: { latitude: lat, longitude: lng },
        geohash: geohash,
        timestamp: new Date(),
        reporterId: reporterId,
        status: otherData.status || 'active',
        images: otherData.images || [],
        contactInfo: otherData.contactInfo || null,
        ...otherData
      };

      // Store in mock database
      mockDatabase.items.set(id, item);
      
      console.log(`✅ Mock item added with ID: ${id}, geohash: ${geohash}`);
      
      return {
        success: true,
        id: id,
        item: item
      };
    } catch (error) {
      console.error('Error adding mock item:', error);
      throw error;
    }
  }

  static async getItemById(itemId) {
    try {
      const item = mockDatabase.items.get(itemId);
      return item || null;
    } catch (error) {
      console.error('Error getting mock item by ID:', error);
      throw error;
    }
  }

  static async findProximityMatches(lat, lng, radius, itemType = null) {
    try {
      const center = [lat, lng];
      const radiusInMeters = radius * 1000;
      const matchingItems = [];

      console.log(`🔍 Mock search for items within ${radius}km of [${lat}, ${lng}]`);

      // Search through all items in mock database
      for (const [id, item] of mockDatabase.items) {
        // Filter by type if specified
        if (itemType && item.type !== itemType) {
          continue;
        }

        // Calculate distance
        const itemLat = item.location.latitude;
        const itemLng = item.location.longitude;
        const distanceInMeters = distanceBetween([itemLat, itemLng], center);
        const distanceInKm = distanceInMeters / 1000;
        
        if (distanceInKm <= radius) {
          matchingItems.push({
            ...item,
            distance: distanceInKm
          });
        }
      }

      // Sort by distance (closest first)
      matchingItems.sort((a, b) => a.distance - b.distance);

      console.log(`📍 Found ${matchingItems.length} mock items within ${radius}km`);
      
      return matchingItems;
    } catch (error) {
      console.error('Error finding mock proximity matches:', error);
      throw error;
    }
  }

  static async createMatch(matchData) {
    try {
      const id = `match_${mockDatabase.nextId++}`;
      const match = {
        id: id,
        lostItemId: matchData.lostItemId,
        foundItemId: matchData.foundItemId,
        score: matchData.score,
        status: matchData.status || 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
        matchedBy: matchData.matchedBy || 'system'
      };

      mockDatabase.matches.set(id, match);
      
      return {
        success: true,
        id: id,
        match: match
      };
    } catch (error) {
      console.error('Error creating mock match:', error);
      throw error;
    }
  }
}

/**
 * Enhanced match checking function with confidence scoring
 */
async function matchNewItem(newItemId) {
  try {
    console.log(`🔍 Starting match analysis for item: ${newItemId}`);
    
    // Get the newly created item
    const newItem = await MockFirestoreSchema.getItemById(newItemId);
    if (!newItem) {
      console.log('❌ New item not found');
      return null;
    }

    console.log(`📍 Analyzing ${newItem.type} item: "${newItem.description}"`);
    console.log(`   Location: [${newItem.location.latitude}, ${newItem.location.longitude}]`);
    console.log(`   Category: ${newItem.category}`);
    
    // Determine what type of items to search for matches
    const searchType = newItem.type === 'lost' ? 'found' : 'lost';
    
    // Find potential matches within 1km radius (close proximity for testing)
    const potentialMatches = await MockFirestoreSchema.findProximityMatches(
      newItem.location.latitude,
      newItem.location.longitude,
      1, // 1km radius for testing
      searchType
    );

    console.log(`🎯 Found ${potentialMatches.length} potential ${searchType} matches within 1km`);
    
    if (potentialMatches.length === 0) {
      console.log('📭 No potential matches found');
      return null;
    }

    // Calculate confidence scores for each match using enhanced scoring
    const scoredMatches = potentialMatches.map(match => {
      const scoreResult = MatchingScorer.calculateMatchScore(newItem, match, match.distance);
      
      return {
        ...match,
        confidenceScore: scoreResult.totalScore,
        matchReasons: scoreResult.reasons,
        scoreBreakdown: scoreResult.breakdown
      };
    });

    // Sort by confidence score (highest first)
    scoredMatches.sort((a, b) => b.confidenceScore - a.confidenceScore);

    console.log('\n📊 Match Analysis Results:');
    console.log('='.repeat(50));

    scoredMatches.forEach((match, index) => {
      console.log(`\n${index + 1}. Match ID: ${match.id}`);
      console.log(`   Description: "${match.description}"`);
      console.log(`   Distance: ${match.distance.toFixed(3)}km`);
      console.log(`   Confidence Score: ${match.confidenceScore}/100`);
      console.log(`   Score Breakdown:`);
      console.log(`     • Category: ${match.scoreBreakdown.category.score}/40 (${match.scoreBreakdown.category.reason})`);
      console.log(`     • Description: ${match.scoreBreakdown.description.score}/35 (${match.scoreBreakdown.description.reason})`);
      console.log(`     • Proximity: ${match.scoreBreakdown.proximity.score}/30 (${match.scoreBreakdown.proximity.reason})`);
      console.log(`   Match Reasons: ${match.matchReasons.join(', ')}`);
    });

    // Return the best match if confidence score > 0
    const bestMatch = scoredMatches[0];
    if (bestMatch && bestMatch.confidenceScore > 0) {
      console.log(`\n✅ BEST MATCH FOUND!`);
      console.log(`   Match ID: ${bestMatch.id}`);
      console.log(`   Confidence Score: ${bestMatch.confidenceScore}`);
      
      // Create match record in database
      const matchRecord = await MockFirestoreSchema.createMatch({
        lostItemId: newItem.type === 'lost' ? newItem.id : bestMatch.id,
        foundItemId: newItem.type === 'found' ? newItem.id : bestMatch.id,
        score: bestMatch.confidenceScore,
        status: 'pending',
        matchedBy: 'system'
      });

      return {
        matchId: matchRecord.id,
        confidenceScore: bestMatch.confidenceScore,
        matchDetails: bestMatch
      };
    }

    console.log('\n❌ No matches with sufficient confidence found');
    return null;

  } catch (error) {
    console.error('❌ Error in match analysis:', error);
    throw error;
  }
}

/**
 * Main test function
 */
async function runFinalBackendTest() {
  console.log('🧪 MOCK FINAL BACKEND TEST - Lost & Found Matching System');
  console.log('='.repeat(60));
  console.log(`Test started at: ${new Date().toISOString()}\n`);

  try {
    // Step 1: User A reports a lost blue backpack
    console.log('👤 STEP 1: User A reports lost item');
    console.log('-'.repeat(40));
    
    const lostItemData = {
      lat: 40.7128,
      lng: -74.0060,
      type: 'lost',
      category: 'bags',
      description: 'Lost Blue Backpack with laptop inside',
      reporterId: USER_A_ID,
      images: ['lost-backpack.jpg'],
      contactInfo: { email: 'usera@example.com' }
    };

    console.log(`📍 Location: [${lostItemData.lat}, ${lostItemData.lng}] (NYC Financial District)`);
    console.log(`📝 Description: "${lostItemData.description}"`);
    
    const lostItemResult = await MockFirestoreSchema.addItem(lostItemData);
    
    if (!lostItemResult.success) {
      throw new Error('Failed to create lost item');
    }
    
    console.log(`✅ Lost item created with ID: ${lostItemResult.id}`);
    console.log(`🔗 Geohash: ${lostItemResult.item.geohash}`);

    // Wait a moment to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 100));

    // Step 2: User B reports a found backpack nearby
    console.log('\n👤 STEP 2: User B reports found item');
    console.log('-'.repeat(40));
    
    const foundItemData = {
      lat: 40.7130,
      lng: -74.0062,
      type: 'found',
      category: 'bags',
      description: 'Found Backpack near Wall Street, blue color',
      reporterId: USER_B_ID,
      images: ['found-backpack.jpg'],
      contactInfo: { phone: '555-0123' }
    };

    console.log(`📍 Location: [${foundItemData.lat}, ${foundItemData.lng}] (Very close to lost item)`);
    console.log(`📝 Description: "${foundItemData.description}"`);
    
    const foundItemResult = await MockFirestoreSchema.addItem(foundItemData);
    
    if (!foundItemResult.success) {
      throw new Error('Failed to create found item');
    }
    
    console.log(`✅ Found item created with ID: ${foundItemResult.id}`);
    console.log(`🔗 Geohash: ${foundItemResult.item.geohash}`);

    // Step 3: Run match analysis on the found item
    console.log('\n🔍 STEP 3: Running match analysis');
    console.log('-'.repeat(40));
    
    const matchResult = await matchNewItem(foundItemResult.id);

    // Step 4: Evaluate results
    console.log('\n🏆 FINAL RESULTS');
    console.log('='.repeat(30));
    
    if (matchResult && matchResult.matchId && matchResult.confidenceScore > 0) {
      console.log('🎉 SUCCESS! Match found with the following criteria:');
      console.log(`   ✅ Match ID: ${matchResult.matchId}`);
      console.log(`   ✅ Confidence Score: ${matchResult.confidenceScore} (> 0)`);
      console.log(`   📊 Match Quality: ${matchResult.confidenceScore >= 70 ? 'High' : matchResult.confidenceScore >= 40 ? 'Medium' : 'Low'}`);
      
      console.log('\n📋 Test Summary:');
      console.log(`   • Lost item ID: ${lostItemResult.id}`);
      console.log(`   • Found item ID: ${foundItemResult.id}`);
      console.log(`   • Match record ID: ${matchResult.matchId}`);
      console.log(`   • Distance between items: ${matchResult.matchDetails.distance.toFixed(3)}km`);
      console.log(`   • Match reasons: ${matchResult.matchDetails.matchReasons.join(', ')}`);
      
      return true;
    } else {
      console.log('❌ FAILURE! No match found or confidence score is 0');
      console.log('   This indicates an issue with the matching algorithm');
      return false;
    }

  } catch (error) {
    console.error('🚨 TEST FAILED with error:', error.message);
    console.error('Stack trace:', error.stack);
    return false;
  }
}

// Run the test
if (require.main === module) {
  runFinalBackendTest()
    .then(success => {
      console.log('\n' + '='.repeat(60));
      console.log(`🏁 Test completed at: ${new Date().toISOString()}`);
      console.log(`Result: ${success ? '✅ PASSED' : '❌ FAILED'}`);
      console.log('\n📝 Note: This is a mock test. To run with real Firebase:');
      console.log('1. Enable Firestore API in Firebase Console');
      console.log('2. Run: npm run test-final');
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error);
      process.exit(1);
    });
}

module.exports = { runFinalBackendTest, matchNewItem };