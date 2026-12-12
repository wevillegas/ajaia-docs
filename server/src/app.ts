import "./env";
import express, { type ErrorRequestHandler } from "express";
import path from "node:path";
import { ZodError } from "zod";
import { HttpError, prisma } from "./lib";
import { authRouter, usersRouter } from "./auth";
import { documentsRouter } from "./documents";
import { importRouter } from "./import";

export const app = express();
// Render puts one proxy in front of the app: trust it so req.ip (used by the login rate limit) is the client's IP.
app.set("trust proxy", 1);

app.use(express.json({ limit: "1mb" }));

// Used by Render's health check: also proves the database is reachable.
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, db: "up" });
  } catch (err) {
    console.error("Health check: database unreachable", err);
    res.status(503).json({ ok: false, db: "down" });
  }
});
app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/documents", importRouter); // before documentsRouter so "/import" never reads as an :id
app.use("/api/documents", documentsRouter);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Serves the built client (client/dist) when present; in dev Vite serves it instead.
const clientDist = path.resolve(__dirname, "../../client/dist");
app.use(express.static(clientDist));
app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, "index.html")));

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const message = err.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message)).join("; ");
    return res.status(400).json({ error: message });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  // body-parser errors (malformed JSON, body over 1MB) carry a safe status + message.
  if (err?.expose && typeof err.status === "number") return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
app.use(errorHandler);
