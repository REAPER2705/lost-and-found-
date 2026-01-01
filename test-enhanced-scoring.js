// Test Enhanced Scoring System
// This demonstrates the new semantic categories and fuzzy matching

const {
  CATEGORY_GROUPS,
  StringCleaner,
  MatchingScorer
} = require('./models/firestoreSchema');

console.log('🧪 ENHANCED SCORING SYSTEM TEST');
console.log('='.repeat(50));

// Test 1: Semantic Category Groups
console.log('\n📂 1. SEMANTIC CATEGORY GROUPS:');
console.log('-'.repeat(30));

Object.entries(CATEGORY_GROUPS).forEach(([group, items]) => {
  console.log(`${group}: ${items.slice(0, 5).join(', ')}${items.length > 5 ? '...' : ''}`);
});

// Test 2: String Cleaner
console.log('\n🧹 2. STRING CLEANER TEST:');
console.log('-'.repeat(30));

const testStrings = [
  "Lost my red iPhone with a cracked screen",
  "Found the blue backpack near the library",
  "This is a black leather wallet with scratched surface"
];

testStrings.forEach(str => {
  console.log(`Original: "${str}"`);
  console.log(`Cleaned:  "${StringCleaner.clean(str)}"`);
  console.log(`High-value words: [${StringCleaner.extractHighValueWords(str).join(', ')}]`);
  console.log('');
});

// Test 3: Category Matching
console.log('\n📱 3. CATEGORY MATCHING TEST:');
console.log('-'.repeat(30));

const categoryTests = [
  ['phone', 'iphone'], // Same group
  ['laptop', 'tablet'], // Same group  
  ['backpack', 'bag'], // Same group
  ['wallet', 'keys'], // Same group
  ['phone', 'wallet'], // Different groups
  ['electronics', 'electronics'] // Exact match
];

categoryTests.forEach(([cat1, cat2]) => {
  const result = MatchingScorer.calculateCategoryScore(cat1, cat2);
  console.log(`"${cat1}" vs "${cat2}": ${result.score}/40 points (${result.reason})`);
});

// Test 4: Description Matching with Fuzzy Logic
console.log('\n📝 4. DESCRIPTION MATCHING TEST:');
console.log('-'.repeat(30));

const descriptionTests = [
  [
    "Lost red iPhone with cracked screen and apple sticker",
    "Found red phone with cracked display and apple logo"
  ],
  [
    "Blue backpack with laptop inside",
    "Found blue bag near the library"
  ],
  [
    "Black leather wallet with scratched surface",
    "Found dark wallet made of leather"
  ],
  [
    "Small green notebook with torn pages",
    "Large red book in good condition"
  ]
];

descriptionTests.forEach(([desc1, desc2], index) => {
  console.log(`\nTest ${index + 1}:`);
  console.log(`  Item 1: "${desc1}"`);
  console.log(`  Item 2: "${desc2}"`);
  
  const result = MatchingScorer.calculateDescriptionScore(desc1, desc2);
  console.log(`  Score: ${result.score}/35 points`);
  console.log(`  Reason: ${result.reason}`);
});

// Test 5: Complete Match Scoring
console.log('\n🎯 5. COMPLETE MATCH SCORING TEST:');
console.log('-'.repeat(30));

const item1 = {
  category: 'electronics',
  description: 'Lost red iPhone 13 with cracked screen and apple sticker'
};

const item2 = {
  category: 'phone',
  description: 'Found red smartphone with cracked display and apple logo'
};

const distance = 0.2; // 200 meters

console.log('Lost Item:', item1);
console.log('Found Item:', item2);
console.log(`Distance: ${distance}km`);

const matchResult = MatchingScorer.calculateMatchScore(item1, item2, distance);

console.log('\n📊 SCORING BREAKDOWN:');
console.log(`Category Score: ${matchResult.breakdown.category.score}/40`);
console.log(`  → ${matchResult.breakdown.category.reason}`);
console.log(`Description Score: ${matchResult.breakdown.description.score}/35`);
console.log(`  → ${matchResult.breakdown.description.reason}`);
console.log(`Proximity Score: ${matchResult.breakdown.proximity.score}/30`);
console.log(`  → ${matchResult.breakdown.proximity.reason}`);
console.log(`\n🏆 TOTAL SCORE: ${matchResult.totalScore}/105`);
console.log(`Match Quality: ${matchResult.totalScore >= 70 ? 'HIGH' : matchResult.totalScore >= 40 ? 'MEDIUM' : 'LOW'}`);

// Test 6: Edge Cases
console.log('\n⚠️  6. EDGE CASE TESTS:');
console.log('-'.repeat(30));

const edgeCases = [
  {
    name: 'Exact match',
    item1: { category: 'phone', description: 'black iPhone' },
    item2: { category: 'phone', description: 'black iPhone' },
    distance: 0
  },
  {
    name: 'No similarity',
    item1: { category: 'electronics', description: 'red phone' },
    item2: { category: 'clothing', description: 'blue shirt' },
    distance: 5
  },
  {
    name: 'High-value word match',
    item1: { category: 'accessories', description: 'scratched red wallet with sticker' },
    item2: { category: 'wallet', description: 'red leather wallet scratched with sticker' },
    distance: 0.1
  }
];

edgeCases.forEach(testCase => {
  const result = MatchingScorer.calculateMatchScore(testCase.item1, testCase.item2, testCase.distance);
  console.log(`\n${testCase.name}: ${result.totalScore}/105 points`);
  console.log(`  Reasons: ${result.reasons.join(', ')}`);
});

console.log('\n✅ Enhanced scoring system test complete!');
console.log('\nKey improvements:');
console.log('• Semantic category groups (30/40 points for same group)');
console.log('• String cleaning removes stop words');
console.log('• High-value word matching (+15 points for 2+ matches)');
console.log('• Detailed scoring breakdown for transparency');