import { Router } from "express";
import {
    signup,
    verifyOTP,
    resendOTP,
    login,
    refreshAccessToken,
    logoutUser,
    logoutAll,
} from "../controllers/auth.controller.js";
import {
    verifyOTPLimiter,
    resendOTPLimiter,
    loginLimiter,
    signupLimiter,
} from "../middleware/rateLimiter.js";
import protect from "../middleware/auth.middleware.js";
import asyncWrapper from "../utils/asyncWrapper.js";
import validate from "../middleware/validation.middleware.js";
import {
    registerSchema,
    loginSchema,
    verifyOTPSchema,
    resendOTPSchema,
} from "../validations/auth.validation.js";

/**
 * Auth Routes
 * Handles authentication endpoints with rate limiting
 */

const router = Router();

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user and send OTP
 * @access  Public
 */
router.post("/register", signupLimiter, validate(registerSchema), asyncWrapper(signup));

/**
 * @route   POST /api/auth/verify-otp
 * @desc    Verify OTP and activate user account
 * @access  Public
 */
router.post("/verify-otp", verifyOTPLimiter, validate(verifyOTPSchema), asyncWrapper(verifyOTP));

/**
 * @route   POST /api/auth/resend-otp
 * @desc    Resend OTP to user's email
 * @access  Public
 */
router.post("/resend-otp", resendOTPLimiter, validate(resendOTPSchema), asyncWrapper(resendOTP));

/**
 * @route   POST /api/auth/login
 * @desc    Login user (only if verified)
 * @access  Public
 */
router.post("/login", loginLimiter, validate(loginSchema), asyncWrapper(login));

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh access token using refresh token cookie
 * @access  Public
 */
router.post("/refresh", asyncWrapper(refreshAccessToken));

/**
 * @route   POST /api/auth/logout
 * @desc    Logout current session
 * @access  Private
 */
router.post("/logout", protect, asyncWrapper(logoutUser));

/**
 * @route   POST /api/auth/logout-all
 * @desc    Logout from all sessions/devices
 * @access  Private
 */
router.post("/logout-all", protect, asyncWrapper(logoutAll));

export default router;
