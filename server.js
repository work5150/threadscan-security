const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const connectDB = require('./config/database');
const paymentRoutes = require('./routes/payment');
const emailService = require('./services/emailService');

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// Security middleware
app.use(helmet());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// CORS configuration
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true
}));

// Body parsing middleware
app.use('/api/payment/webhook', express.raw({type: 'application/json'})); // Webhook needs raw body
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'ThreadScan Backend',
    version: '1.0.0'
  });
});

// API Routes
app.use('/api/payment', paymentRoutes);

// Test email endpoint (for development)
app.post('/api/test-email', async (req, res) => {
  try {
    const testData = {
      customerName: 'Test Customer',
      customerEmail: 'test@example.com',
      projectTitle: 'Thread Dependency Scanner',
      duration: '30 Days Access',
      amount: 11900, // $119.00
      sessionId: 'cs_test_123456789'
    };

    const result = await emailService.sendPaymentNotification(testData);
    
    if (result.success) {
      res.json({ 
        success: true, 
        message: 'Test email sent successfully',
        messageId: result.messageId 
      });
    } else {
      res.status(500).json({ 
        success: false, 
        error: result.error 
      });
    }
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    message: `Cannot ${req.method} ${req.originalUrl}`
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error('❌ Global error:', error);
  
  res.status(error.status || 500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// Start server
const startServer = async () => {
  try {
    // Test email service connection
    await emailService.testConnection();
    
    app.listen(PORT, () => {
      console.log(`🚀 ThreadScan Backend running on port ${PORT}`);
      console.log(`📧 Admin email: ${process.env.ADMIN_EMAIL}`);
      console.log(`🌐 CORS origin: ${process.env.CORS_ORIGIN}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

module.exports = app;
