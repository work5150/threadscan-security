const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  // Notification Type
  type: {
    type: String,
    enum: ['payment_success', 'welcome', 'order_update'],
    required: true
  },
  
  // Recipient Information
  recipientEmail: {
    type: String,
    required: true,
    lowercase: true
  },
  
  // Customer Information
  customerName: {
    type: String,
    required: true
  },
  customerEmail: {
    type: String,
    required: true,
    lowercase: true
  },
  
  // Order Information
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true
  },
  projectTitle: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  sessionId: {
    type: String,
    required: true
  },
  
  // Email Status
  status: {
    type: String,
    enum: ['pending', 'sent', 'failed'],
    default: 'pending'
  },
  sentAt: {
    type: Date
  },
  errorMessage: {
    type: String
  }
}, {
  timestamps: true
});

// Indexes
notificationSchema.index({ type: 1 });
notificationSchema.index({ recipientEmail: 1 });
notificationSchema.index({ status: 1 });
notificationSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
