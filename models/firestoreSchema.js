const { db, admin } = require('../firebaseConfig');
const { 
  geohashForLocation, 
  geohashQueryBounds, 
  distanceBetween 
} = require('geofire-common');

/**
 * Semantic category groups for better matching
 */
const CATEGORY_GROUPS = {
  'Electronics': ['electronics', 'phone', 'laptop', 'tablet', 'camera', 'headphones', 'charger', 'iphone', 'android', 'computer', 'ipad', 'smartphone', 'mobile', 'earbuds', 'airpods'],
  'Accessories': ['accessories', 'wallet', 'keys', 'glasses', 'sunglasses', 'watch', 'jewelry', 'ring', 'necklace', 'bracelet', 'purse', 'handbag'],
  'Bags': ['bags', 'backpack', 'bag', 'suitcase', 'luggage', 'briefcase', 'tote', 'messenger', 'duffel', 'gym bag', 'school bag'],
  'Clothing': ['clothing', 'jacket', 'coat', 'shirt', 'pants', 'dress', 'shoes', 'sneakers', 'boots', 'hat', 'cap', 'scarf', 'gloves'],
  'Documents': ['documents', 'passport', 'license', 'id', 'card', 'certificate', 'paper', 'document', 'ticket', 'receipt'],
  'Sports': ['sports', 'ball', 'racket', 'bike', 'bicycle', 'skateboard', 'helmet', 'equipment', 'gear'],
  'Personal': ['personal', 'book', 'notebook', 'pen', 'pencil', 'umbrella', 'bottle', 'cup', 'mug', 'toy', 'stuffed animal']
};

/**
 * Common words to remove during text cleaning
 */
const STOP_WORDS = [
  'a', 'an', 'the', 'is', 'was', 'are', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
  'may', 'might', 'must', 'can', 'cannot', 'i', 'you', 'he', 'she', 'it', 'we', 'they',
  'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his', 'her', 'its', 'our', 'their',
  'this', 'that', 'these', 'those', 'in', 'on', 'at', 'by', 'for', 'with', 'without',
  'to', 'from', 'up', 'down', 'out', 'off', 'over', 'under', 'again', 'further',
  'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'any',
  'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor',
  'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'now'
];

/**
 * High-value descriptive words that indicate specific characteristics
 */
const HIGH_VALUE_WORDS = [
  // Colors
  'red', 'blue', 'green', 'yellow', 'black', 'white', 'brown', 'gray', 'grey', 'pink', 'purple', 'orange',
  // Conditions
  'scratched', 'cracked', 'broken', 'damaged', 'new', 'old', 'worn', 'torn', 'stained',
  // Brands
  'apple', 'samsung', 'nike', 'adidas', 'sony', 'canon', 'dell', 'hp', 'lenovo', 'microsoft',
  // Materials
  'leather', 'plastic', 'metal', 'fabric', 'cotton', 'denim', 'silk', 'wool',
  // Sizes
  'small', 'medium', 'large', 'tiny', 'huge', 'mini', 'compact',
  // Distinctive features
  'sticker', 'logo', 'pattern', 'stripe', 'polka', 'floral', 'solid', 'transparent', 'clear',
  // Numbers and letters
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'one', 'two', 'three', 'four', 'five'
];

/**
 * String cleaner utility
 */
class StringCleaner {
  /**
   * Clean and normalize text for comparison
   */
  static clean(text) {
    if (!text || typeof text !== 'string') return '';
    
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // Replace punctuation with spaces
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim()
      .split(' ')
      .filter(word => word.length > 0 && !STOP_WORDS.includes(word))
      .join(' ');
  }

  /**
   * Extract high-value words from text
   */
  static extractHighValueWords(text) {
    const cleaned = this.clean(text);
    const words = cleaned.split(' ');
    return words.filter(word => HIGH_VALUE_WORDS.includes(word));
  }

  /**
   * Get all words from cleaned text
   */
  static getWords(text) {
    const cleaned = this.clean(text);
    return cleaned.split(' ').filter(word => word.length > 0);
  }
}

/**
 * Enhanced scoring system for item matching
 */
class MatchingScorer {
  /**
   * Find which category group a category belongs to
   */
  static findCategoryGroup(category) {
    const cleanCategory = category.toLowerCase().trim();
    
    for (const [groupName, keywords] of Object.entries(CATEGORY_GROUPS)) {
      // Check if the category exactly matches any keyword
      if (keywords.includes(cleanCategory)) {
        return groupName;
      }
      
      // Check if any keyword is contained in the category or vice versa
      if (keywords.some(keyword => 
        cleanCategory.includes(keyword) || keyword.includes(cleanCategory)
      )) {
        return groupName;
      }
    }
    return null;
  }

  /**
   * Calculate category matching score
   */
  static calculateCategoryScore(category1, category2) {
    const clean1 = category1.toLowerCase();
    const clean2 = category2.toLowerCase();

    // Exact match gets full points
    if (clean1 === clean2) {
      return { score: 40, reason: 'Exact category match' };
    }

    // Check if both categories are in the same semantic group
    const group1 = this.findCategoryGroup(category1);
    const group2 = this.findCategoryGroup(category2);

    if (group1 && group2 && group1 === group2) {
      return { score: 30, reason: `Same category group (${group1})` };
    }

    // Check for partial matches within category names
    if (clean1.includes(clean2) || clean2.includes(clean1)) {
      return { score: 20, reason: 'Partial category match' };
    }

    return { score: 0, reason: 'No category match' };
  }

