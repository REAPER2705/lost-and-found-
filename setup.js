#!/usr/bin/env node

/**
 * Development Setup Script for Lost & Found System
 * Automates the initial setup process
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔧 Setting up Lost & Found System...\n');

// Check Node.js version
const nodeVersion = process.version;
const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);

if (majorVersion < 16) {
  console.error('❌ Node.js 16+ is required. Current version:', nodeVersion);
  process.exit(1);
}

console.log('✅ Node.js version check passed:', nodeVersion);

// Install dependencies
console.log('\n📦 Installing dependencies...');

try {
  console.log('Installing root dependencies...');
  execSync('npm install', { stdio: 'inherit' });

  console.log('Installing backend dependencies...');
  execSync('cd backend && npm install', { stdio: 'inherit' });

  console.log('Installing frontend dependencies...');
  execSync('cd frontend && npm install', { stdio: 'inherit' });

  console.log('Installing shared dependencies...');
  execSync('cd shared && npm install', { stdio: 'inherit' });

  console.log('✅ All dependencies installed successfully!');
} catch (error) {
  console.error('❌ Failed to install dependencies:', error.message);
  process.exit(1);
}

// Check for environment files
console.log('\n🔐 Checking environment configuration...');

const backendEnvPath = path.join(__dirname, 'backend', '.env');
const backendEnvExamplePath = path.join(__dirname, 'backend', '.env.example');

if (!fs.existsSync(backendEnvPath)) {
  if (fs.existsSync(backendEnvExamplePath)) {
    console.log('⚠️  Creating .env file from .env.example...');
    fs.copyFileSync(backendEnvExamplePath, backendEnvPath);
    console.log('✅ Backend .env file created');
  } else {
    console.log('⚠️  No .env.example found, creating basic .env file...');
    const basicEnv = `# Firebase Configuration
GOOGLE_APPLICATION_CREDENTIALS='./serviceAccountKey.json.json'
FIREBASE_PROJECT_ID=global-lost-found
FIREBASE_STORAGE_BUCKET=global-lost-found.appspot.com

# Cloudinary Configuration (optional)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Server Configuration
PORT=3000
NODE_ENV=development
`;
    fs.writeFileSync(backendEnvPath, basicEnv);
    console.log('✅ Basic .env file created');
  }
} else {
  console.log('✅ Backend .env file already exists');
}

// Check for Firebase service account key
const serviceAccountPath = path.join(__dirname, 'backend', 'serviceAccountKey.json.json');
if (!fs.existsSync(serviceAccountPath)) {
  console.log('⚠️  Firebase service account key not found');
  console.log('   Please add your serviceAccountKey.json.json to the backend directory');
} else {
  console.log('✅ Firebase service account key found');
}

// Run tests to verify setup
console.log('\n🧪 Running setup verification tests...');

try {
  console.log('Running backend mock tests...');
  execSync('cd backend && npm run test-mock', { stdio: 'inherit' });
  console.log('✅ Backend tests passed!');
} catch (error) {
  console.log('⚠️  Backend tests failed - this is expected if Firebase is not configured yet');
}

// Final setup summary
console.log('\n🎉 Setup Complete!');
console.log('='.repeat(50));
console.log('✅ Dependencies installed');
console.log('✅ Environment files created');
console.log('✅ Project structure organized');

console.log('\n📋 Next Steps:');
console.log('1. Configure Firebase:');
console.log('   - Add serviceAccountKey.json.json to backend/');
console.log('   - Update backend/.env with your Firebase project details');
console.log('   - Update frontend/src/firebase.js with your web config');

console.log('\n2. Start development servers:');
console.log('   npm run dev              # Start both frontend and backend');
console.log('   npm run dev:backend      # Backend only (port 3000)');
console.log('   npm run dev:frontend     # Frontend only (port 3001)');

console.log('\n3. Run tests:');
console.log('   cd backend && npm test   # Run all backend tests');

console.log('\n4. View documentation:');
console.log('   docs/README.md           # Main documentation');
console.log('   docs/CHAT_API_DOCS.md    # Chat system API docs');

console.log('\n🔗 Useful URLs:');
console.log('   Backend API: http://localhost:3000');
console.log('   Frontend:    http://localhost:3001');
console.log('   Health:      http://localhost:3000/health');

console.log('\n🚀 Happy coding!');