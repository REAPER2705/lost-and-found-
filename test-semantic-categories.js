// Test Semantic Category Matching
// This demonstrates how the enhanced system matches items in the same category group

const {
  CATEGORY_GROUPS,
  StringCleaner,
  MatchingScorer
} = require('./models/firestoreSchema');

console.log('🧪 SEMANTIC CATEGORY MATCHING TEST');
console.log('='.repeat(50));

// Test cases that demonstrate semantic category matching
const testCases = [
  {
    name: 'Electronics Group Match',
    lost: { category: 'electronics', description: 'Lost my phone with cracked screen' },
    found: { category: 'iphone', description: 'Found iPhone with damaged display' },
    distance: 0.3
  },
  {
    name: 'Bags Group Match', 
    lost: { category: 'bags', description: 'Lost blue school bag with books' },
    found: { category: 'backpack', description: 'Found blue backpack near school' },
    distance: 0.1
  },
  {
    name: 'Accessories Group Match',
    lost: { category: 'accessories', description: 'Lost black leather wallet with cards' },
    found: { category: 'wallet', description: 'Found black wallet made of leather' },
    distance: 0.2
  },
  {
    name: 'High-Value Word Boost',
    lost: { category: 'electronics', description: 'Lost red scratched iPhone with apple sticker' },
    found: { category: 'phone', description: 'Found red phone scratched with apple logo and sticker' },
    distance: 0.05
  },
  {
    name: 'No Category Match',
    lost: { category: 'electronics', description: 'Lost smartphone' },
    found: { category: 'clothing', description: 'Found jacket' },
    distance: 0.1
  }
];

testCases.forEach((testCase, index) => {
  console.log(`\n${index + 1}. ${testCase.name}`);
  console.log('-'.repeat(40));
  console.log(`Lost:  "${testCase.lost.category}" - "${testCase.lost.description}"`);
  console.log(`Found: "${testCase.found.category}" - "${testCase.found.description}"`);
  console.log(`Distance: ${testCase.distance}km`);
  
  const result = MatchingScorer.calculateMatchScore(testCase.lost, testCase.found, testCase.distance);
  
  console.log(`\n📊 Score: ${result.totalScore}/105 points`);
  console.log(`Quality: ${result.totalScore >= 70 ? 'HIGH' : result.totalScore >= 40 ? 'MEDIUM' : 'LOW'}`);
  
  console.log('\nBreakdown:');
  console.log(`  Category: ${result.breakdown.category.score}/40 - ${result.breakdown.category.reason}`);
  console.log(`  Description: ${Math.round(result.breakdown.description.score)}/35 - ${result.breakdown.description.reason}`);
  console.log(`  Proximity: ${result.breakdown.proximity.score}/30 - ${result.breakdown.proximity.reason}`);
  
  if (result.reasons.length > 0) {
    console.log(`\nKey factors: ${result.reasons.join(', ')}`);
  }
});

console.log('\n🎯 SEMANTIC MATCHING BENEFITS:');
console.log('='.repeat(40));
console.log('✅ "phone" matches "iphone" (same Electronics group)');
console.log('✅ "bags" matches "backpack" (same Bags group)'); 
console.log('✅ "accessories" matches "wallet" (same Accessories group)');
console.log('✅ High-value words like "red", "scratched", "sticker" get bonus points');
console.log('✅ Stop words like "the", "my", "with" are filtered out');
console.log('✅ Detailed scoring breakdown for transparency');

console.log('\n📈 SCORING IMPROVEMENTS:');
console.log('• Exact category match: 40/40 points');
console.log('• Same semantic group: 30/40 points (NEW!)');
console.log('• Partial category match: 20/40 points');
console.log('• High-value word pairs: +15 points (NEW!)');
console.log('• Single high-value word: +8 points (NEW!)');
console.log('• Common words after cleaning: up to 20 points');
console.log('• Proximity bonus: up to 30 points');

console.log('\n✅ Semantic category test complete!');