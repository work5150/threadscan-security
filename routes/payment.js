const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Order = require('../models/Order');
const Notification = require('../models/Notification');
const emailService = require('../services/emailService');
const Joi = require('joi');

const router = express.Router();

// Validation schemas
const createCheckoutSchema = Joi.object({
  projectTitle: Joi.string().required(),
  duration: Joi.string().required(),
  price: Joi.number().min(0.5).required(),
  customerEmail: Joi.string().email().required(),
  customerName: Joi.string().required()
});

// Create Stripe checkout session
router.post('/create-checkout-session', async (req, res) => {
  try {
    // Validate request body
    const { error, value } = createCheckoutSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details[0].message
      });
    }

    const { projectTitle, duration, price, customerEmail, customerName } = value;
    const amountInCents = Math.round(price * 100);

    // Check if customer exists in Stripe
    let customer;
    const existingCustomers = await stripe.customers.list({
      email: customerEmail,
      limit: 1,
    });

    if (existingCustomers.data.length > 0) {
      customer = existingCustomers.data[0];
    } else {
      // Create new customer
      customer = await stripe.customers.create({
        email: customerEmail,
        name: customerName,
      });
    }

    // Create Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      customer: customer.id,
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `${projectTitle} - ${duration} Access`,
              description: `Access to ${projectTitle} for ${duration}`,
            },
            unit_amount: amountInCents,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${process.env.APP_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.APP_URL}/payment-cancelled`,
      metadata: {
        projectTitle,
        duration,
        customerName,
        customerEmail
      },
    });

    // Create order in MongoDB
    const order = new Order({
      customerName,
      customerEmail,
      projectTitle,
      duration,
      amount: amountInCents,
      stripeSessionId: session.id,
      status: 'pending'
    });

    await order.save();

    console.log(`✅ Order created: ${order._id} for ${customerEmail}`);

    res.json({
      sessionId: session.id,
      url: session.url,
      orderId: order._id
    });

  } catch (error) {
    console.error('❌ Checkout session creation failed:', error);
    res.status(500).json({
      error: 'Failed to create checkout session',
      message: error.message
    });
  }
});

// Verify payment and send notification
router.post('/verify-payment', async (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: 'Session ID is required' });
    }

    // Retrieve session from Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    // Find order in database
    const order = await Order.findOne({ stripeSessionId: sessionId });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Update order status if payment is successful
    if (session.payment_status === 'paid' && order.status === 'pending') {
      order.status = 'completed';
      order.stripePaymentIntentId = session.payment_intent;
      await order.save();
      console.log(`✅ Order completed: ${order._id}`);
    }

    // Send email notification if not already sent (for both pending and completed orders)
    if (!order.emailNotificationSent) {
      try {
        const emailResult = await emailService.sendPaymentNotification({
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          projectTitle: order.projectTitle,
          duration: order.duration,
          amount: order.amount,
          sessionId: sessionId
        });

        if (emailResult.success) {
          // Mark email as sent
          await order.markEmailSent();

          // Create notification record
          const notification = new Notification({
            type: 'payment_success',
            recipientEmail: process.env.ADMIN_EMAIL,
            customerName: order.customerName,
            customerEmail: order.customerEmail,
            orderId: order._id,
            projectTitle: order.projectTitle,
            amount: order.amount,
            sessionId: sessionId,
            status: 'sent',
            sentAt: new Date()
          });

          await notification.save();
          console.log(`📧 Email notification sent for order: ${order._id}`);
        } else {
          console.error(`❌ Email notification failed for order: ${order._id}`);
        }
      } catch (emailError) {
        console.error('❌ Email notification error:', emailError);
      }
    }

    res.json({
      success: true,
      session: {
        id: session.id,
        payment_status: session.payment_status,
        amount_total: session.amount_total
      },
      order: {
        id: order._id,
        status: order.status,
        emailSent: order.emailNotificationSent
      }
    });

  } catch (error) {
    console.error('❌ Payment verification failed:', error);
    res.status(500).json({
      error: 'Payment verification failed',
      message: error.message
    });
  }
});

// Get order details
router.get('/order/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    
    const order = await Order.findById(orderId);
    
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({
      order: {
        id: order._id,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        projectTitle: order.projectTitle,
        duration: order.duration,
        amount: order.formattedAmount,
        status: order.status,
        createdAt: order.createdAt,
        emailSent: order.emailNotificationSent
      }
    });

  } catch (error) {
    console.error('❌ Get order failed:', error);
    res.status(500).json({
      error: 'Failed to get order',
      message: error.message
    });
  }
});

// Stripe webhook handler
router.post('/webhook', express.raw({type: 'application/json'}), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('❌ Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  switch (event.type) {
    case 'checkout.session.completed':
      const session = event.data.object;
      console.log(`🎉 Payment successful for session: ${session.id}`);
      
      // Update order status
      try {
        const order = await Order.findOne({ stripeSessionId: session.id });
        if (order && order.status === 'pending') {
          order.status = 'completed';
          order.stripePaymentIntentId = session.payment_intent;
          await order.save();
          console.log(`✅ Order updated via webhook: ${order._id}`);
        }
      } catch (error) {
        console.error('❌ Webhook order update failed:', error);
      }
      break;

    case 'payment_intent.payment_failed':
      const paymentIntent = event.data.object;
      console.log(`❌ Payment failed: ${paymentIntent.id}`);
      break;

    default:
      console.log(`Unhandled event type ${event.type}`);
  }

  res.json({received: true});
});

module.exports = router;
