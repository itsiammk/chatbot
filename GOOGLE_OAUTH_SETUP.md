# Google OAuth Setup for Firebase

## 🔧 **Enable Google OAuth in Firebase Console**

### **Step 1: Go to Firebase Console**
1. Visit [Firebase Console](https://console.firebase.google.com/)
2. Select your project: **attendance-8c15b**

### **Step 2: Enable Google Authentication**
1. Go to **Authentication** → **Sign-in method**
2. Click on **Google** in the providers list
3. Click **Enable**
4. Set **Project support email** (use your email)
5. Click **Save**

### **Step 3: Configure OAuth Consent Screen**
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select your project: **attendance-8c15b**
3. Go to **APIs & Services** → **OAuth consent screen**
4. Choose **External** user type
5. Fill in required fields:
   - **App name**: ChatBot SaaS
   - **User support email**: Your email
   - **Developer contact email**: Your email
6. Click **Save and Continue**
7. Skip **Scopes** (click **Save and Continue**)
8. Skip **Test users** (click **Save and Continue**)

### **Step 4: Add Authorized Domains**
1. In Firebase Console → **Authentication** → **Sign-in method**
2. Scroll down to **Authorized domains**
3. Make sure these domains are added:
   - `localhost` (for development)
   - `attendance-8c15b.firebaseapp.com` (your Firebase domain)
   - Add your production domain when you deploy

### **Step 5: Test Google OAuth**
1. Go to your app: http://localhost:3000/signup
2. Click **Sign up with Google**
3. Should open Google OAuth popup
4. Complete the sign-in process

## 🚨 **Common Issues & Solutions**

### **Error: "auth/configuration-not-found"**
- **Solution**: Enable Google provider in Firebase Console (Step 2)

### **Error: "auth/unauthorized-domain"**
- **Solution**: Add your domain to Authorized domains (Step 4)

### **Error: "OAuth consent screen not configured"**
- **Solution**: Complete OAuth consent screen setup (Step 3)

### **Popup Blocked**
- **Solution**: Allow popups for localhost in your browser
- Or use redirect method instead of popup

## 🔄 **Alternative: Use Redirect Instead of Popup**

If popups are blocked, you can modify the code to use redirect:

```typescript
// In lib/auth-client.ts, replace signInWithPopup with:
const userCredential = await signInWithRedirect(auth, provider);
```

## ✅ **Verification**

After setup, you should be able to:
1. Click "Sign up with Google" without errors
2. See Google OAuth popup/redirect
3. Complete authentication successfully
4. Get redirected to dashboard

## 📞 **Need Help?**

If you encounter issues:
1. Check browser console for specific error messages
2. Verify all steps above are completed
3. Make sure Firebase project is active and billing is enabled (if required)
4. Check that your Google account has necessary permissions