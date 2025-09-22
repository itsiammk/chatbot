'use client';

import { useState } from 'react';
import { getFirebaseAuth } from '@/lib/firebase-client';
import { signUpWithEmail, signInWithEmail } from '@/lib/auth-client';

export default function AuthDebugPage() {
  const [email, setEmail] = useState('test@example.com');
  const [password, setPassword] = useState('password123');
  const [name, setName] = useState('Test User');
  const [result, setResult] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const testFirebaseConfig = () => {
    const auth = getFirebaseAuth();
    setResult(`Firebase Auth: ${auth ? 'Initialized ✅' : 'Failed ❌'}`);
  };

  const testSignUp = async () => {
    setLoading(true);
    setResult('Testing signup...');
    
    try {
      console.log('🧪 Starting signup test...');
      const user = await signUpWithEmail({ email, password, name });
      setResult(`✅ Signup successful! User: ${user.email} (${user.uid})`);
    } catch (error: any) {
      console.error('❌ Signup error:', error);
      setResult(`❌ Signup failed: ${error.message}\n\nFull error: ${JSON.stringify(error, null, 2)}`);
    } finally {
      setLoading(false);
    }
  };

  const testSignIn = async () => {
    setLoading(true);
    setResult('Testing signin...');
    
    try {
      const user = await signInWithEmail({ email, password });
      setResult(`Signin successful! User: ${user.email} (${user.uid})`);
    } catch (error: any) {
      setResult(`Signin failed: ${error.message}`);
      console.error('Signin error:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkEnvVars = () => {
    const envVars = {
      'NEXT_PUBLIC_FIREBASE_API_KEY': process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN': process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      'NEXT_PUBLIC_FIREBASE_PROJECT_ID': process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET': process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID': process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      'NEXT_PUBLIC_FIREBASE_APP_ID': process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    };

    const envStatus = Object.entries(envVars)
      .map(([key, value]) => `${key}: ${value ? '✅ Set' : '❌ Missing'}`)
      .join('\n');

    setResult(`Environment Variables:\n${envStatus}`);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Firebase Auth Debug</h1>
        
        <div className="bg-white p-6 rounded-lg shadow mb-6">
          <h2 className="text-xl font-semibold mb-4">Test Credentials</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow mb-6">
          <h2 className="text-xl font-semibold mb-4">Debug Tests</h2>
          <div className="space-y-4">
            <button
              onClick={checkEnvVars}
              className="w-full bg-blue-500 text-white py-2 px-4 rounded-md hover:bg-blue-600"
            >
              Check Environment Variables
            </button>
            
            <button
              onClick={testFirebaseConfig}
              className="w-full bg-green-500 text-white py-2 px-4 rounded-md hover:bg-green-600"
            >
              Test Firebase Config
            </button>
            
            <button
              onClick={testSignUp}
              disabled={loading}
              className="w-full bg-purple-500 text-white py-2 px-4 rounded-md hover:bg-purple-600 disabled:opacity-50"
            >
              {loading ? 'Testing...' : 'Test Sign Up'}
            </button>
            
            <button
              onClick={testSignIn}
              disabled={loading}
              className="w-full bg-orange-500 text-white py-2 px-4 rounded-md hover:bg-orange-600 disabled:opacity-50"
            >
              {loading ? 'Testing...' : 'Test Sign In'}
            </button>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Results</h2>
          <pre className="bg-gray-100 p-4 rounded-md whitespace-pre-wrap text-sm">
            {result || 'No tests run yet...'}
          </pre>
        </div>
      </div>
    </div>
  );
}