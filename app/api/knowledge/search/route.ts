import { NextRequest, NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import { KnowledgeItem } from '@/lib/models/KnowledgeItem';
import { Chatbot } from '@/lib/models/Chatbot';
import { connectDB } from '@/lib/database';
import { formatApiError } from '@/lib/utils';

// POST /api/knowledge/search - Search knowledge items across chatbots or within a specific chatbot
async function searchKnowledge(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    const body = await req.json();

    // Validate required fields
    const { query, chatbotId, limit = 10 } = body;

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return NextResponse.json(
        { error: 'Search query is required' },
        { status: 400 }
      );
    }

    if (limit && (typeof limit !== 'number' || limit < 1 || limit > 50)) {
      return NextResponse.json(
        { error: 'Limit must be a number between 1 and 50' },
        { status: 400 }
      );
    }

    // Connect to database
    await connectDB();

    let searchResults;

    if (chatbotId) {
      // Search within a specific chatbot
      if (typeof chatbotId !== 'string') {
        return NextResponse.json(
          { error: 'Chatbot ID must be a string' },
          { status: 400 }
        );
      }

      // Verify chatbot ownership
      const chatbot = await Chatbot.findOne({ 
        chatbotId, 
        ownerId: user._id 
      });

      if (!chatbot) {
        return NextResponse.json(
          { error: 'Chatbot not found or access denied' },
          { status: 404 }
        );
      }

      // Search within this chatbot's knowledge base
      searchResults = await KnowledgeItem.searchByText(
        chatbot._id,
        query.trim(),
        limit
      );
    } else {
      // Search across all user's chatbots
      const userChatbots = await Chatbot.find({ ownerId: user._id }).select('_id');
      const chatbotIds = userChatbots.map(cb => cb._id);

      if (chatbotIds.length === 0) {
        return NextResponse.json({
          success: true,
          results: [],
          query: query.trim(),
          total: 0,
        });
      }

      // Search across all user's chatbots
      searchResults = await KnowledgeItem.find(
        {
          chatbotId: { $in: chatbotIds },
          $text: { $search: query.trim() }
        },
        {
          score: { $meta: 'textScore' }
        }
      )
      .sort({ score: { $meta: 'textScore' } })
      .limit(limit)
      .populate({
        path: 'chatbotId',
        select: 'chatbotId name',
      });
    }

    // Format results
    const formattedResults = searchResults.map((item: any) => {
      const result = item.toJSON();
      
      // Add chatbot info if searching across multiple chatbots
      if (!chatbotId && item.chatbotId) {
        result.chatbot = {
          id: item.chatbotId.chatbotId,
          name: item.chatbotId.name,
        };
      }
      
      // Add search score if available
      if (item.score !== undefined) {
        result.score = item.score;
      }
      
      return result;
    });

    return NextResponse.json({
      success: true,
      results: formattedResults,
      query: query.trim(),
      total: formattedResults.length,
      chatbotId: chatbotId || null,
    });

  } catch (error) {
    console.error('Search knowledge error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to search knowledge', details: apiError.message },
      { status: 500 }
    );
  }
}

export const POST = withAuth(searchKnowledge);