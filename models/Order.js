const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  // Customer Information
  customerName: {
    type: String,
    required: true,
    trim: true
  },
  customerEmail: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  
  // Product Information
  projectTitle: {
    type: String,
    required: true
  },
  duration: {
    type: String,
    required: true
  },
  
  // Payment Information
  amount: {
    type: Number,
    required: true // Amount in cents
  },
  currency: {
    type: String,
    default: 'usd'
  },
  
  // Stripe Information
  stripeSessionId: {
    type: String,
    required: true,
    unique: true
  },
  stripePaymentIntentId: {
    type: String
  },
  
  // Order Status
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'cancelled'],
    default: 'pending'
  },
  
  // Metadata
  metadata: {
    type: Object,
    default: {}
  },
  
  // Email Notification Status
  emailNotificationSent: {
    type: Boolean,
    default: false
  },
  emailNotificationSentAt: {
    type: Date
  }
}, {
  timestamps: true // Adds createdAt and updatedAt
});

// Indexes for better performance
orderSchema.index({ stripeSessionId: 1 });
orderSchema.index({ customerEmail: 1 });
orderSchema.index({ status: 1 });
orderSchema.index({ createdAt: -1 });

// Virtual for formatted amount
orderSchema.virtual('formattedAmount').get(function() {
  return (this.amount / 100).toFixed(2);
});

// Method to mark email as sent
orderSchema.methods.markEmailSent = function() {
  this.emailNotificationSent = true;
  this.emailNotificationSentAt = new Date();
  return this.save();
};

module.exports = mongoose.model('Order', orderSchema);
