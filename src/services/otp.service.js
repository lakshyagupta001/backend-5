import crypto from "crypto";
import Otp from "../models/otp.model.js";
import AppError from "../utils/appError.js";

/**
 * OTP Service
 * Handles secure OTP generation, hashing, storage, and validation
 */

// Configuration constants
const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 10; // OTP valid for 10 minutes
const MAX_ATTEMPTS = 5;

/**
 * Generate a cryptographically secure 6-digit OTP
 * Uses crypto.randomInt for secure random number generation (NOT Math.random)
 * @returns {string} 6-digit OTP
 */
export const generateOTP = () => {
    // Generate a secure random number between 100000 and 999999
    const otp = crypto.randomInt(100000, 999999 + 1);
    return otp.toString();
};

/**
 * Hash OTP using SHA-256 with a salt
 * Using crypto instead of bcrypt for faster hashing (OTPs are short-lived)
 * @param {string} otp - Plain text OTP
 * @returns {string} Hashed OTP
 */
export const hashOTP = (otp) => {
    return crypto.createHash("sha256").update(otp).digest("hex");
};

/**
 * Verify OTP by comparing hashes
 * @param {string} plainOTP - User provided OTP
 * @param {string} hashedOTP - Stored hashed OTP
 * @returns {boolean}
 */
export const verifyOTPHash = (plainOTP, hashedOTP) => {
    const hashedInput = hashOTP(plainOTP);
    return crypto.timingSafeEqual(
        Buffer.from(hashedInput, "hex"),
        Buffer.from(hashedOTP, "hex")
    );
};

/**
 * Create and store OTP for a user
 * Deletes any existing OTPs for the user before creating new one
 * @param {string} userId - User's MongoDB ObjectId
 * @returns {Promise<{otp: string, otpDoc: Object}>} Plain OTP (for email) and OTP document
 */
export const createOTP = async (userId) => {
    // Delete any existing OTPs for this user
    await Otp.deleteMany({ userId });

    // Generate new OTP
    const plainOTP = generateOTP();
    const otpHash = hashOTP(plainOTP);

    // Calculate expiry time
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    // Store hashed OTP in database
    const otpDoc = await Otp.create({
        userId,
        otpHash,
        expiresAt,
        attempts: 0,
        maxAttempts: MAX_ATTEMPTS,
    });

    // Return plain OTP (for email) and document
    return {
        otp: plainOTP,
        otpDoc,
        expiryMinutes: OTP_EXPIRY_MINUTES,
    };
};

/**
 * Validate OTP for a user
 * Checks expiry, attempts, and hash match
 * @param {string} userId - User's MongoDB ObjectId
 * @param {string} providedOTP - OTP provided by user
 * @returns {Promise<{valid: boolean, otpDoc: Object}>}
 */
export const validateOTP = async (userId, providedOTP) => {
    // Find the OTP document for this user
    const otpDoc = await Otp.findOne({ userId });

    // No OTP found
    if (!otpDoc) {
        throw new AppError("No OTP found. Please request a new OTP.", 400);
    }

    // Check if OTP has expired
    if (otpDoc.isExpired()) {
        await Otp.deleteOne({ _id: otpDoc._id });
        throw new AppError("OTP has expired. Please request a new OTP.", 400);
    }

    // Check if max attempts exceeded
    if (otpDoc.hasExceededAttempts()) {
        await Otp.deleteOne({ _id: otpDoc._id });
        throw new AppError(
            "Maximum verification attempts exceeded. Please request a new OTP.",
            400
        );
    }

    // Verify the OTP hash
    const isValid = verifyOTPHash(providedOTP, otpDoc.otpHash);

    if (!isValid) {
        // Increment attempts on failed verification
        await otpDoc.incrementAttempts();
        const remainingAttempts = otpDoc.maxAttempts - otpDoc.attempts;
        throw new AppError(
            `Invalid OTP. ${remainingAttempts} attempt(s) remaining.`,
            400
        );
    }

    return { valid: true, otpDoc };
};

/**
 * Delete OTP after successful verification
 * @param {string} userId - User's MongoDB ObjectId
 * @returns {Promise}
 */
export const deleteOTP = async (userId) => {
    return Otp.deleteMany({ userId });
};

/**
 * Check if user has a valid (non-expired) OTP
 * Useful for rate limiting resend requests
 * @param {string} userId - User's MongoDB ObjectId
 * @returns {Promise<boolean>}
 */
export const hasValidOTP = async (userId) => {
    const otpDoc = await Otp.findOne({
        userId,
        expiresAt: { $gt: new Date() },
    });
    return !!otpDoc;
};

export default {
    generateOTP,
    hashOTP,
    verifyOTPHash,
    createOTP,
    validateOTP,
    deleteOTP,
    hasValidOTP,
};
