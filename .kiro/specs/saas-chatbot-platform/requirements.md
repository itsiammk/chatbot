# Requirements Document

## Introduction

This document outlines the requirements for a lightweight SaaS platform that enables businesses to create website-embedded chatbots powered by their own knowledge base. The platform allows businesses to upload FAQ content, generate embed scripts, and provide AI-powered customer support through a chat widget that uses retrieval-augmented generation with Gemini as a fallback.

## Requirements

### Requirement 1: User Authentication and Account Management

**User Story:** As a business owner, I want to create an account and manage my chatbot service, so that I can control access to my chatbot configuration and data.

#### Acceptance Criteria

1. WHEN a user visits the platform THEN the system SHALL provide Firebase-based authentication with email/password and Google OAuth options
2. WHEN a user successfully signs up THEN the system SHALL create a user record with firebaseUid, email, name, plan (defaulting to 'free'), and createdAt timestamp
3. WHEN a new user completes signup THEN the system SHALL present an onboarding modal to create their first chatbot
4. IF a user is not authenticated THEN the system SHALL restrict access to dashboard and chatbot management features

### Requirement 2: Chatbot Creation and Configuration

**User Story:** As a business owner, I want to create and configure a chatbot for my website, so that I can provide automated customer support that matches my brand.

#### Acceptance Criteria

1. WHEN a user creates a chatbot THEN the system SHALL generate a unique public chatbotId (e.g., "cb_abc123")
2. WHEN configuring a chatbot THEN the system SHALL allow setting name, description, website origin whitelist, and branding options (color, avatar, bot name)
3. WHEN a chatbot is created THEN the system SHALL store the configuration with ownerId linking to the user account
4. IF a user is on the free plan THEN the system SHALL limit them to one chatbot

### Requirement 3: Knowledge Base Management

**User Story:** As a business owner, I want to upload and manage my FAQ content, so that my chatbot can provide accurate answers to customer questions.

#### Acceptance Criteria

1. WHEN a user uploads knowledge content THEN the system SHALL support pasting text, uploading CSV/text files, and bulk import via zip files
2. WHEN processing uploaded content THEN the system SHALL auto-split structured text into question-answer pairs and show a preview with mapping options
3. WHEN storing knowledge items THEN the system SHALL create searchable entries with question, answer, and searchableText fields
4. WHEN a user edits knowledge THEN the system SHALL provide a WYSIWYG editor supporting code blocks and links
5. WHEN searching knowledge THEN the system SHALL provide a search interface to find and manage Q&A pairs

### Requirement 4: Embed Script Generation and Security

**User Story:** As a business owner, I want to get an embed script for my website, so that I can add the chatbot widget to my site with minimal technical effort.

#### Acceptance Criteria

1. WHEN a user requests an embed script THEN the system SHALL generate a one-line JavaScript snippet containing only the public chatbotId
2. WHEN the embed script loads THEN the system SHALL validate the origin against the chatbot's whitelist before serving the widget
3. WHEN an unauthorized origin attempts to load the widget THEN the system SHALL return a 403 error
4. WHEN a user regenerates embed keys THEN the system SHALL rotate the validation secrets used for embed requests

### Requirement 5: Chat Widget Functionality

**User Story:** As a website visitor, I want to interact with a chat widget, so that I can get quick answers to my questions about the business.

#### Acceptance Criteria

1. WHEN the widget loads THEN the system SHALL display a floating circular button (56px diameter) in the bottom-right corner
2. WHEN a user clicks the chat button THEN the system SHALL open a panel (360px on desktop, full-screen on mobile)
3. WHEN a user sends a message THEN the system SHALL display typing indicators and process the query through the retrieval system
4. WHEN the system processes a query THEN the system SHALL first search the knowledge base using keyword/text search
5. IF a knowledge base match exceeds the confidence threshold THEN the system SHALL return the KB answer with source marked as 'kb'
6. IF no confident KB match is found THEN the system SHALL call Gemini with limited context and mark source as 'llm'
7. WHEN rate limits are exceeded THEN the system SHALL display appropriate error messages and upgrade prompts

### Requirement 6: Chat Processing and AI Integration

**User Story:** As a system, I want to process chat queries intelligently, so that users receive accurate answers from the knowledge base or appropriate AI-generated responses.

#### Acceptance Criteria

1. WHEN processing a chat query THEN the system SHALL sanitize input and check for PII if required by the plan
2. WHEN searching the knowledge base THEN the system SHALL use MongoDB text search to find relevant items and score by textScore
3. WHEN calling Gemini THEN the system SHALL use temperature 0.0-0.2, max_tokens 250-512, and include only top N KB snippets in context
4. WHEN Gemini is called THEN the system SHALL use the prompt template: "You are a helpful assistant for {companyName}. Only use the below company context..."
5. WHEN saving conversations THEN the system SHALL store userMessage, botResponse, source, sessionId, and createdAt
6. IF Gemini API fails THEN the system SHALL return a fallback message and mark fallback=true

### Requirement 7: Dashboard and Analytics

**User Story:** As a business owner, I want to monitor my chatbot's performance and manage its configuration, so that I can optimize customer support and track usage.

#### Acceptance Criteria

1. WHEN accessing the dashboard THEN the system SHALL display chatbot status (live/not live) with toggle control
2. WHEN viewing chat history THEN the system SHALL show the last 20 conversations with message previews and timestamps
3. WHEN clicking on a conversation THEN the system SHALL open a detailed conversation modal
4. WHEN viewing analytics THEN the system SHALL display placeholder metrics for chats/day, fallback rate, and response time
5. WHEN managing settings THEN the system SHALL allow editing chatbot name, branding, origin whitelist, and reply tone

### Requirement 8: Rate Limiting and Usage Controls

**User Story:** As a platform operator, I want to control API usage and costs, so that I can maintain service quality and manage operational expenses.

#### Acceptance Criteria

1. WHEN processing chat requests THEN the system SHALL implement rate limiting per IP and chatbotId (60 req/min default)
2. WHEN free plan limits are reached THEN the system SHALL display upgrade prompts and restrict further usage
3. WHEN caching is enabled THEN the system SHALL cache identical queries for 2-10 minutes to reduce API calls
4. WHEN monitoring usage THEN the system SHALL track Gemini API calls and estimate costs per chatbot

### Requirement 9: Security and Data Protection

**User Story:** As a business owner, I want my data and my customers' data to be secure, so that I can comply with privacy regulations and maintain trust.

#### Acceptance Criteria

1. WHEN authenticating API requests THEN the system SHALL verify Firebase ID tokens for dashboard access
2. WHEN processing embed requests THEN the system SHALL validate origin headers against chatbot whitelists
3. WHEN storing chat logs THEN the system SHALL optionally redact PII based on plan requirements
4. WHEN requested for GDPR compliance THEN the system SHALL provide data deletion endpoints
5. WHEN handling file uploads THEN the system SHALL scan for XSS and sanitize HTML content

### Requirement 10: Landing Page and Public Interface

**User Story:** As a potential customer, I want to understand the product and sign up easily, so that I can start using the chatbot service for my business.

#### Acceptance Criteria

1. WHEN visiting the landing page THEN the system SHALL display a hero section with headline "Add an AI assistant to your site in minutes"
2. WHEN viewing the landing page THEN the system SHALL show features, how-it-works steps, pricing tiers, and testimonials
3. WHEN clicking the CTA THEN the system SHALL direct users to the Firebase Auth signup flow
4. WHEN the page loads THEN the system SHALL include proper SEO meta tags and Open Graph data