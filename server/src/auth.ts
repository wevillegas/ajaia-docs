import { Router, type RequestHandler } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma, HttpError } from "./lib";

declare global {
  namespace Express {
    interface Request {
      userId: string;
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("JWT_SECRET is not set");

const publicUser = { id: true, name: true, email: true } as const;

// Compared against when the email is unknown so both failure paths take the same time.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new HttpError(401, "Authentication required");
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (typeof payload === "string" || !payload.sub) throw new Error();
    req.userId = payload.sub;
  } catch {
    throw new HttpError(401, "Invalid or expired token");
  }
  next();
};

const loginBody = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
});

// Brute-force guard: 10 login attempts per IP per 15 minutes (in-memory, per instance).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many login attempts, try again later" },
});

export const authRouter = Router();

authRouter.post("/login", loginLimiter, async (req, res) => {
  const { email, password } = loginBody.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, "Invalid email or password");
  const token = jwt.sign({}, JWT_SECRET, { subject: user.id, expiresIn: "7d" });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId }, select: publicUser });
  if (!user) throw new HttpError(401, "User no longer exists");
  res.json({ user });
});

export const usersRouter = Router();

usersRouter.get("/", requireAuth, async (req, res) => {
  const users = await prisma.user.findMany({
    where: { id: { not: req.userId } },
    select: publicUser,
    orderBy: { name: "asc" },
  });
  res.json({ users });
});
