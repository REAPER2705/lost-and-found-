// Final Backend Test - Lost & Found Matching System
// This script tests the complete workflow of reporting items and finding matches

require('dotenv').config();
const { FirestoreSchema } = require('./models/firestoreSchema');

// Mock user IDs (in real app these would come from Firebase Auth)
const USER_A_ID = 'test-user-a-' + Date.now();
const USER_B_ID = 'test-user-b-' + Date.now();

/**
 * Enhanced match checking function with confidence scoring
 * This replaces the placeholder checkMatches function
 */
async function matchNewItem(newItemId) {
  try {
    console.log(`🔍 Starting match analysis for item: ${newItemId}`);
    
    // Get the newly created item
    const newItem = await FirestoreSchema.getItemById(newItemId);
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
    const potentialMatches = await FirestoreSchema.findProximityMatches(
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

    // Calculate confidence scores for each match
    const scoredMatches = potentialMatches.map(match => {
      let confidenceScore = 0;
      const reasons = [];

      // Category matching (40 points)
      if (match.category.toLowerCase() === newItem.category.toLowerCase()) {
        confidenceScore += 40;
        reasons.push('Category match');
      }

      // Description similarity (30 points)
      const newDesc = newItem.description.toLowerCase();
      const matchDesc = match.description.toLowerCase();
      
      // Simple keyword matching
      const newWords = newDesc.split(' ');
      const matchWords = matchDesc.split(' ');
      const commonWords = newWords.filter(word => 
        word.length > 2 && matchWords.includes(word)
      );
      
      if (commonWords.length > 0) {
        const similarity = (commonWords.length / Math.max(newWords.length, matchWords.length)) * 30;
        confidenceScore += similarity;
        reasons.push(`Description similarity (${commonWords.join(', ')})`);
      }

      // Proximity bonus (30 points max, decreases with distance)
      const proximityScore = Math.max(0, 30 - (match.distance * 10));
      confidenceScore += proximityScore;
      reasons.push(`Proximity (${match.distance.toFixed(3)}km away)`);

      return {
        ...match,
        confidenceScore: Math.round(confidenceScore),
        matchReasons: reasons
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
      console.log(`   Reasons: ${match.matchReasons.join(', ')}`);
    });

    // Return the best match if confidence score > 0
    const bestMatch = scoredMatches[0];
    if (bestMatch && bestMatch.confidenceScore > 0) {
      console.log(`\n✅ BEST MATCH FOUND!`);
      console.log(`   Match ID: ${bestMatch.id}`);
      console.log(`   Confidence Score: ${bestMatch.confidenceScore}`);
      
      // Create match record in database
      const matchRecord = await FirestoreSchema.createMatch({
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
  console.log('🧪 FINAL BACKEND TEST - Lost & Found Matching System');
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
    
    const lostItemResult = await FirestoreSchema.addItem(lostItemData);
    
    if (!lostItemResult.success) {
      throw new Error('Failed to create lost item');
    }
    
    console.log(`✅ Lost item created with ID: ${lostItemResult.id}`);
    console.log(`🔗 Geohash: ${lostItemResult.item.geohash}`);

    // Wait a moment to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 1000));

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
    
    const foundItemResult = await FirestoreSchema.addItem(foundItemData);
    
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
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error);
      process.exit(1);
    });
}

module.exports = { runFinalBackendTest, matchNewItem };