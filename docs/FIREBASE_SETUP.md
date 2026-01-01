# Firebase Setup Instructions

To run the real backend test, you need to enable the Firestore API in your Firebase project.

## Steps to Enable Firestore API:

1. **Go to Firebase Console**: https://console.firebase.google.com/
2. **Select your project**: `global-lost-found`
3. **Enable Firestore API**: Visit https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=global-lost-found
4. **Click "Enable"** button
5. **Wait a few minutes** for the API to propagate

## Alternative Method:

1. In Firebase Console, go to **Firestore Database**
2. Click **"Create database"**
3. Choose **"Start in test mode"** (for development)
4. Select a location (e.g., `us-central1`)
5. Click **"Done"**

## After Enabling Firestore:

Run the real test:
```bash
npm run test-final
```

## Current Status:

✅ **Mock Test**: `npm run test-mock` - **PASSES** (79% confidence score)
⏳ **Real Test**: `npm run test-final` - Waiting for Firestore API to be enabled

## Test Results Expected:

When Firestore is enabled, the test should:
1. Create a "Lost Blue Backpack" item at [40.7128, -74.0060]
2. Create a "Found Backpack" item at [40.7130, -74.0062] (very close)
3. Find a match with confidence score > 0
4. Log the matchId and confidenceScore
5. **PASS** the test

The matching algorithm scores based on:
- **Category match** (40 points) - Both are "bags" ✅
- **Description similarity** (30 points) - "backpack" and "blue" keywords ✅  
- **Proximity bonus** (30 points) - Items are very close together ✅

Expected confidence score: **~79/100** (High quality match)