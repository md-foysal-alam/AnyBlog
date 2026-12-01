import rateLimit from "express-rate-limit";

const json = (message: string) => ({ success: false, message });

export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 20,
    standardHeaders: true, legacyHeaders: false,
    message: json("Too many attempts. Please try again later."),
});

export const otpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 10,
    standardHeaders: true, legacyHeaders: false,
    message: json("Too many attempts. Please try again later."),
});

export const forgotLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, limit: 5,
    standardHeaders: true, legacyHeaders: false,
    message: json("Too many requests. Please try again later."),
});