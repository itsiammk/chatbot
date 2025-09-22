import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '../../../../lib/auth-middleware';
import { User } from '../../../../lib/models/User';
import { Chatbot } from '../../../../lib/models/Chatbot';
import { KnowledgeItem } from '../../../../lib/models/KnowledgeItem';
import { ChatMessage } from '../../../../lib/models/ChatMessage';
import { connectDB } from '../../../../lib/database';
import { formatApiError } from '../../../../lib/utils';

export interface DataDeletionRequest {
  confirmEmail: string;
  deleteType: 'partial' | 'complete';
  dataTypes?: string[]; // For partial deletion
}

export interface DataDeletionResponse {
  success: boolean;
  deletionId: string;
  deletedData: {
    user?: boolean;
    chatbots?: number;
    knowledgeItems?: number;
    chatMessages?: number;
  };
  retainedData?: {
    anonymizedMessages?: number;
    reason?: string;
  };
}

/**
 * POST /api/user/data-deletion - GDPR-compliant data deletion
 */
async function deleteUserData(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    const body = await req.json();

    const { confirmEmail, deleteType, dataTypes = [] } = body as DataDeletionRequest;

    // Validate confirmation email
    if (!confirmEmail || confirmEmail !== user.email) {
      return NextResponse.json(
        { error: 'Email confirmation does not match account email' },
        { status: 400 }
      );
    }

    // Validate deletion type
    if (!['partial', 'complete'].includes(deleteType)) {
      return NextResponse.json(
        { error: 'Delete type must be "partial" or "complete"' },
        { status: 400 }
      );
    }

    await connectDB();

    // Generate deletion ID for tracking
    const deletionId = `del_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    
    // Log the deletion request
    console.log(`Data deletion request initiated:`, {
      deletionId,
      userId: user._id,
      email: user.email,
      deleteType,
      dataTypes,
      timestamp: new Date().toISOString(),
    });

    const deletedData: DataDeletionResponse['deletedData'] = {};
    let retainedData: DataDeletionResponse['retainedData'] | undefined;

    if (deleteType === 'complete') {
      // Complete account deletion
      await performCompleteDataDeletion(user._id, deletedData);
    } else {
      // Partial data deletion
      await performPartialDataDeletion(user._id, dataTypes, deletedData);
      
      // For partial deletion, we might retain some anonymized data
      retainedData = {
        reason: 'Some data retained for service improvement (anonymized)',
      };
    } 
   // Log successful deletion
    console.log(`Data deletion completed:`, {
      deletionId,
      userId: user._id,
      deletedData,
      retainedData,
      timestamp: new Date().toISOString(),
    });

    const response: DataDeletionResponse = {
      success: true,
      deletionId,
      deletedData,
      retainedData,
    };

    return NextResponse.json(response, { status: 200 });

  } catch (error) {
    console.error('Data deletion error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to delete user data', details: apiError.message },
      { status: 500 }
    );
  }
}

/**
 * Perform complete data deletion (GDPR Right to be Forgotten)
 */
async function performCompleteDataDeletion(
  userId: string, 
  deletedData: DataDeletionResponse['deletedData']
) {
  // 1. Get all user's chatbots
  const userChatbots = await Chatbot.find({ ownerId: userId });
  const chatbotIds = userChatbots.map(bot => bot._id);

  // 2. Delete all knowledge items for user's chatbots
  const knowledgeDeleteResult = await KnowledgeItem.deleteMany({
    chatbotId: { $in: chatbotIds }
  });
  deletedData.knowledgeItems = knowledgeDeleteResult.deletedCount;

  // 3. Delete all chat messages for user's chatbots
  const messagesDeleteResult = await ChatMessage.deleteMany({
    chatbotId: { $in: chatbotIds }
  });
  deletedData.chatMessages = messagesDeleteResult.deletedCount;

  // 4. Delete all chatbots
  const chatbotsDeleteResult = await Chatbot.deleteMany({ ownerId: userId });
  deletedData.chatbots = chatbotsDeleteResult.deletedCount;

  // 5. Delete user account
  await User.findByIdAndDelete(userId);
  deletedData.user = true;
}

/**
 * Perform partial data deletion
 */
async function performPartialDataDeletion(
  userId: string,
  dataTypes: string[],
  deletedData: DataDeletionResponse['deletedData']
) {
  const userChatbots = await Chatbot.find({ ownerId: userId });
  const chatbotIds = userChatbots.map(bot => bot._id);

  for (const dataType of dataTypes) {
    switch (dataType) {
      case 'chatMessages':
        const messagesResult = await ChatMessage.deleteMany({
          chatbotId: { $in: chatbotIds }
        });
        deletedData.chatMessages = messagesResult.deletedCount;
        break;

      case 'knowledgeItems':
        const knowledgeResult = await KnowledgeItem.deleteMany({
          chatbotId: { $in: chatbotIds }
        });
        deletedData.knowledgeItems = knowledgeResult.deletedCount;
        break;

      case 'chatbots':
        // Delete chatbots and their associated data
        await KnowledgeItem.deleteMany({ chatbotId: { $in: chatbotIds } });
        await ChatMessage.deleteMany({ chatbotId: { $in: chatbotIds } });
        const chatbotsResult = await Chatbot.deleteMany({ ownerId: userId });
        deletedData.chatbots = chatbotsResult.deletedCount;
        break;

      default:
        console.warn(`Unknown data type for deletion: ${dataType}`);
    }
  }
}

export const POST = withAuth(deleteUserData);