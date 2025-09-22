import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import { KnowledgeItem } from '@/lib/models/KnowledgeItem';
import { connectDB } from '@/lib/database';
import { formatApiError } from '@/lib/utils';
import mongoose from 'mongoose';

// DELETE /api/knowledge/bulk - Delete multiple knowledge items
async function bulkDeleteKnowledgeItems(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    const body = await req.json();

    // Validate required fields
    const { itemIds } = body;

    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      return NextResponse.json(
        { error: 'Item IDs array is required' },
        { status: 400 }
      );
    }

    // Validate all IDs are valid ObjectIds
    for (const id of itemIds) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return NextResponse.json(
          { error: `Invalid item ID: ${id}` },
          { status: 400 }
        );
      }
    }

    // Connect to database
    await connectDB();

    // Find all items and verify ownership through chatbot
    const items = await KnowledgeItem.find({
      _id: { $in: itemIds }
    }).populate({
      path: 'chatbotId',
      select: 'ownerId chatbotId',
    });

    if (items.length === 0) {
      return NextResponse.json(
        { error: 'No knowledge items found' },
        { status: 404 }
      );
    }

    // Verify all items belong to the user
    const unauthorizedItems = items.filter(item => {
      const chatbot = item.chatbotId as { ownerId: mongoose.Types.ObjectId; chatbotId: string };
      return chatbot.ownerId.toString() !== user._id;
    });

    if (unauthorizedItems.length > 0) {
      return NextResponse.json(
        { error: 'Access denied to some items' },
        { status: 403 }
      );
    }

    // Delete all items
    const deleteResult = await KnowledgeItem.deleteMany({
      _id: { $in: itemIds }
    });

    return NextResponse.json({
      success: true,
      deleted: deleteResult.deletedCount,
      requested: itemIds.length,
      message: `Successfully deleted ${deleteResult.deletedCount} knowledge items`,
    });

  } catch (error) {
    console.error('Bulk delete knowledge items error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to delete knowledge items', details: apiError.message },
      { status: 500 }
    );
  }
}

// POST /api/knowledge/bulk - Bulk operations (update tags, etc.)
async function bulkUpdateKnowledgeItems(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    const body = await req.json();

    // Validate required fields
    const { itemIds, operation, data } = body;

    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      return NextResponse.json(
        { error: 'Item IDs array is required' },
        { status: 400 }
      );
    }

    if (!operation || !['addTags', 'removeTags', 'replaceTags'].includes(operation)) {
      return NextResponse.json(
        { error: 'Operation must be one of: addTags, removeTags, replaceTags' },
        { status: 400 }
      );
    }

    // Validate all IDs are valid ObjectIds
    for (const id of itemIds) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return NextResponse.json(
          { error: `Invalid item ID: ${id}` },
          { status: 400 }
        );
      }
    }

    // Connect to database
    await connectDB();

    // Find all items and verify ownership through chatbot
    const items = await KnowledgeItem.find({
      _id: { $in: itemIds }
    }).populate({
      path: 'chatbotId',
      select: 'ownerId chatbotId',
    });

    if (items.length === 0) {
      return NextResponse.json(
        { error: 'No knowledge items found' },
        { status: 404 }
      );
    }

    // Verify all items belong to the user
    const unauthorizedItems = items.filter(item => {
      const chatbot = item.chatbotId as { ownerId: mongoose.Types.ObjectId; chatbotId: string };
      return chatbot.ownerId.toString() !== user._id;
    });

    if (unauthorizedItems.length > 0) {
      return NextResponse.json(
        { error: 'Access denied to some items' },
        { status: 403 }
      );
    }

    // Perform bulk operation
    let updateQuery: Record<string, unknown> = {};
    
    switch (operation) {
      case 'addTags':
        if (!Array.isArray(data.tags)) {
          return NextResponse.json(
            { error: 'Tags array is required for addTags operation' },
            { status: 400 }
          );
        }
        updateQuery = {
          $addToSet: { tags: { $each: (data.tags as string[]).map((tag: string) => tag.trim().toLowerCase()) } }
        };
        break;
        
      case 'removeTags':
        if (!Array.isArray(data.tags)) {
          return NextResponse.json(
            { error: 'Tags array is required for removeTags operation' },
            { status: 400 }
          );
        }
        updateQuery = {
          $pullAll: { tags: (data.tags as string[]).map((tag: string) => tag.trim().toLowerCase()) }
        };
        break;
        
      case 'replaceTags':
        if (!Array.isArray(data.tags)) {
          return NextResponse.json(
            { error: 'Tags array is required for replaceTags operation' },
            { status: 400 }
          );
        }
        updateQuery = {
          $set: { tags: (data.tags as string[]).map((tag: string) => tag.trim().toLowerCase()) }
        };
        break;
    }

    // Update all items
    const updateResult = await KnowledgeItem.updateMany(
      { _id: { $in: itemIds } },
      updateQuery
    );

    return NextResponse.json({
      success: true,
      updated: updateResult.modifiedCount,
      requested: itemIds.length,
      operation,
      message: `Successfully updated ${updateResult.modifiedCount} knowledge items`,
    });

  } catch (error) {
    console.error('Bulk update knowledge items error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to update knowledge items', details: apiError.message },
      { status: 500 }
    );
  }
}

export const DELETE = withAuth(bulkDeleteKnowledgeItems);
export const POST = withAuth(bulkUpdateKnowledgeItems);