#!/usr/bin/env node

/**
 * Development Server Starter
 * Starts both backend and frontend servers
 */

const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 Starting Lost & Found Development Servers...\n');

// Start Backend Server
console.log('📡 Starting Backend Server (Port 3000)...');
const backend = spawn('npm', ['run', 'dev'], {
  cwd: path.join(__dirname, 'backend'),
  stdio: 'pipe',
  shell: true
});

backend.stdout.on('data', (data) => {
  console.log(`[BACKEND] ${data.toString().trim()}`);
});

backend.stderr.on('data', (data) => {
  console.error(`[BACKEND ERROR] ${data.toString().trim()}`);
});

// Start Frontend Server (after a delay)
setTimeout(() => {
  console.log('\n🌐 Starting Frontend Server (Port 3001)...');
  
  const frontend = spawn('npx', ['live-server', 'frontend', '--port=3001', '--host=localhost', '--no-browser'], {
    stdio: 'pipe',
    shell: true
  });

  frontend.stdout.on('data', (data) => {
    console.log(`[FRONTEND] ${data.toString().trim()}`);
  });

  frontend.stderr.on('data', (data) => {
    console.error(`[FRONTEND ERROR] ${data.toString().trim()}`);
  });

  frontend.on('close', (code) => {
    console.log(`\n🌐 Frontend server stopped with code ${code}`);
  });

}, 3000);

backend.on('close', (code) => {
  console.log(`\n📡 Backend server stopped with code ${code}`);
});

// Handle process termination
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down development servers...');
  backend.kill();
  process.exit();
});

console.log('\n🎯 Development servers starting...');
console.log('📡 Backend: http://localhost:3000');
console.log('🌐 Frontend: http://localhost:3001');
console.log('\n💡 Press Ctrl+C to stop servers');
console.log('='.repeat(50));