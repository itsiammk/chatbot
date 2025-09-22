import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '../../../../lib/auth-middleware';
import { KnowledgeItem } from '../../../../lib/models/KnowledgeItem';
import { Chatbot } from '../../../../lib/models/Chatbot';
import { connectToDatabase } from '../../../../lib/database';
import { formatApiError } from '../../../../lib/utils';
import { UsageTracker } from '../../../../lib/services/usage-tracker';
import { InputSanitizer } from '../../../../lib/security/input-sanitizer';
import Papa from 'papaparse';

// POST /api/knowledge/import - Import knowledge items
async function importKnowledge(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    const body = await req.json();

    // Validate required fields
    const { chatbotId, content, format } = body;

    if (!chatbotId || typeof chatbotId !== 'string') {
      return NextResponse.json(
        { error: 'Chatbot ID is required' },
        { status: 400 }
      );
    }

    if (!content || typeof content !== 'string') {
      return NextResponse.json(
        { error: 'Content is required' },
        { status: 400 }
      );
    }

    if (!format || !['text', 'csv', 'json'].includes(format)) {
      return NextResponse.json(
        { error: 'Format must be one of: text, csv, json' },
        { status: 400 }
      );
    }

    // Connect to database
    await connectToDatabase();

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

    let knowledgeItems: Array<{ question: string; answer: string; tags?: string[] }> = [];

    // Sanitize and parse content based on format
    let sanitizedContent: string;
    try {
      sanitizedContent = InputSanitizer.sanitizeFileContent(content, format);
    } catch (sanitizeError) {
      return NextResponse.json(
        { error: `File content validation failed: ${sanitizeError instanceof Error ? sanitizeError.message : 'Unknown error'}` },
        { status: 400 }
      );
    }

    // Parse content based on format
    try {
      switch (format) {
        case 'text':
          knowledgeItems = parseTextContent(sanitizedContent);
          break;
        case 'csv':
          knowledgeItems = parseCsvContent(sanitizedContent);
          break;
        case 'json':
          knowledgeItems = parseJsonContent(sanitizedContent);
          break;
      }
    } catch (parseError) {
      return NextResponse.json(
        { error: `Failed to parse ${format} content: ${parseError instanceof Error ? parseError.message : 'Unknown error'}` },
        { status: 400 }
      );
    }

    if (knowledgeItems.length === 0) {
      return NextResponse.json(
        { error: 'No valid knowledge items found in content' },
        { status: 400 }
      );
    }

    // Check if user can add these knowledge items
    const canAdd = await UsageTracker.canAddKnowledgeItems(user._id.toString(), knowledgeItems.length);
    if (!canAdd.allowed) {
      return NextResponse.json(
        { 
          error: canAdd.reason,
          upgradeRequired: canAdd.upgradeRequired,
          currentUsage: canAdd.currentUsage,
          limit: canAdd.limit,
          attemptedToAdd: knowledgeItems.length,
        },
        { status: 403 }
      );
    }

    // Create knowledge items
    const createdItems = [];
    const errors = [];

    for (let i = 0; i < knowledgeItems.length; i++) {
      try {
        const item = knowledgeItems[i];
        
        // Validate item
        if (!item.question || !item.answer) {
          errors.push(`Item ${i + 1}: Question and answer are required`);
          continue;
        }

        if (item.question.length > 1000) {
          errors.push(`Item ${i + 1}: Question too long (max 1000 characters)`);
          continue;
        }

        if (item.answer.length > 5000) {
          errors.push(`Item ${i + 1}: Answer too long (max 5000 characters)`);
          continue;
        }

        const knowledgeItem = new KnowledgeItem({
          chatbotId: chatbot._id,
          question: InputSanitizer.sanitizeText(item.question.trim(), 1000),
          answer: InputSanitizer.sanitizeHtml(item.answer.trim(), { 
            allowHtml: true, 
            maxLength: 5000 
          }),
          tags: (item.tags || []).map(tag => InputSanitizer.sanitizeText(tag, 50)),
        });

        await knowledgeItem.save();
        createdItems.push(knowledgeItem.toJSON());
      } catch (error) {
        errors.push(`Item ${i + 1}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return NextResponse.json({
      success: true,
      imported: createdItems.length,
      total: knowledgeItems.length,
      errors: errors.length > 0 ? errors : undefined,
      items: createdItems,
    }, { status: 201 });

  } catch (error) {
    console.error('Import knowledge error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to import knowledge', details: apiError.message },
      { status: 500 }
    );
  }
}

// Parse plain text content into Q&A pairs
function parseTextContent(content: string): Array<{ question: string; answer: string }> {
  const items: Array<{ question: string; answer: string }> = [];
  
  // Split by double newlines to separate Q&A pairs
  const sections = content.split(/\n\s*\n/).filter(section => section.trim());
  
  for (const section of sections) {
    const lines = section.split('\n').map(line => line.trim()).filter(line => line);
    
    if (lines.length >= 2) {
      // First line is question, rest is answer
      const question = lines[0].replace(/^Q:?\s*/i, '').trim();
      const answer = lines.slice(1).join('\n').replace(/^A:?\s*/i, '').trim();
      
      if (question && answer) {
        items.push({ question, answer });
      }
    }
  }
  
  return items;
}

// Parse CSV content into Q&A pairs
function parseCsvContent(content: string): Array<{ question: string; answer: string; tags?: string[] }> {
  const result = Papa.parse(content, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header: string) => header.toLowerCase().trim(),
  });

  if (result.errors.length > 0) {
    throw new Error(`CSV parsing errors: ${result.errors.map(e => e.message).join(', ')}`);
  }

  const items: Array<{ question: string; answer: string; tags?: string[] }> = [];
  
  for (const row of result.data as any[]) {
    const question = row.question || row.q || '';
    const answer = row.answer || row.a || '';
    const tags = row.tags ? row.tags.split(',').map((tag: string) => tag.trim()).filter((tag: string) => tag) : [];
    
    if (question && answer) {
      items.push({ question, answer, tags });
    }
  }
  
  return items;
}

// Parse JSON content into Q&A pairs
function parseJsonContent(content: string): Array<{ question: string; answer: string; tags?: string[] }> {
  let data;
  
  try {
    data = JSON.parse(content);
  } catch (error) {
    throw new Error('Invalid JSON format');
  }
  
  // Handle array of objects
  if (Array.isArray(data)) {
    return data.map((item, index) => {
      if (!item.question || !item.answer) {
        throw new Error(`Item ${index + 1}: Missing question or answer`);
      }
      return {
        question: item.question,
        answer: item.answer,
        tags: item.tags || [],
      };
    });
  }
  
  // Handle single object
  if (data.question && data.answer) {
    return [{
      question: data.question,
      answer: data.answer,
      tags: data.tags || [],
    }];
  }
  
  throw new Error('JSON must contain question and answer fields');
}

export const POST = withAuth(importKnowledge);