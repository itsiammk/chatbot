#!/usr/bin/env node

// Validation script to check if all dependencies and configuration are set up correctly

const fs = require('fs');
const path = require('path');

console.log('🔍 Validating SaaS Chatbot Platform setup...\n');

// Check if required files exist
const requiredFiles = [
  '.env.local',
  '.env.example',
  'middleware.ts',
  'lib/config.ts',
  'lib/utils.ts',
  'lib/constants.ts',
  'types/index.ts',
];

console.log('📁 Checking required files:');
requiredFiles.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`  ✅ ${file}`);
  } else {
    console.log(`  ❌ ${file} - MISSING`);
  }
});

// Check if required packages are installed
const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const requiredPackages = [
  'firebase',
  'firebase-admin',
  'mongoose',
  '@google/generative-ai',
  '@tailwindcss/forms',
  'papaparse',
  'cors',
  'helmet',
  'rate-limiter-flexible',
  'clsx',
  'tailwind-merge',
];

console.log('\n📦 Checking required packages:');
requiredPackages.forEach(pkg => {
  if (packageJson.dependencies[pkg] || packageJson.devDependencies[pkg]) {
    console.log(`  ✅ ${pkg}`);
  } else {
    console.log(`  ❌ ${pkg} - NOT INSTALLED`);
  }
});

// Check environment variables
console.log('\n🔧 Checking environment configuration:');
if (fs.existsSync('.env.local')) {
  const envContent = fs.readFileSync('.env.local', 'utf8');
  const requiredEnvVars = [
    'MONGODB_URI',
    'FIREBASE_PROJECT_ID',
    'FIREBASE_PRIVATE_KEY',
    'FIREBASE_CLIENT_EMAIL',
    'GEMINI_API_KEY',
    'NEXTAUTH_SECRET',
  ];
  
  requiredEnvVars.forEach(envVar => {
    if (envContent.includes(`${envVar}=`)) {
      console.log(`  ✅ ${envVar}`);
    } else {
      console.log(`  ❌ ${envVar} - NOT CONFIGURED`);
    }
  });
} else {
  console.log('  ❌ .env.local file not found');
}

console.log('\n🎉 Setup validation complete!');
console.log('\n📝 Next steps:');
console.log('  1. Update .env.local with your actual API keys and configuration');
console.log('  2. Set up MongoDB database');
console.log('  3. Configure Firebase project');
console.log('  4. Get Gemini API key from Google AI Studio');
console.log('  5. Run "npm run dev" to start the development server');