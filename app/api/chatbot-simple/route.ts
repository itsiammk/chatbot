import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../lib/database';
import mongoose from 'mongoose';

// Simple chatbot schema without complex dependencies
const SimpleChatbotSchema = new mongoose.Schema({
  ownerId: { type: String, required: true },
  chatbotId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  description: { type: String, default: '' },
  originWhitelist: [{ type: String, required: true }],
  branding: {
    color: { type: String, default: '#3B82F6' },
    avatarUrl: { type: String, default: '/default-avatar.png' },
    botName: { type: String, default: 'Assistant' },
  },
  settings: {
    fallbackThreshold: { type: Number, default: 0.7 },
    tone: { type: String, default: 'casual' },
  },
  isActive: { type: Boolean, default: true },
}, {
  timestamps: true,
});

// Generate simple chatbot ID
function generateChatbotId(): string {
  const timestamp = Date.now().toString(36);
  const randomStr = Math.random().toString(36).substring(2, 8);
  return `cb_${timestamp}_${randomStr}`;
}

export async function POST(request: NextRequest) {
  try {
    console.log('🤖 Simple chatbot creation - starting...');
    
    // Get request body
    const body = await request.json();
    console.log('🤖 Request body:', body);
    
    // Basic validation
    if (!body.name || !body.originWhitelist || !Array.isArray(body.originWhitelist)) {
      console.log('🤖 Validation failed - missing required fields');
      return NextResponse.json(
        { error: 'Name and origin whitelist are required' },
        { status: 400 }
      );
    }
    
    // Connect to database
    console.log('🤖 Connecting to database...');
    try {
      await connectToDatabase();
      console.log('🤖 Database connected successfully');
    } catch (dbError) {
      console.error('🤖 Database connection failed:', dbError);
      throw dbError;
    }
    
    // Create or get the model
    console.log('🤖 Creating/getting SimpleChatbot model...');
    const SimpleChatbot = mongoose.models.SimpleChatbot || mongoose.model('SimpleChatbot', SimpleChatbotSchema);
    console.log('🤖 Model ready');
    
    // Create chatbot data
    const chatbotData = {
      ownerId: 'temp-user-id', // Temporary - we'll fix auth later
      chatbotId: generateChatbotId(),
      name: body.name.trim(),
      description: body.description?.trim() || '',
      originWhitelist: body.originWhitelist,
      branding: {
        color: body.branding?.color || '#3B82F6',
        avatarUrl: body.branding?.avatarUrl || '/default-avatar.png',
        botName: body.branding?.botName?.trim() || 'Assistant',
      },
      settings: {
        fallbackThreshold: 0.7,
        tone: 'casual',
      },
      isActive: true,
    };
    
    console.log('🤖 Creating chatbot with data:', chatbotData);
    
    // Create and save chatbot
    console.log('🤖 Creating new SimpleChatbot instance...');
    const chatbot = new SimpleChatbot(chatbotData);
    console.log('🤖 SimpleChatbot instance created, saving to database...');
    
    try {
      await chatbot.save();
      console.log('🤖 Chatbot saved successfully to database');
    } catch (saveError) {
      console.error('🤖 Failed to save chatbot:', saveError);
      throw saveError;
    }
    
    console.log('🤖 Chatbot created successfully:', chatbot.chatbotId);
    
    return NextResponse.json({
      success: true,
      chatbot: {
        _id: chatbot._id,
        chatbotId: chatbot.chatbotId,
        name: chatbot.name,
        description: chatbot.description,
        branding: chatbot.branding,
        isActive: chatbot.isActive,
        createdAt: chatbot.createdAt,
      },
    }, { status: 201 });
    
  } catch (error) {
    console.error('🤖 Simple chatbot creation error:', error);
    console.error('🤖 Error stack:', error instanceof Error ? error.stack : 'No stack');
    
    return NextResponse.json({
      error: 'Failed to create chatbot',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString(),
    }, { status: 500 });
  }
}