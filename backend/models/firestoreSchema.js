const { db, admin } = require('../firebaseConfig');
const { 
  geohashForLocation, 
  geohashQueryBounds, 
  distanceBetween 
} = require('geofire-common');

/**
 * Firestore Collections Schema and Helper Functions
 */
class FirestoreSchema {
  
  /**
   * Add item to Firestore with geohash calculation
   * @param {Object} itemData - Item data including lat, lng, type, category, description, reporterId
   * @returns {Object} - Success response with item ID and data
   */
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
      const item = {
        type: type, // 'lost' or 'found'
        category: category,
        description: description,
        location: new admin.firestore.GeoPoint(lat, lng),
        geohash: geohash,
        timestamp: admin.firestore.Timestamp.now(),
        reporterId: reporterId,
        status: otherData.status || 'active',
        images: otherData.images || [],
        contactInfo: otherData.contactInfo || null,
        ...otherData
      };

      // Add to Firestore
      const docRef = await db.collection('items').add(item);
      
      console.log(`Item added with ID: ${docRef.id}, geohash: ${geohash}`);
      
      return {
        success: true,
        id: docRef.id,
        item: { 
          id: docRef.id, 
          ...item,
          // Convert GeoPoint back to lat/lng for response
          location: { latitude: lat, longitude: lng }
        }
      };
    } catch (error) {
      console.error('Error adding item:', error);
      throw error;
    }
  }

  /**
   * Find items within proximity using geohash queries
   * @param {number} lat - Latitude
   * @param {number} lng - Longitude  
   * @param {number} radius - Radius in kilometers
   * @param {string} itemType - Optional filter by 'lost' or 'found'
   * @returns {Array} - Array of matching items with distance
   */
  static async findProximityMatches(lat, lng, radius, itemType = null) {
    try {
      const center = [lat, lng];
      const radiusInMeters = radius * 1000;

      // Get geohash query bounds for the radius
      const bounds = geohashQueryBounds(center, radiusInMeters);
      const promises = [];

      console.log(`Searching for items within ${radius}km of [${lat}, ${lng}]`);
      console.log(`Geohash bounds: ${bounds.length} queries needed`);

      // Create queries for each geohash bound
      for (const b of bounds) {
        // Simple geohash range query without additional filters
        let query = db.collection('items')
          .orderBy('geohash')
          .startAt(b[0])
          .endAt(b[1]);

        promises.push(query.get());
      }

      // Execute all queries in parallel
      const snapshots = await Promise.all(promises);
      const matchingItems = [];
      const seenIds = new Set(); // Prevent duplicates

      // Process results from all queries
      for (const snap of snapshots) {
        for (const doc of snap.docs) {
          // Skip if we've already processed this document
          if (seenIds.has(doc.id)) {
            continue;
          }
          seenIds.add(doc.id);

          const data = doc.data();
          
          // Apply type filter in memory (after fetching)
          if (itemType && data.type !== itemType) {
            continue;
          }
          
          const itemLat = data.location.latitude;
          const itemLng = data.location.longitude;

          // Calculate actual distance to verify it's within radius
          const distanceInKm = distanceBetween([itemLat, itemLng], center) / 1000;

          // Only include items within the specified radius
          if (distanceInKm <= radius) {
            matchingItems.push({
              id: doc.id,
              ...data,
              distance: distanceInKm,
              location: { latitude: itemLat, longitude: itemLng }
            });
          }
        }
      }

      // Sort by distance (closest first)
      matchingItems.sort((a, b) => a.distance - b.distance);

      console.log(`Found ${matchingItems.length} items within ${radius}km`);
      return matchingItems;

    } catch (error) {
      console.error('Error finding proximity matches:', error);
      throw error;
    }
  }

  /**
   * Get item by ID
   */
  static async getItemById(itemId) {
    try {
      const doc = await db.collection('items').doc(itemId).get();
      
      if (!doc.exists) {
        return null;
      }
      
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        location: {
          latitude: data.location.latitude,
          longitude: data.location.longitude
        }
      };
    } catch (error) {
      console.error('Error getting item by ID:', error);
      throw error;
    }
  }

  /**
   * Get user's items
   */
  static async getUserItems(userId) {
    try {
      const snapshot = await db.collection('items')
        .where('reporterId', '==', userId)
        .orderBy('timestamp', 'desc')
        .get();
      
      const items = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        items.push({
          id: doc.id,
          ...data,
          location: {
            latitude: data.location.latitude,
            longitude: data.location.longitude
          }
        });
      });
      
      return items;
    } catch (error) {
      console.error('Error getting user items:', error);
      throw error;
    }
  }

  /**
   * Create match between items
   */
  static async createMatch(matchData) {
    try {
      const match = {
        ...matchData,
        timestamp: admin.firestore.Timestamp.now(),
        status: 'pending'
      };
      
      const docRef = await db.collection('matches').add(match);
      
      return {
        success: true,
        id: docRef.id,
        match: { id: docRef.id, ...match }
      };
    } catch (error) {
      console.error('Error creating match:', error);
      throw error;
    }
  }

  /**
   * Create chat room
   */
  static async createChatRoom(chatData) {
    try {
      const chatRoom = {
        ...chatData,
        createdAt: admin.firestore.Timestamp.now(),
        status: 'active'
      };
      
      const docRef = await db.collection('chat_rooms').add(chatRoom);
      
      return {
        success: true,
        id: docRef.id,
        chatRoom: { id: docRef.id, ...chatRoom }
      };
    } catch (error) {
      console.error('Error creating chat room:', error);
      throw error;
    }
  }
}

module.exports = { FirestoreSchema };