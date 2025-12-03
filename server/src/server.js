/**
 * Express Server Entry Point
 * 
 * Main server configuration for the Restaurant Booking Voice Agent.
 * Handles API routing, MongoDB connection, and middleware setup.
 */

import dotenv from "dotenv";
dotenv.config();

import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import bookingRoutes from "./routes/booking.routes.js";
import weatherRoutes from "./routes/weather.routes.js";
import livekitRoutes from "./routes/livekit.routes.js";
import agentRoutes from "./routes/agent.routes.js";

const app = express();
const PORT = process.env.PORT || 5000;

// ============================================
// MIDDLEWARE CONFIGURATION
// ============================================

// CORS - Allow frontend origin
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
}));

// JSON parsing with increased limit for audio data
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Request logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

// ============================================
// ROUTES
// ============================================

// Health check endpoint for monitoring
app.get('/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// API routes
app.use("/api/bookings", bookingRoutes);  // CRUD operations for bookings
app.use("/api/weather", weatherRoutes);    // Weather forecast endpoints
app.use("/api/livekit", livekitRoutes);    // LiveKit token generation
app.use("/api/agent", agentRoutes);        // Voice agent conversation engine

// 404 handler for unknown routes
app.use((req, res) => {
    res.status(404).json({ 
        error: 'Route not found',
        path: req.path 
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);
    const isDev = process.env.NODE_ENV === 'development';
    
    res.status(err.status || 500).json({
        error: err.message || 'Internal server error',
        ...(isDev && { stack: err.stack })
    });
});

// ============================================
// DATABASE CONNECTION
// ============================================

const MONGO_URI = process.env.MONGODB_URI ;

mongoose.connect(MONGO_URI)
    .then(() => {
        console.log("✅ Connected to MongoDB");
        console.log(`   Database: ${mongoose.connection.name}`);
    })
    .catch((error) => {
        console.error("❌ MongoDB connection error:", error);
    });

// MongoDB event handlers
mongoose.connection.on('disconnected', () => {
    console.warn('⚠️  MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB error:', err);
});

// ============================================
// SERVER STARTUP
// ============================================

app.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`);
    console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`   API: http://localhost:${PORT}/api`);
    console.log(`   Health: http://localhost:${PORT}/health`);
});

// Graceful shutdown handler
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully...');
    await mongoose.connection.close();
    process.exit(0);
});

export default app;
