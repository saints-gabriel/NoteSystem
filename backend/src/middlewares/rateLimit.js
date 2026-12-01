import rateLimit from "express-rate-limit";

export const limiter = rateLimit({
    windowMs: 60000,
    limit: 3,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Muitas tentativas. Tente novamente mais tarde." },
  });
