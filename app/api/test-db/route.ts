import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../lib/database';
import mongoose from 'mongoose';

export async function GET(request: NextRequest) {
  try {
    console.log('🔍 Testing database connection...');
    
    // Test database connection
    await connectToDatabase();
    
    // Test a simple query
    const adminDb = mongoose.connection.db;
    const collections = await adminDb.listCollections().toArray();
    
    console.log('✅ Database connection test successful');
    console.log('Available collections:', collections.map(c => c.name));
    
    return NextResponse.json({
      success: true,
      message: 'Database connection successful',
      database: mongoose.connection.name,
      readyState: mongoose.connection.readyState,
      collections: collections.map(c => c.name),
    });
    
  } catch (error) {
    console.error('❌ Database connection test failed:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      details: error instanceof Error ? error.stack : 'No details',
    }, { status: 500 });
  }
}