  /**
   * Calculate description similarity score with fuzzy matching
   */
  static calculateDescriptionScore(desc1, desc2) {
    const words1 = StringCleaner.getWords(desc1);
    const words2 = StringCleaner.getWords(desc2);
    const highValue1 = StringCleaner.extractHighValueWords(desc1);
    const highValue2 = StringCleaner.extractHighValueWords(desc2);

    let score = 0;
    const reasons = [];

    // Basic word overlap (up to 20 points)
    const commonWords = words1.filter(word => words2.includes(word));
    if (commonWords.length > 0) {
      const similarity = (commonWords.length / Math.max(words1.length, words2.length)) * 20;
      score += similarity;
      reasons.push(`Common words: ${commonWords.slice(0, 3).join(', ')}${commonWords.length > 3 ? '...' : ''}`);
    }

    // High-value word matching (up to 15 points bonus)
    const commonHighValue = highValue1.filter(word => highValue2.includes(word));
    if (commonHighValue.length >= 2) {
      score += 15;
      reasons.push(`High-value matches: ${commonHighValue.join(', ')}`);
    } else if (commonHighValue.length === 1) {
      score += 8;
      reasons.push(`High-value match: ${commonHighValue[0]}`);
    }

    // Length similarity bonus (up to 5 points)
    const lengthDiff = Math.abs(words1.length - words2.length);
    if (lengthDiff <= 2) {
      score += 5;
      reasons.push('Similar description length');
    }

    return {
      score: Math.min(score, 35), // Cap at 35 points total
      reason: reasons.join(', ') || 'No description similarity'
    };
  }

  /**
   * Calculate proximity score based on distance
   */
  static calculateProximityScore(distance) {
    // 30 points max, decreases with distance
    const score = Math.max(0, 30 - (distance * 10));
    let quality = 'Far';
    
    if (distance < 0.1) quality = 'Same location';
    else if (distance < 0.5) quality = 'Very close';
    else if (distance < 1) quality = 'Close';
    else if (distance < 2) quality = 'Nearby';
    else if (distance < 5) quality = 'Moderate distance';

    return {
      score: Math.round(score),
      reason: `${quality} (${distance.toFixed(3)}km)`
    };
  }

  /**
   * Calculate overall match score between two items
   */
  static calculateMatchScore(item1, item2, distance) {
    const categoryResult = this.calculateCategoryScore(item1.category, item2.category);
    const descriptionResult = this.calculateDescriptionScore(item1.description, item2.description);
    const proximityResult = this.calculateProximityScore(distance);

    const totalScore = categoryResult.score + descriptionResult.score + proximityResult.score;

    return {
      totalScore: Math.round(totalScore),
      breakdown: {
        category: categoryResult,
        description: descriptionResult,
        proximity: proximityResult
      },
      reasons: [
        categoryResult.reason,
        descriptionResult.reason,
        proximityResult.reason
      ].filter(reason => reason && reason !== 'No category match' && reason !== 'No description similarity')
    };
  }
}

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
        let query = db.collection('items')
          .orderBy('geohash')
          .startAt(b[0])
          .endAt(b[1]);

        // Add type filter if specified
        if (itemType) {
          // Note: This creates a compound query, ensure you have the right index
          query = query.where('type', '==', itemType);
        }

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
          const itemLat = data.location.latitude;
          const itemLng = data.location.longitude;

          // Calculate actual distance to verify it's within radius
          const distanceInMeters = distanceBetween([itemLat, itemLng], center);
          const distanceInKm = distanceInMeters / 1000;
          
          if (distanceInKm <= radius) {
            matchingItems.push({
              id: doc.id,
              ...data,
              // Convert GeoPoint to lat/lng for response
              location: { 
                latitude: itemLat, 
                longitude: itemLng 
              },
              distance: distanceInKm,
              geohash: data.geohash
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
   * Get user's items
   * @param {string} userId - User ID
   * @returns {Array} - Array of user's items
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
          // Convert GeoPoint to lat/lng for response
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
   * Get item by ID
   * @param {string} itemId - Item ID
   * @returns {Object} - Item data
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
   * Update item status
   * @param {string} itemId - Item ID
   * @param {string} status - New status
   * @returns {Object} - Success response
   */
  static async updateItemStatus(itemId, status) {
    try {
      await db.collection('items').doc(itemId).update({
        status: status,
        updatedAt: admin.firestore.Timestamp.now()
      });

      return { success: true };
    } catch (error) {
      console.error('Error updating item status:', error);
      throw error;
    }
  }

  /**
   * Create match between lost and found items
   * @param {Object} matchData - Match data
   * @returns {Object} - Success response with match ID
   */
  static async createMatch(matchData) {
    try {
      const match = {
        lostItemId: matchData.lostItemId,
        foundItemId: matchData.foundItemId,
        score: matchData.score,
        status: matchData.status || 'pending',
        createdAt: admin.firestore.Timestamp.now(),
        updatedAt: admin.firestore.Timestamp.now(),
        matchedBy: matchData.matchedBy || 'system'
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
   * @param {Object} chatData - Chat room data
   * @returns {Object} - Success response with chat room ID
   */
  static async createChatRoom(chatData) {
    try {
      const chatRoom = {
        participants: chatData.participants,
        itemId: chatData.itemId,
        createdAt: admin.firestore.Timestamp.now(),
        lastMessage: '',
        lastMessageAt: admin.firestore.Timestamp.now(),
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

module.exports = {
  FirestoreSchema,
  CATEGORY_GROUPS,
  STOP_WORDS,
  HIGH_VALUE_WORDS,
  StringCleaner,
  MatchingScorer
};