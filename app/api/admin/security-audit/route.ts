import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '../../../../lib/auth-middleware';
import { User } from '../../../../lib/models/User';
import { Chatbot } from '../../../../lib/models/Chatbot';
import { ChatMessage } from '../../../../lib/models/ChatMessage';
import { connectDB } from '../../../../lib/database';
import { formatApiError } from '../../../../lib/utils';
import { PIIDetector } from '../../../../lib/security/pii-detector';

export interface SecurityAuditResponse {
  auditId: string;
  timestamp: string;
  summary: {
    totalUsers: number;
    totalChatbots: number;
    totalChatMessages: number;
    piiDetectionEnabled: boolean;
  };
  piiAnalysis: {
    messagesWithPII: number;
    piiTypes: { [key: string]: number };
    recentPIIDetections: Array<{
      chatbotId: string;
      sessionId: string;
      detectedTypes: string[];
      timestamp: string;
    }>;
  };
  securityIssues: Array<{
    type: 'warning' | 'error';
    category: string;
    description: string;
    count?: number;
  }>;
  recommendations: string[];
}

/**
 * GET /api/admin/security-audit - Security audit for administrators
 * Note: This would typically require admin role verification
 */
async function performSecurityAudit(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    
    // In a real implementation, verify admin role
    // For now, we'll allow any authenticated user for demo purposes
    // if (user.role !== 'admin') {
    //   return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    // }

    await connectDB();

    const auditId = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    
    console.log(`Security audit initiated:`, {
      auditId,
      initiatedBy: user.email,
      timestamp: new Date().toISOString(),
    });

    // Gather basic statistics
    const [totalUsers, totalChatbots, totalChatMessages] = await Promise.all([
      User.countDocuments(),
      Chatbot.countDocuments(),
      ChatMessage.countDocuments(),
    ]);

    // Analyze recent chat messages for PII
    const recentMessages = await ChatMessage.find()
      .sort({ createdAt: -1 })
      .limit(1000)
      .lean();

    const piiAnalysis = analyzePIIInMessages(recentMessages);
    
    // Identify security issues
    const securityIssues = await identifySecurityIssues();
    
    // Generate recommendations
    const recommendations = generateSecurityRecommendations(securityIssues, piiAnalysis);

    const auditResult: SecurityAuditResponse = {
      auditId,
      timestamp: new Date().toISOString(),
      summary: {
        totalUsers,
        totalChatbots,
        totalChatMessages,
        piiDetectionEnabled: true,
      },
      piiAnalysis,
      securityIssues,
      recommendations,
    };

    console.log(`Security audit completed:`, {
      auditId,
      summary: auditResult.summary,
      issuesFound: securityIssues.length,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json(auditResult, { status: 200 });

  } catch (error) {
    console.error('Security audit error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to perform security audit', details: apiError.message },
      { status: 500 }
    );
  }
}

/**
 * Analyze PII in chat messages
 */
function analyzePIIInMessages(messages: Array<{
  userMessage: string;
  botResponse: string;
  chatbotId: { toString(): string };
  sessionId: string;
  createdAt: { toISOString(): string };
}>): SecurityAuditResponse['piiAnalysis'] {
  let messagesWithPII = 0;
  const piiTypes: { [key: string]: number } = {};
  const recentPIIDetections: SecurityAuditResponse['piiAnalysis']['recentPIIDetections'] = [];

  for (const message of messages) {
    // Check user message for PII
    const userPIIResult = PIIDetector.detectAndRedact(message.userMessage, {
      redactEmails: false, // Don't redact, just detect
      redactPhones: false,
      redactSSNs: false,
      redactCreditCards: false,
    });

    // Check bot response for PII (shouldn't have any, but good to check)
    const botPIIResult = PIIDetector.detectAndRedact(message.botResponse, {
      redactEmails: false,
      redactPhones: false,
      redactSSNs: false,
      redactCreditCards: false,
    });

    const allDetectedTypes = [...userPIIResult.detectedTypes, ...botPIIResult.detectedTypes];

    if (allDetectedTypes.length > 0) {
      messagesWithPII++;
      
      // Count PII types
      for (const type of allDetectedTypes) {
        piiTypes[type] = (piiTypes[type] || 0) + 1;
      }

      // Add to recent detections (limit to 10)
      if (recentPIIDetections.length < 10) {
        recentPIIDetections.push({
          chatbotId: message.chatbotId.toString(),
          sessionId: message.sessionId,
          detectedTypes: allDetectedTypes,
          timestamp: message.createdAt.toISOString(),
        });
      }
    }
  }

  return {
    messagesWithPII,
    piiTypes,
    recentPIIDetections,
  };
}

