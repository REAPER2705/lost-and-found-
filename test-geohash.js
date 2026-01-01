// Test script to demonstrate geohashing functionality
// Run with: node test-geohash.js

const { geohashForLocation, geohashQueryBounds, distanceBetween } = require('geofire-common');

console.log('🗺️  Geohashing Test for Lost & Found Backend\n');

// Test coordinates (New York City area)
const testLocations = [
  { name: 'Times Square', lat: 40.7580, lng: -73.9855 },
  { name: 'Central Park', lat: 40.7829, lng: -73.9654 },
  { name: 'Brooklyn Bridge', lat: 40.7061, lng: -73.9969 },
  { name: 'Statue of Liberty', lat: 40.6892, lng: -74.0445 }
];

console.log('📍 Test Locations:');
testLocations.forEach((loc, index) => {
  const geohash = geohashForLocation([loc.lat, loc.lng], 10);
  console.log(`${index + 1}. ${loc.name}: [${loc.lat}, ${loc.lng}] → ${geohash}`);
});

console.log('\n🔍 Proximity Search Test:');
const searchCenter = testLocations[0]; // Times Square
const searchRadius = 5; // 5km

console.log(`Searching within ${searchRadius}km of ${searchCenter.name} [${searchCenter.lat}, ${searchCenter.lng}]`);

// Get geohash bounds for the search
const bounds = geohashQueryBounds([searchCenter.lat, searchCenter.lng], searchRadius * 1000);
console.log(`\nGeohash query bounds (${bounds.length} queries needed):`);
bounds.forEach((bound, index) => {
  console.log(`  Query ${index + 1}: ${bound[0]} to ${bound[1]}`);
});

console.log('\n📏 Distance calculations:');
testLocations.forEach((loc, index) => {
  if (index === 0) return; // Skip the search center itself
  
  const distance = distanceBetween([searchCenter.lat, searchCenter.lng], [loc.lat, loc.lng]);
  const distanceKm = (distance / 1000).toFixed(2);
  const withinRadius = distance <= (searchRadius * 1000);
  
  console.log(`  ${loc.name}: ${distanceKm}km ${withinRadius ? '✅ WITHIN' : '❌ OUTSIDE'} radius`);
});

console.log('\n🧪 Geohash Precision Test:');
const precisionLevels = [1, 3, 5, 7, 10, 12];
const testPoint = [40.7580, -73.9855]; // Times Square

console.log('Geohash precision levels for Times Square:');
precisionLevels.forEach(precision => {
  const hash = geohashForLocation(testPoint, precision);
  console.log(`  ${precision} chars: ${hash}`);
});

console.log('\n✅ Geohashing test complete!');
console.log('\nTo test with real data:');
console.log('1. Set up your Firebase credentials in .env');
console.log('2. Run: npm run dev');
console.log('3. POST to /api/items with lat/lng data');
console.log('4. GET from /api/items/nearby?lat=40.7580&lng=-73.9855&radius=5');