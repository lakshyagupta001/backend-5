import mongoose from "mongoose";

/**
 * OTP Model
 * Stores hashed OTPs with expiration and attempt tracking for brute-force protection
 */
const otpSchema = new mongoose.Schema(
    {
        // Reference to the user this OTP belongs to
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        // Hashed OTP - NEVER store plain OTP
        otpHash: {
            type: String,
            required: true,
        },
        // OTP expiration time (5-10 minutes from creation)
        expiresAt: {
            type: Date,
            required: true,
        },
        // Track verification attempts for brute-force protection
        attempts: {
            type: Number,
            default: 0,
        },
        // Maximum allowed attempts before invalidation
        maxAttempts: {
            type: Number,
            default: 5,
        },
    },
    { timestamps: true }
);

// TTL index - automatically delete expired OTPs
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Compound index for efficient lookups
otpSchema.index({ userId: 1, expiresAt: 1 });

/**
 * Check if OTP has expired
 * @returns {boolean}
 */
otpSchema.methods.isExpired = function () {
    return Date.now() > this.expiresAt.getTime();
};

/**
 * Check if max attempts exceeded
 * @returns {boolean}
 */
otpSchema.methods.hasExceededAttempts = function () {
    return this.attempts >= this.maxAttempts;
};

/**
 * Increment attempt counter
 * @returns {Promise}
 */
otpSchema.methods.incrementAttempts = async function () {
    this.attempts += 1;
    return this.save();
};

export default mongoose.model("Otp", otpSchema);