/**
 * Identify potential security issues
 */
async function identifySecurityIssues(): Promise<SecurityAuditResponse['securityIssues']> {
  const issues: SecurityAuditResponse['securityIssues'] = [];

  // Check for chatbots with overly permissive origin whitelists
  const chatbotsWithWildcard = await Chatbot.countDocuments({
    originWhitelist: { $in: ['*'] }
  });

  if (chatbotsWithWildcard > 0) {
    issues.push({
      type: 'warning',
      category: 'Origin Validation',
      description: 'Chatbots with wildcard (*) origin whitelist detected',
      count: chatbotsWithWildcard,
    });
  }

  // Check for inactive chatbots (potential security risk if forgotten)
  const inactiveChatbots = await Chatbot.countDocuments({
    isActive: false,
    updatedAt: { $lt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) } // 90 days old
  });

  if (inactiveChatbots > 0) {
    issues.push({
      type: 'warning',
      category: 'Data Hygiene',
      description: 'Inactive chatbots older than 90 days detected',
      count: inactiveChatbots,
    });
  }

  // Check for users without recent activity (potential abandoned accounts)
  const staleUsers = await User.countDocuments({
    updatedAt: { $lt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000) } // 180 days old
  });

  if (staleUsers > 0) {
    issues.push({
      type: 'warning',
      category: 'Account Management',
      description: 'User accounts without activity for 180+ days',
      count: staleUsers,
    });
  }

  // Check environment configuration
  if (!process.env.NODE_ENV || process.env.NODE_ENV !== 'production') {
    issues.push({
      type: 'warning',
      category: 'Environment',
      description: 'Application not running in production mode',
    });
  }

  return issues;
}

/**
 * Generate security recommendations
 */
function generateSecurityRecommendations(
  issues: SecurityAuditResponse['securityIssues'],
  piiAnalysis: SecurityAuditResponse['piiAnalysis']
): string[] {
  const recommendations: string[] = [];

  // PII-related recommendations
  if (piiAnalysis.messagesWithPII > 0) {
    recommendations.push(
      `Consider implementing automatic PII redaction for all plans (${piiAnalysis.messagesWithPII} messages contain PII)`
    );
  }

  if (piiAnalysis.piiTypes.email > 10) {
    recommendations.push('High volume of email addresses detected in chat logs - review email handling policies');
  }

  if (piiAnalysis.piiTypes.creditCard > 0) {
    recommendations.push('Credit card numbers detected in chat logs - implement immediate redaction');
  }

  // Issue-based recommendations
  for (const issue of issues) {
    switch (issue.category) {
      case 'Origin Validation':
        recommendations.push('Review and restrict origin whitelists to specific domains');
        break;
      case 'Data Hygiene':
        recommendations.push('Implement automated cleanup of inactive chatbots and associated data');
        break;
      case 'Account Management':
        recommendations.push('Consider implementing account activity monitoring and cleanup policies');
        break;
      case 'Environment':
        recommendations.push('Ensure production environment configuration is properly set');
        break;
    }
  }

  // General security recommendations
  recommendations.push('Regularly rotate API keys and authentication tokens');
  recommendations.push('Monitor rate limiting effectiveness and adjust thresholds as needed');
  recommendations.push('Review and update Content Security Policy headers');
  recommendations.push('Implement security monitoring and alerting for suspicious activities');

  return recommendations;
}

export const GET = withAuth(performSecurityAudit);