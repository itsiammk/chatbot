// Export all models
export { User, type IUser } from './User';
export { Chatbot, type IChatbot } from './Chatbot';
export { KnowledgeItem, type IKnowledgeItem } from './KnowledgeItem';
export { ChatMessage, type IChatMessage } from './ChatMessage';

// Re-export database connection utilities
export { connectToDatabase, disconnectFromDatabase } from '../database';

// Re-export database utilities
export { DatabaseUtils } from '../db-utils';

// Re-export database initialization
export { initializeDatabase, dropDatabase, resetDatabase } from '../db-init';