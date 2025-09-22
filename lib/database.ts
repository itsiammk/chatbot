import mongoose from 'mongoose';
import { config } from './config';

interface ConnectionState {
  isConnected: boolean;
}

const connection: ConnectionState = {
  isConnected: false,
};

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (connection.isConnected) {
    console.log('Using existing MongoDB connection');
    return mongoose;
  }

  try {
    console.log('Attempting to connect to MongoDB...');
    console.log('MongoDB URI:', config.mongodb.uri ? 'URI present' : 'URI missing');
    console.log('Database name:', config.mongodb.dbName);
    
    const db = await mongoose.connect(config.mongodb.uri, {
      dbName: config.mongodb.dbName,
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000, // Increased timeout
      socketTimeoutMS: 45000,
    });

    connection.isConnected = db.connections[0].readyState === 1;
    
    console.log('✅ Successfully connected to MongoDB');
    console.log('Connection state:', db.connections[0].readyState);
    console.log('Database name:', db.connections[0].name);
    
    return db;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    console.error('Error details:', {
      name: error instanceof Error ? error.name : 'Unknown',
      message: error instanceof Error ? error.message : 'Unknown error',
      code: (error as any)?.code,
      codeName: (error as any)?.codeName,
    });
    throw new Error('Failed to connect to database');
  }
}

export async function disconnectFromDatabase(): Promise<void> {
  if (!connection.isConnected) {
    return;
  }

  try {
    await mongoose.disconnect();
    connection.isConnected = false;
    console.log('Disconnected from MongoDB');
  } catch (error) {
    console.error('MongoDB disconnection error:', error);
    throw new Error('Failed to disconnect from database');
  }
}

// Alias for backward compatibility
export const connectDB = connectToDatabase;

// Handle connection events
mongoose.connection.on('connected', () => {
  console.log('Mongoose connected to MongoDB');
});

mongoose.connection.on('error', (error) => {
  console.error('Mongoose connection error:', error);
});

mongoose.connection.on('disconnected', () => {
  console.log('Mongoose disconnected from MongoDB');
  connection.isConnected = false;
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await disconnectFromDatabase();
  process.exit(0);
});