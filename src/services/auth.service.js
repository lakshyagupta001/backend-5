import crypto from "crypto";
import otpService from "./otp.service.js";
import emailService from "./email.service.js";
import AppError from "../utils/appError.js";
import { accessToken, refreshToken, verifyRefreshToken, hashToken } from "../utils/auth.js";
import {
    createAuthUserDAO,
    createSessionDAO,
    findAuthUserByEmailDAO,
    findAuthUserByEmailWithPasswordDAO,
    findSessionByHashDAO,
    revokeSessionDAO,
    revokeAllSessionsDAO,
    verifyUserEmailDAO,
} from "../daos/auth.dao.js";

const hashPassword = (password, salt) => {
    return crypto
        .pbkdf2Sync(password, salt, 1000, 64, "sha512")
        .toString("hex");
};

const verifyPassword = (password, salt, hashedPassword) => {
    return hashPassword(password, salt) === hashedPassword;
};

const createSessionAndTokens = async (userId, reqMeta) => {
    const rawRefreshToken = refreshToken(userId);
    const hashedRefreshToken = hashToken(rawRefreshToken);

    const session = await createSessionDAO({
        userId,
        refreshToken: hashedRefreshToken,
        userAgent: reqMeta.userAgent || "unknown",
        ipAddress: reqMeta.ipAddress || "unknown",
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    return {
        accessToken: accessToken(userId, session._id),
        refreshToken: rawRefreshToken,
    };
};

export const signupService = async ({ name, email, password }) => {
    const normalizedEmail = email.toLowerCase();
    const existingUser = await findAuthUserByEmailDAO(normalizedEmail);

    if (existingUser) {
        if (!existingUser.isVerified) {
            // Re-registration for an unverified account should rotate the OTP, not create a duplicate user.
            const { otp, expiryMinutes } = await otpService.createOTP(existingUser._id);
            await emailService.sendOTPEmail(existingUser.email, otp, expiryMinutes);

            return {
                statusCode: 200,
                message: "Account exists but not verified. A new OTP has been sent to your email.",
                data: {
                    userId: existingUser._id,
                    email: existingUser.email,
                },
            };
        }

        throw new AppError("Email is already registered", 409);
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const hashedPassword = hashPassword(password, salt);

    const user = await createAuthUserDAO({
        name,
        email: normalizedEmail,
        password: hashedPassword,
        salt,
        isVerified: false,
    });

    const { otp, expiryMinutes } = await otpService.createOTP(user._id);
    await emailService.sendOTPEmail(user.email, otp, expiryMinutes);

    return {
        statusCode: 201,
        message: "Registration successful. Please verify your email with the OTP sent.",
        data: {
            userId: user._id,
            email: user.email,
        },
    };
};

export const verifyOTPService = async ({ email, otp }) => {
    const user = await findAuthUserByEmailDAO(email.toLowerCase());

    if (!user) {
        throw new AppError("User not found", 404);
    }

    if (user.isVerified) {
        throw new AppError("Email is already verified", 400);
    }

    await otpService.validateOTP(user._id, otp);

    // Verification is the only point where the account becomes active for login.
    await verifyUserEmailDAO(user);
    await otpService.deleteOTP(user._id);

    emailService.sendWelcomeEmail(user.email, user.name).catch(console.error);

    return {
        message: "Email verified successfully. You can now login.",
        data: {
            userId: user._id,
            email: user.email,
            isVerified: user.isVerified,
        },
    };
};

export const resendOTPService = async ({ email }) => {
    const user = await findAuthUserByEmailDAO(email.toLowerCase());

    if (!user) {
        throw new AppError("User not found", 404);
    }

    if (user.isVerified) {
        throw new AppError("Email is already verified", 400);
    }

    const { otp, expiryMinutes } = await otpService.createOTP(user._id);
    await emailService.sendOTPEmail(user.email, otp, expiryMinutes);

    return {
        message: "A new OTP has been sent to your email.",
        data: {
            userId: user._id,
            email: user.email,
        },
    };
};

export const loginService = async ({ email, password }, reqMeta) => {
    const user = await findAuthUserByEmailWithPasswordDAO(email.toLowerCase());

    if (!user) {
        throw new AppError("Invalid email or password", 401);
    }

    if (!user.isVerified) {
        // Login attempts from unverified users trigger a fresh OTP to keep the flow recoverable.
        const { otp, expiryMinutes } = await otpService.createOTP(user._id);
        await emailService.sendOTPEmail(user.email, otp, expiryMinutes);
        throw new AppError("Email not verified. A new OTP has been sent to your email.", 403);
    }

    if (!verifyPassword(password, user.salt, user.password)) {
        throw new AppError("Invalid email or password", 401);
    }

    const tokens = await createSessionAndTokens(user._id, reqMeta);

    return {
        ...tokens,
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            isVerified: user.isVerified,
        },
    };
};

export const refreshTokenService = async (rawToken, reqMeta) => {
    if (!rawToken) {
        throw new AppError("refresh token is required", 401);
    }

    const decoded = verifyRefreshToken(rawToken);
    const hashedToken = hashToken(rawToken);
    const session = await findSessionByHashDAO(decoded.id, hashedToken);

    if (!session) {
        throw new AppError("refresh token is invalid", 401);
    }

    if (session.isRevoked) {
        // A used refresh token being presented again indicates replay or theft.
        await revokeAllSessionsDAO(decoded.id);
        throw new AppError(
            "refresh token reuse detected — all sessions have been revoked",
            401
        );
    }

    await revokeSessionDAO(session._id);

    return createSessionAndTokens(decoded.id, reqMeta);
};

export const logoutUserService = async (sessionId) => {
    await revokeSessionDAO(sessionId);
};

export const logoutAllService = async (userId) => {
    await revokeAllSessionsDAO(userId);
};
