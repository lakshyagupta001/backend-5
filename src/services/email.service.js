import nodemailer from "nodemailer";
import config from "../configs/env.js";

/**
 * Email Service
 * Handles sending OTP emails using Nodemailer with Google OAuth2
 */

// Create reusable transporter with OAuth2
const createTransporter = () => {
    return nodemailer.createTransport({
        service: "gmail",
        auth: {
            type: "OAuth2",
            user: config.EMAIL_USER,
            clientId: config.GOOGLE_CLIENT_ID,
            clientSecret: config.GOOGLE_CLIENT_SECRET,
            refreshToken: config.GOOGLE_REFRESH_TOKEN,
        },
    });
};

/**
 * Generate HTML email template for OTP
 * @param {string} otp - The OTP code
 * @param {number} expiryMinutes - Minutes until expiration
 * @returns {string} HTML email content
 */
const generateOTPEmailTemplate = (otp, expiryMinutes) => {
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Email Verification</title>
        <style>
            body {
                font-family: Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
            }
            .container {
                background-color: #f9f9f9;
                border-radius: 10px;
                padding: 30px;
                text-align: center;
            }
            .otp-code {
                font-size: 36px;
                font-weight: bold;
                color: #4A90E2;
                letter-spacing: 8px;
                padding: 20px;
                background-color: #fff;
                border-radius: 8px;
                margin: 20px 0;
                border: 2px dashed #4A90E2;
            }
            .expiry-notice {
                color: #e74c3c;
                font-size: 14px;
                margin-top: 15px;
            }
            .footer {
                margin-top: 30px;
                font-size: 12px;
                color: #888;
            }
            h2 {
                color: #2c3e50;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <h2>Email Verification</h2>
            <p>Your verification code is:</p>
            <div class="otp-code">${otp}</div>
            <p class="expiry-notice">
                ⏱️ This code will expire in <strong>${expiryMinutes} minutes</strong>
            </p>
            <p>If you didn't request this code, please ignore this email.</p>
            <div class="footer">
                <p>This is an automated message. Please do not reply.</p>
            </div>
        </div>
    </body>
    </html>
    `;
};

/**
 * Generate plain text email for OTP (fallback)
 * @param {string} otp - The OTP code
 * @param {number} expiryMinutes - Minutes until expiration
 * @returns {string} Plain text email content
 */
const generateOTPEmailText = (otp, expiryMinutes) => {
    return `
Email Verification

Your verification code is: ${otp}

This code will expire in ${expiryMinutes} minutes.

If you didn't request this code, please ignore this email.

This is an automated message. Please do not reply.
    `.trim();
};

/**
 * Send OTP verification email
 * @param {string} email - Recipient email address
 * @param {string} otp - The OTP code to send
 * @param {number} expiryMinutes - Minutes until OTP expires
 * @returns {Promise<Object>} Nodemailer send result
 */
export const sendOTPEmail = async (email, otp, expiryMinutes = 10) => {
    const transporter = createTransporter();

    const mailOptions = {
        from: `"Account Verification" <${config.EMAIL_USER}>`,
        to: email,
        subject: "Email Verification - Your OTP Code",
        text: generateOTPEmailText(otp, expiryMinutes),
        html: generateOTPEmailTemplate(otp, expiryMinutes),
    };

    try {
        const result = await transporter.sendMail(mailOptions);
        console.log(`OTP email sent to ${email}: ${result.messageId}`);
        return result;
    } catch (error) {
        console.error("Error sending OTP email:", error);
        throw new Error("Failed to send verification email. Please try again.");
    }
};

/**
 * Send welcome email after successful verification
 * @param {string} email - Recipient email address
 * @param {string} name - User's name
 * @returns {Promise<Object>} Nodemailer send result
 */
export const sendWelcomeEmail = async (email, name) => {
    const transporter = createTransporter();

    const mailOptions = {
        from: `"Welcome" <${config.EMAIL_USER}>`,
        to: email,
        subject: "Welcome - Email Verified Successfully!",
        text: `Hi ${name},\n\nYour email has been verified successfully. Welcome aboard!\n\nYou can now access all features of your account.`,
        html: `
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .success { color: #27ae60; }
            </style>
        </head>
        <body>
            <div class="container">
                <h2 class="success">✅ Email Verified Successfully!</h2>
                <p>Hi ${name},</p>
                <p>Your email has been verified successfully. Welcome aboard!</p>
                <p>You can now access all features of your account.</p>
            </div>
        </body>
        </html>
        `,
    };

    try {
        const result = await transporter.sendMail(mailOptions);
        console.log(`Welcome email sent to ${email}: ${result.messageId}`);
        return result;
    } catch (error) {
        console.error("Error sending welcome email:", error);
        // Don't throw - welcome email is not critical
        return null;
    }
};

export default {
    sendOTPEmail,
    sendWelcomeEmail,
};
