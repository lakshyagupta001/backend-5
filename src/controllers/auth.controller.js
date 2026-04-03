import {
    signupService,
    verifyOTPService,
    resendOTPService,
    loginService,
    refreshTokenService,
    logoutUserService,
    logoutAllService,
} from "../services/auth.service.js";

const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000,
};

/**
 * @desc    Register a new user and send OTP for verification
 * @route   POST /api/auth/register
 * @access  Public
 */
export const signup = async (req, res, next) => {
    const result = await signupService(req.body);

    res.status(result.statusCode).json({
        status: "success",
        message: result.message,
        data: result.data,
    });
};

/**
 * @desc    Verify OTP and mark user as verified
 * @route   POST /api/auth/verify-otp
 * @access  Public
 */
export const verifyOTP = async (req, res, next) => {
    const result = await verifyOTPService(req.body);

    res.status(200).json({
        status: "success",
        message: result.message,
        data: result.data,
    });
};

/**
 * @desc    Resend OTP to user's email
 * @route   POST /api/auth/resend-otp
 * @access  Public
 */
export const resendOTP = async (req, res, next) => {
    const result = await resendOTPService(req.body);

    res.status(200).json({
        status: "success",
        message: result.message,
        data: result.data,
    });
};

/**
 * @desc    Login user (only if verified)
 * @route   POST /api/auth/login
 * @access  Public
 */
export const login = async (req, res, next) => {
    const reqMeta = {
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip || req.connection.remoteAddress,
    };
    const data = await loginService(req.body, reqMeta);
    res.cookie("refreshToken", data.refreshToken, COOKIE_OPTIONS);

    res.status(200).json({
        status: "success",
        message: "Login successful",
        data: {
            user: data.user,
            accessToken: data.accessToken,
        },
    });
};

export const refreshAccessToken = async (req, res) => {
    const reqMeta = { userAgent: req.get("user-agent"), ipAddress: req.ip };
    const data = await refreshTokenService(req.cookies.refreshToken, reqMeta);
    res.cookie("refreshToken", data.refreshToken, COOKIE_OPTIONS);

    res.status(200).json({
        status: "success",
        data: {
            accessToken: data.accessToken,
        },
    });
};

export const logoutUser = async (req, res) => {
    await logoutUserService(req.sessionId);
    res.clearCookie("refreshToken", COOKIE_OPTIONS);

    res.status(200).json({
        status: "success",
        message: "logged out successfully",
    });
};

export const logoutAll = async (req, res) => {
    await logoutAllService(req.user._id);
    res.clearCookie("refreshToken", COOKIE_OPTIONS);

    res.status(200).json({
        status: "success",
        message: "logged out from all devices",
    });
};


