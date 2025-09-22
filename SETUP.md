# SaaS Chatbot Platform - Development Setup

## Quick Start

1. **Clone and Install Dependencies**
   ```bash
   npm install
   ```

2. **Set up Environment Variables**
   ```bash
   cp .env.example .env.local
   ```

3. **Configure Firebase (Required for Authentication)**
   - Go to [Firebase Console](https://console.firebase.google.com/)
   - Create a new project or use existing one
   - Enable Authentication with Email/Password and Google providers
   - Get your configuration values and update `.env.local`

4. **Configure MongoDB**
   - Install MongoDB locally or use MongoDB Atlas
   - Update `MONGODB_URI` in `.env.local`

5. **Configure Gemini API (Optional)**
   - Get API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
   - Update `GEMINI_API_KEY` in `.env.local`

6. **Start Development Server**
   ```bash
   npm run dev
   ```

## Firebase Setup Details

### 1. Client-side Configuration
Get these values from Firebase Console > Project Settings > General > Your apps:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=your-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abcdef123456
```

### 2. Server-side Configuration
Get these values from Firebase Console > Project Settings > Service Accounts:

```env
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYour private key here\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project-id.iam.gserviceaccount.com
```

### 3. Enable Authentication Providers
1. Go to Firebase Console > Authentication > Sign-in method
2. Enable "Email/Password"
3. Enable "Google" and configure OAuth consent screen

## Development Mode

If you don't have Firebase configured, the app will run in development mode with mock authentication. You'll see a warning in the console, but basic functionality will work for testing.

## Troubleshooting

### "auth is null" Error
This means Firebase client configuration is missing. Check:
1. All `NEXT_PUBLIC_FIREBASE_*` variables are set in `.env.local`
2. Firebase project is properly configured
3. Authentication providers are enabled

### Database Connection Issues
1. Check `MONGODB_URI` is correct
2. Ensure MongoDB is running (if local)
3. Check network connectivity (if using Atlas)

### API Errors
1. Check `GEMINI_API_KEY` is valid
2. Ensure API quotas aren't exceeded
3. Check network connectivity

## Features Available

✅ **Working Features:**
- User authentication (email/password, Google OAuth)
- Chatbot creation and management
- Knowledge base import and management
- Chat functionality with AI responses
- Dashboard with analytics
- Embed widget generation
- Security and data protection

❌ **Not Yet Implemented:**
- Comprehensive error handling
- Unit/integration tests
- Performance optimizations
- Production deployment setup

## Next Steps

1. Configure Firebase authentication
2. Set up MongoDB database
3. Get Gemini API key for AI responses
4. Start building your chatbots!