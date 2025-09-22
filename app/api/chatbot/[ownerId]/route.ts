import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import { Chatbot } from '@/lib/models/Chatbot';
import { connectDB } from '@/lib/database';
import { formatApiError } from '@/lib/utils';

// GET /api/chatbot/[ownerId] - List user's chatbots
async function getChatbots(
  req: AuthenticatedRequest,
  { params }: { params: { ownerId: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { ownerId } = params;

    // Verify that the user can only access their own chatbots
    if (user._id !== ownerId) {
      return NextResponse.json(
        { error: 'Access denied. You can only view your own chatbots.' },
        { status: 403 }
      );
    }

    // Connect to database
    await connectDB();

    // Get query parameters for filtering and pagination
    const url = new URL(req.url);
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');
    const isActive = url.searchParams.get('isActive');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';

    // Validate pagination parameters
    if (page < 1 || limit < 1 || limit > 100) {
      return NextResponse.json(
        { error: 'Invalid pagination parameters. Page must be >= 1, limit must be 1-100.' },
        { status: 400 }
      );
    }

    // Build query filter
    const filter: Record<string, unknown> = { ownerId: user._id };
    
    if (isActive !== null && isActive !== undefined) {
      if (isActive === 'true') {
        filter.isActive = true;
      } else if (isActive === 'false') {
        filter.isActive = false;
      }
    }

    // Build sort object
    const sortObj: Record<string, 1 | -1> = {};
    const validSortFields = ['createdAt', 'updatedAt', 'name'];
    if (validSortFields.includes(sortBy)) {
      sortObj[sortBy] = sortOrder === 'asc' ? 1 : -1;
    } else {
      sortObj.createdAt = -1; // Default sort
    }

    // Calculate skip for pagination
    const skip = (page - 1) * limit;

    // Execute queries
    const [chatbots, totalCount] = await Promise.all([
      Chatbot.find(filter)
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .lean(),
      Chatbot.countDocuments(filter)
    ]);

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return NextResponse.json({
      success: true,
      chatbots,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNextPage,
        hasPrevPage,
      },
      meta: {
        sortBy,
        sortOrder,
        isActive: isActive || 'all',
      }
    });

  } catch (error) {
    console.error('Get chatbots error:', error);

    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to retrieve chatbots', details: apiError.message },
      { status: 500 }
    );
  }
}

export const GET = withAuth(getChatbots);