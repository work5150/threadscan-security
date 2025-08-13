const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }

  // Generate payment success email HTML
  generatePaymentSuccessEmail(orderData) {
    const { customerName, customerEmail, projectTitle, duration, amount, sessionId } = orderData;
    
    return `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { 
            background: linear-gradient(135deg, #dc2626, #f97316); 
            color: white; 
            padding: 30px 20px; 
            border-radius: 12px; 
            text-align: center; 
            margin-bottom: 20px;
        }
        .header h1 { margin: 0; font-size: 28px; }
        .header p { margin: 10px 0 0 0; opacity: 0.9; }
        .content { 
            background: #f8fafc; 
            padding: 30px; 
            border-radius: 12px; 
            margin: 20px 0; 
            border: 1px solid #e2e8f0;
        }
        .detail-row { 
            display: flex; 
            justify-content: space-between; 
            padding: 12px 0; 
            border-bottom: 1px solid #e2e8f0; 
        }
        .detail-row:last-child { border-bottom: none; }
        .detail-label { font-weight: bold; color: #374151; }
        .detail-value { color: #6b7280; text-align: right; }
        .amount { 
            font-size: 24px; 
            font-weight: bold; 
            color: #dc2626; 
            background: #fef2f2;
            padding: 8px 16px;
            border-radius: 8px;
            display: inline-block;
        }
        .footer { 
            text-align: center; 
            color: #6b7280; 
            font-size: 14px; 
            margin-top: 30px; 
            padding: 20px;
            background: #f1f5f9;
            border-radius: 8px;
        }
        .success-badge {
            background: #10b981;
            color: white;
            padding: 8px 16px;
            border-radius: 20px;
            font-size: 14px;
            font-weight: bold;
            display: inline-block;
            margin-bottom: 20px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔒 ThreadScan Purchase Alert</h1>
            <p>New customer purchase notification</p>
        </div>
        
        <div style="text-align: center;">
            <div class="success-badge">✅ Payment Successful</div>
        </div>
        
        <div class="content">
            <h2 style="color: #1f2937; margin-top: 0;">Purchase Details</h2>
            
            <div class="detail-row">
                <span class="detail-label">👤 Customer Name:</span>
                <span class="detail-value"><strong>${customerName}</strong></span>
            </div>
            
            <div class="detail-row">
                <span class="detail-label">📧 Customer Email:</span>
                <span class="detail-value">${customerEmail}</span>
            </div>
            
            <div class="detail-row">
                <span class="detail-label">🛡️ Tool Purchased:</span>
                <span class="detail-value"><strong>${projectTitle}</strong></span>
            </div>
            
            <div class="detail-row">
                <span class="detail-label">⏰ Duration:</span>
                <span class="detail-value">${duration}</span>
            </div>
            
            <div class="detail-row">
                <span class="detail-label">💰 Amount Paid:</span>
                <span class="detail-value"><span class="amount">$${(amount / 100).toFixed(2)}</span></span>
            </div>
            
            <div class="detail-row">
                <span class="detail-label">🔑 Session ID:</span>
                <span class="detail-value" style="font-family: monospace; font-size: 12px;">${sessionId}</span>
            </div>
            
            <div class="detail-row">
                <span class="detail-label">📅 Purchase Time:</span>
                <span class="detail-value">${new Date().toLocaleString('en-US', { 
                  timeZone: 'Asia/Kolkata',
                  dateStyle: 'full',
                  timeStyle: 'medium'
                })}</span>
            </div>
        </div>
        
        <div class="footer">
            <p><strong>🚀 ThreadScan - Advanced Cybersecurity Solutions</strong></p>
            <p>This is an automated notification from ThreadScan Payment System</p>
            <p style="margin-top: 15px; font-size: 12px; color: #9ca3af;">
                © 2024 ThreadScan. All rights reserved.
            </p>
        </div>
    </div>
</body>
</html>
    `;
  }

  // Send payment success notification
  async sendPaymentNotification(orderData) {
    try {
      const emailHtml = this.generatePaymentSuccessEmail(orderData);
      
      const mailOptions = {
        from: `"${process.env.APP_NAME}" <${process.env.EMAIL_USER}>`,
        to: process.env.ADMIN_EMAIL,
        subject: `🎉 New ThreadScan Purchase - ${orderData.projectTitle}`,
        html: emailHtml
      };

      const result = await this.transporter.sendMail(mailOptions);
      
      console.log('✅ Email sent successfully:', result.messageId);
      return { success: true, messageId: result.messageId };
      
    } catch (error) {
      console.error('❌ Email sending failed:', error);
      return { success: false, error: error.message };
    }
  }

  // Test email connection
  async testConnection() {
    try {
      await this.transporter.verify();
      console.log('✅ Email service connection verified');
      return true;
    } catch (error) {
      console.error('❌ Email service connection failed:', error);
      return false;
    }
  }
}

module.exports = new EmailService();
