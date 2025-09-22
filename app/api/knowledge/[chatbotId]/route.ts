import { NextRequest, NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import { KnowledgeItem } from '@/lib/models/KnowledgeItem';
import { Chatbot } from '@/lib/models/Chatbot';
import { connectDB } from '@/lib/database';
import { formatApiError } from '@/lib/utils';

// GET /api/knowledge/[chatbotId] - List knowledge items with pagination and search
async function getKnowledgeItems(
  req: AuthenticatedRequest,
  { params }: { params: { chatbotId: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { chatbotId } = params;

    if (!chatbotId) {
      return NextResponse.json(
        { error: 'Chatbot ID is required' },
        { status: 400 }
      );
    }

    // Parse query parameters
    const url = new URL(req.url);
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '20')));
    const search = url.searchParams.get('search') || '';
    const tagsParam = url.searchParams.get('tags');
    const tags = tagsParam ? tagsParam.split(',').map(tag => tag.trim()).filter(tag => tag) : [];

    // Connect to database
    await connectDB();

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

    // Build query options
    const queryOptions = {
      page,
      limit,
      search: search || undefined,
      tags: tags.length > 0 ? tags : undefined,
    };

    // Get knowledge items
    const items = await KnowledgeItem.findByChatbot(chatbot._id, queryOptions);
    
    // Get total count for pagination
    let totalQuery: any = { chatbotId: chatbot._id };
    
    if (search) {
      totalQuery.$text = { $search: search };
    }
    
    if (tags.length > 0) {
      totalQuery.tags = { $in: tags };
    }
    
    const total = await KnowledgeItem.countDocuments(totalQuery);
    
    // Get available tags for filtering
    const availableTags = await KnowledgeItem.getTagsByChatbot(chatbot._id);

    // Calculate pagination info
    const totalPages = Math.ceil(total / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return NextResponse.json({
      success: true,
      items: items.map(item => item.toJSON()),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage,
        hasPrevPage,
      },
      filters: {
        search,
        tags,
        availableTags,
      },
    });

  } catch (error) {
    console.error('Get knowledge items error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to get knowledge items', details: apiError.message },
      { status: 500 }
    );
  }
}

export const GET = withAuth(getKnowledgeItems);