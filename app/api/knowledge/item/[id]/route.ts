import { NextRequest, NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import { KnowledgeItem } from '@/lib/models/KnowledgeItem';
import { Chatbot } from '@/lib/models/Chatbot';
import { connectDB } from '@/lib/database';
import { formatApiError } from '@/lib/utils';
import { InputSanitizer } from '@/lib/security/input-sanitizer';
import mongoose from 'mongoose';

// GET /api/knowledge/item/[id] - Get a single knowledge item
async function getKnowledgeItem(
  req: AuthenticatedRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { id } = params;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'Valid knowledge item ID is required' },
        { status: 400 }
      );
    }

    // Connect to database
    await connectDB();

    // Find knowledge item and verify ownership through chatbot
    const item = await KnowledgeItem.findById(id).populate({
      path: 'chatbotId',
      select: 'ownerId chatbotId',
    });

    if (!item) {
      return NextResponse.json(
        { error: 'Knowledge item not found' },
        { status: 404 }
      );
    }

    const chatbot = item.chatbotId as any;
    if (chatbot.ownerId.toString() !== user._id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      item: item.toJSON(),
    });

  } catch (error) {
    console.error('Get knowledge item error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to get knowledge item', details: apiError.message },
      { status: 500 }
    );
  }
}

// PUT /api/knowledge/item/[id] - Update a knowledge item
async function updateKnowledgeItem(
  req: AuthenticatedRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { id } = params;
    const body = await req.json();

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'Valid knowledge item ID is required' },
        { status: 400 }
      );
    }

    // Validate update fields
    const { question, answer, tags } = body;

    if (question !== undefined) {
      if (typeof question !== 'string' || question.trim().length === 0) {
        return NextResponse.json(
          { error: 'Question must be a non-empty string' },
          { status: 400 }
        );
      }

      if (question.length > 1000) {
        return NextResponse.json(
          { error: 'Question must be 1000 characters or less' },
          { status: 400 }
        );
      }
    }

    if (answer !== undefined) {
      if (typeof answer !== 'string' || answer.trim().length === 0) {
        return NextResponse.json(
          { error: 'Answer must be a non-empty string' },
          { status: 400 }
        );
      }

      if (answer.length > 5000) {
        return NextResponse.json(
          { error: 'Answer must be 5000 characters or less' },
          { status: 400 }
        );
      }
    }

    if (tags !== undefined) {
      if (!Array.isArray(tags)) {
        return NextResponse.json(
          { error: 'Tags must be an array' },
          { status: 400 }
        );
      }

      for (const tag of tags) {
        if (typeof tag !== 'string' || tag.length > 50) {
          return NextResponse.json(
            { error: 'Each tag must be a string with 50 characters or less' },
            { status: 400 }
          );
        }
      }
    }

    // Connect to database
    await connectDB();

    // Find knowledge item and verify ownership through chatbot
    const item = await KnowledgeItem.findById(id).populate({
      path: 'chatbotId',
      select: 'ownerId chatbotId',
    });

    if (!item) {
      return NextResponse.json(
        { error: 'Knowledge item not found' },
        { status: 404 }
      );
    }

    const chatbot = item.chatbotId as any;
    if (chatbot.ownerId.toString() !== user._id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // Update fields with sanitization
    const updates: any = {};
    if (question !== undefined) {
      updates.question = InputSanitizer.sanitizeText(question.trim(), 1000);
    }
    if (answer !== undefined) {
      updates.answer = InputSanitizer.sanitizeHtml(answer.trim(), { 
        allowHtml: true, 
        maxLength: 5000 
      });
    }
    if (tags !== undefined) {
      updates.tags = tags.map((tag: string) => 
        InputSanitizer.sanitizeText(tag.trim().toLowerCase(), 50)
      );
    }

    // Update the item
    const updatedItem = await KnowledgeItem.findByIdAndUpdate(
      id,
      updates,
      { new: true, runValidators: true }
    );

    return NextResponse.json({
      success: true,
      item: updatedItem?.toJSON(),
    });

  } catch (error) {
    console.error('Update knowledge item error:', error);
    
    // Handle mongoose validation errors
    if (error instanceof Error && error.name === 'ValidationError') {
      return NextResponse.json(
        { error: 'Validation failed', details: error.message },
        { status: 400 }
      );
    }

    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to update knowledge item', details: apiError.message },
      { status: 500 }
    );
  }
}

// DELETE /api/knowledge/item/[id] - Delete a knowledge item
async function deleteKnowledgeItem(
  req: AuthenticatedRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { id } = params;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'Valid knowledge item ID is required' },
        { status: 400 }
      );
    }

    // Connect to database
    await connectDB();

    // Find knowledge item and verify ownership through chatbot
    const item = await KnowledgeItem.findById(id).populate({
      path: 'chatbotId',
      select: 'ownerId chatbotId',
    });

    if (!item) {
      return NextResponse.json(
        { error: 'Knowledge item not found' },
        { status: 404 }
      );
    }

    const chatbot = item.chatbotId as any;
    if (chatbot.ownerId.toString() !== user._id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // Delete the item
    await KnowledgeItem.findByIdAndDelete(id);

    return NextResponse.json({
      success: true,
      message: 'Knowledge item deleted successfully',
    });

  } catch (error) {
    console.error('Delete knowledge item error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to delete knowledge item', details: apiError.message },
      { status: 500 }
    );
  }
}

export const GET = withAuth(getKnowledgeItem);
export const PUT = withAuth(updateKnowledgeItem);
export const DELETE = withAuth(deleteKnowledgeItem);