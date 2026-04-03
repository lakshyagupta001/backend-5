import rateLimit, { ipKeyGenerator } from "express-rate-limit";

/**
 * Rate Limiter Middleware
 * Protects against brute-force attacks and abuse
 */

/**
 * Create a custom rate limiter with specified options
 * @param {Object} options - Rate limit options
 * @returns {Function} Express rate limit middleware
 */
const createLimiter = (options) => {
    return rateLimit({
        windowMs: options.windowMs || 15 * 60 * 1000, // Default: 15 minutes
        max: options.max || 5, // Default: 5 requests per window
        message: {
            status: "error",
            message: options.message || "Too many requests, please try again later.",
        },
        standardHeaders: true, // Return rate limit info in headers
        legacyHeaders: false, // Disable X-RateLimit-* headers
        skipSuccessfulRequests: options.skipSuccessfulRequests || false,
        keyGenerator: (req) => {
            // Normalize IP handling using the library helper to avoid IPv6 bypasses
            return ipKeyGenerator(req.ip || req.connection.remoteAddress);
        },
        handler: (req, res, next, options) => {
            res.status(429).json(options.message);
        },
    });
};

/**
 * Rate limiter for OTP verification
 * Strict limits to prevent brute-force attacks on OTP
 * 5 attempts per 15 minutes per IP
 */
export const verifyOTPLimiter = createLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 attempts
    message: "Too many OTP verification attempts. Please try again after 15 minutes.",
    skipSuccessfulRequests: false, // Count all requests
});

/**
 * Rate limiter for resending OTP
 * Prevents email flooding
 * 3 resend requests per 10 minutes per IP
 */
export const resendOTPLimiter = createLimiter({
    windowMs: 10 * 60 * 1000, // 10 minutes
    max: 3, // 3 attempts
    message: "Too many OTP resend requests. Please try again after 10 minutes.",
});

/**
 * Rate limiter for login attempts
 * Prevents credential stuffing attacks
 * 5 attempts per 15 minutes per IP
 */
export const loginLimiter = createLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 attempts
    message: "Too many login attempts. Please try again after 15 minutes.",
    skipSuccessfulRequests: true, // Don't count successful logins
});

/**
 * Rate limiter for signup
 * Prevents mass account creation
 * 5 signups per hour per IP
 */
export const signupLimiter = createLimiter({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5, // 5 signups
    message: "Too many accounts created. Please try again after an hour.",
});

/**
 * General API rate limiter
 * For protecting all API endpoints
 * 100 requests per 15 minutes per IP
 */
export const generalLimiter = createLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // 100 requests
    message: "Too many requests from this IP. Please try again later.",
});

export default {
    verifyOTPLimiter,
    resendOTPLimiter,
    loginLimiter,
    signupLimiter,
    generalLimiter,
};
