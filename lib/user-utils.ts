import { User, IUser } from './models/User';
import { Chatbot } from './models/Chatbot';
import { KnowledgeItem } from './models/KnowledgeItem';
import { ChatMessage } from './models/ChatMessage';
import { connectToDatabase } from './database';
import { getFirebaseUser, deleteFirebaseUser } from './firebase-admin';

export interface CreateUserData {
  firebaseUid: string;
  email: string;
  name: string;
  plan?: 'free' | 'pro' | 'enterprise';
}

/**
 * Create a new user in the database
 * @param userData - User data from Firebase authentication
 * @returns Created user document
 */
export async function createUser(userData: CreateUserData): Promise<IUser> {
  await connectToDatabase();
  
  // Check if user already exists
  const existingUser = await User.findOne({ firebaseUid: userData.firebaseUid });
  if (existingUser) {
    throw new Error('User already exists');
  }
  
  // Create new user
  const user = new User({
    firebaseUid: userData.firebaseUid,
    email: userData.email,
    name: userData.name,
    plan: userData.plan || 'free',
  });
  
  await user.save();
  return user;
}

/**
 * Get user by Firebase UID
 * @param firebaseUid - Firebase user UID
 * @returns User document or null if not found
 */
export async function getUserByFirebaseUid(firebaseUid: string): Promise<IUser | null> {
  await connectToDatabase();
  return await User.findOne({ firebaseUid });
}

/**
 * Get user by email
 * @param email - User email
 * @returns User document or null if not found
 */
export async function getUserByEmail(email: string): Promise<IUser | null> {
  await connectToDatabase();
  return await User.findOne({ email });
}

/**
 * Update user information
 * @param firebaseUid - Firebase user UID
 * @param updates - Fields to update
 * @returns Updated user document
 */
export async function updateUser(
  firebaseUid: string, 
  updates: Partial<Pick<IUser, 'name' | 'email' | 'plan'>>
): Promise<IUser | null> {
  await connectToDatabase();
  
  const user = await User.findOneAndUpdate(
    { firebaseUid },
    { ...updates, updatedAt: new Date() },
    { new: true }
  );
  
  return user;
}

/**
 * Delete user and all associated data
 * @param firebaseUid - Firebase user UID
 * @param deleteFromFirebase - Whether to also delete from Firebase Auth
 */
export async function deleteUser(firebaseUid: string, deleteFromFirebase = true): Promise<void> {
  await connectToDatabase();
  
  // Get user to find associated data
  const user = await User.findOne({ firebaseUid });
  if (!user) {
    throw new Error('User not found');
  }
  
  // Get all user's chatbots
  const chatbots = await Chatbot.find({ ownerId: user._id });
  const chatbotIds = chatbots.map(bot => bot._id);
  
  // Delete all associated data in order
  await ChatMessage.deleteMany({ chatbotId: { $in: chatbotIds } });
  await KnowledgeItem.deleteMany({ chatbotId: { $in: chatbotIds } });
  await Chatbot.deleteMany({ ownerId: user._id });
  await User.deleteOne({ firebaseUid });
  
  // Delete from Firebase Auth if requested
  if (deleteFromFirebase) {
    try {
      await deleteFirebaseUser(firebaseUid);
    } catch (error) {
      console.error('Failed to delete user from Firebase:', error);
      // Don't throw error here as database cleanup was successful
    }
  }
}

/**
 * Get user statistics
 * @param firebaseUid - Firebase user UID
 * @returns User statistics object
 */
export async function getUserStats(firebaseUid: string) {
  await connectToDatabase();
  
  const user = await User.findOne({ firebaseUid });
  if (!user) {
    throw new Error('User not found');
  }
  
  // Get chatbot count
  const chatbotCount = await Chatbot.countDocuments({ ownerId: user._id });
  
  // Get chatbots for further stats
  const chatbots = await Chatbot.find({ ownerId: user._id });
  const chatbotIds = chatbots.map(bot => bot._id);
  
  // Get knowledge items count
  const knowledgeItemCount = await KnowledgeItem.countDocuments({ 
    chatbotId: { $in: chatbotIds } 
  });
  
  // Get chat messages count for current month
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  
  const chatMessagesThisMonth = await ChatMessage.countDocuments({
    chatbotId: { $in: chatbotIds },
    createdAt: { $gte: startOfMonth }
  });
  
  // Get Gemini API calls count for current month
  const geminiCallsThisMonth = await ChatMessage.countDocuments({
    chatbotId: { $in: chatbotIds },
    source: { $in: ['llm', 'mixed'] },
    createdAt: { $gte: startOfMonth }
  });
  
  return {
    user: {
      id: user._id,
      email: user.email,
      name: user.name,
      plan: user.plan,
      createdAt: user.createdAt,
    },
    stats: {
      chatbots: chatbotCount,
      knowledgeItems: knowledgeItemCount,
      chatsThisMonth: chatMessagesThisMonth,
      geminiCallsThisMonth: geminiCallsThisMonth,
    },
    chatbots: chatbots.map(bot => ({
      id: bot._id,
      chatbotId: bot.chatbotId,
      name: bot.name,
      isActive: bot.isActive,
      createdAt: bot.createdAt,
    })),
  };
}

/**
 * Sync user data with Firebase
 * Updates local user data with latest Firebase user information
 * @param firebaseUid - Firebase user UID
 * @returns Updated user document
 */
export async function syncUserWithFirebase(firebaseUid: string): Promise<IUser | null> {
  await connectToDatabase();
  
  try {
    // Get latest data from Firebase
    const firebaseUser = await getFirebaseUser(firebaseUid);
    
    // Update local user data
    const user = await User.findOneAndUpdate(
      { firebaseUid },
      {
        email: firebaseUser.email || '',
        name: firebaseUser.displayName || firebaseUser.email || 'User',
        updatedAt: new Date(),
      },
      { new: true }
    );
    
    return user;
  } catch (error) {
    console.error('Error syncing user with Firebase:', error);
    return null;
  }
}

/**
 * Check if user exists, create if not
 * Used for handling first-time Firebase users
 * @param firebaseUid - Firebase user UID
 * @returns User document (existing or newly created)
 */
export async function getOrCreateUser(firebaseUid: string): Promise<IUser> {
  await connectToDatabase();
  
  // Try to find existing user
  let user = await User.findOne({ firebaseUid });
  
  if (!user) {
    // Get user data from Firebase
    const firebaseUser = await getFirebaseUser(firebaseUid);
    
    // Create new user
    user = await createUser({
      firebaseUid,
      email: firebaseUser.email || '',
      name: firebaseUser.displayName || firebaseUser.email || 'User',
      plan: 'free',
    });
  }
  
  return user;
}