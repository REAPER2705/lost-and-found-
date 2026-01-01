// Quick test to check if AI tagging is working for dog images
const ImageService = require('./src/services/imageService');

async function testDogImageTagging() {
  try {
    console.log('🐕 Testing AI tagging with dog image...');
    
    // Use a sample dog image URL for testing (Cloudinary can accept URLs)
    const dogImageUrl = 'https://images.unsplash.com/photo-1552053831-71594a27632d?w=500'; // Golden retriever image
    
    console.log('📤 Uploading dog image for AI analysis...');
    
    const result = await ImageService.uploadImage(dogImageUrl, {
      public_id: 'test_dog_image_' + Date.now()
    });
    
    if (result.success) {
      console.log('✅ Upload successful!');
      console.log('🏷️  Auto-generated tags:', result.image.autoTags);
      
      // Check if 'dog' is in the tags
      const tags = result.image.autoTags.map(tag => tag.toLowerCase());
      const hasDogTag = tags.includes('dog') || 
                       tags.includes('dogs') || 
                       tags.some(tag => tag.includes('dog'));
      
      if (hasDogTag) {
        console.log('🎉 AI TAGGING ACTIVE');
        console.log('✅ Dog detected in tags:', tags.filter(tag => tag.includes('dog')));
      } else {
        console.log('❌ Dog not detected in tags');
        console.log('📋 Available tags:', tags);
      }
      
      // Clean up - delete test image
      try {
        await ImageService.deleteImage(result.image.publicId);
        console.log('🗑️  Test image cleaned up');
      } catch (cleanupError) {
        console.log('⚠️  Cleanup failed (not critical)');
      }
      
      return hasDogTag;
    } else {
      console.log('❌ Upload failed');
      return false;
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    
    // Check if it's a configuration issue
    if (error.message.includes('Must supply api_key')) {
      console.log('⚠️  Cloudinary not configured - check .env file');
      console.log('📝 Required env vars: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET');
    }
    
    return false;
  }
}

// Run the test
if (require.main === module) {
  testDogImageTagging()
    .then(success => {
      console.log(`\n🏁 Test completed: ${success ? 'PASSED' : 'FAILED'}`);
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error);
      process.exit(1);
    });
}

module.exports = { testDogImageTagging };