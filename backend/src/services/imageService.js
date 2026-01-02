const cloudinary = require('cloudinary').v2;
require('dotenv').config();

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

class ImageService {
  /**
   * Upload image to Cloudinary with auto-tagging for lost & found items
   * @param {Buffer|string} file - Image file buffer or base64 string
   * @param {Object} options - Upload options
   * @returns {Object} - Upload result with URL and auto-generated tags
   */
  static async uploadImage(file, options = {}) {
    try {
      // Mock Cloudinary if keys are missing
      if (!process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME === 'mock-cloud-name') {
        console.log('⚠️ Cloudinary keys missing or mock mode. Returning mock image data.');
        return {
          success: true,
          image: {
            url: 'https://placehold.co/400',
            publicId: 'mock-image-' + Date.now(),
            width: 400,
            height: 400,
            format: 'jpg',
            bytes: 1024,
            autoTags: ['mock', 'item', 'lost-found'],
            thumbnails: {
              medium: 'https://placehold.co/300',
              small: 'https://placehold.co/150'
            },
            uploadedAt: new Date().toISOString()
          }
        };
      }

      const uploadOptions = {
        folder: 'lost-and-found',
        resource_type: 'image',
        // Enable auto-tagging for object detection
        categorization: 'google_tagging',
        auto_tagging: 0.7, // Confidence threshold for auto-tags
        // Generate multiple sizes for optimization
        eager: [
          { width: 300, height: 300, crop: 'fill', quality: 'auto' },
          { width: 150, height: 150, crop: 'fill', quality: 'auto' }
        ],
        // Add custom context for lost & found
        context: {
          purpose: 'lost-and-found',
          uploaded_at: new Date().toISOString()
        },
        ...options
      };

      console.log('📤 Uploading image to Cloudinary...');
      
      const result = await cloudinary.uploader.upload(file, uploadOptions);
      
      console.log('✅ Image uploaded successfully:', result.public_id);
      console.log('🏷️  Auto-generated tags:', result.tags);
      
      // Extract useful information
      const imageData = {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes,
        // Auto-generated tags from Cloudinary AI
        autoTags: result.tags || [],
        // Generated thumbnails
        thumbnails: {
          medium: result.eager?.[0]?.secure_url || result.secure_url,
          small: result.eager?.[1]?.secure_url || result.secure_url
        },
        // Upload metadata
        uploadedAt: new Date().toISOString(),
        cloudinaryData: {
          version: result.version,
          signature: result.signature,
          resourceType: result.resource_type
        }
      };

      console.log('🎯 Extracted keywords for matching:', imageData.autoTags);
      
      return {
        success: true,
        image: imageData
      };
    } catch (error) {
      console.error('❌ Cloudinary upload error:', error);
      throw new Error(`Image upload failed: ${error.message}`);
    }
  }

  /**
   * Upload multiple images
   * @param {Array} files - Array of image files
   * @param {Object} options - Upload options
   * @returns {Array} - Array of upload results
   */
  static async uploadMultipleImages(files, options = {}) {
    try {
      console.log(`📤 Uploading ${files.length} images to Cloudinary...`);
      
      const uploadPromises = files.map((file, index) => 
        this.uploadImage(file, {
          ...options,
          public_id: options.public_id ? `${options.public_id}_${index}` : undefined
        })
      );

      const results = await Promise.all(uploadPromises);
      
      console.log(`✅ Successfully uploaded ${results.length} images`);
      
      return {
        success: true,
        images: results.map(r => r.image),
        totalUploaded: results.length
      };
    } catch (error) {
      console.error('❌ Multiple image upload error:', error);
      throw error;
    }
  }

  /**
   * Delete image from Cloudinary
   * @param {string} publicId - Cloudinary public ID
   * @returns {Object} - Deletion result
   */
  static async deleteImage(publicId) {
    try {
      console.log(`🗑️  Deleting image: ${publicId}`);
      
      const result = await cloudinary.uploader.destroy(publicId);
      
      console.log('✅ Image deleted successfully');
      
      return {
        success: true,
        result: result.result
      };
    } catch (error) {
      console.error('❌ Image deletion error:', error);
      throw error;
    }
  }

  /**
   * Get image details and tags
   * @param {string} publicId - Cloudinary public ID
   * @returns {Object} - Image details with tags
   */
  static async getImageDetails(publicId) {
    try {
      const result = await cloudinary.api.resource(publicId, {
        categorization: true,
        detection: true
      });

      return {
        success: true,
        image: {
          url: result.secure_url,
          publicId: result.public_id,
          tags: result.tags || [],
          width: result.width,
          height: result.height,
          format: result.format,
          bytes: result.bytes,
          createdAt: result.created_at
        }
      };
    } catch (error) {
      console.error('❌ Error getting image details:', error);
      throw error;
    }
  }

  /**
   * Generate transformation URL for different sizes
   * @param {string} publicId - Cloudinary public ID
   * @param {Object} transformation - Transformation options
   * @returns {string} - Transformed image URL
   */
  static generateTransformationUrl(publicId, transformation = {}) {
    return cloudinary.url(publicId, {
      secure: true,
      ...transformation
    });
  }

  /**
   * Extract keywords from auto-tags for matching engine
   * @param {Array} autoTags - Auto-generated tags from Cloudinary
   * @returns {Array} - Filtered and processed keywords
   */
  static extractMatchingKeywords(autoTags) {
    if (!autoTags || !Array.isArray(autoTags)) {
      return [];
    }

    // Filter out generic tags and keep relevant object/material tags
    const relevantTags = autoTags.filter(tag => {
      const lowerTag = tag.toLowerCase();
      
      // Skip generic tags
      const genericTags = ['photo', 'image', 'picture', 'indoor', 'outdoor', 'person', 'people'];
      if (genericTags.includes(lowerTag)) {
        return false;
      }

      // Keep material, color, and object tags
      const materialTags = ['leather', 'metal', 'plastic', 'fabric', 'wood', 'glass'];
      const colorTags = ['black', 'white', 'brown', 'red', 'blue', 'green', 'yellow', 'silver', 'gold'];
      const objectTags = ['wallet', 'phone', 'bag', 'watch', 'keys', 'jewelry', 'electronics'];
      
      return materialTags.includes(lowerTag) || 
             colorTags.includes(lowerTag) || 
             objectTags.includes(lowerTag) ||
             lowerTag.length > 3; // Keep longer descriptive tags
    });

    return relevantTags.map(tag => tag.toLowerCase());
  }
}

module.exports = ImageService;