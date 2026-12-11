import fs from "node:fs";

// Load .env only when it exists (local dev); on Render the env comes from the dashboard.
if (fs.existsSync(".env")) process.loadEnvFile(".env");

import express, { type ErrorRequestHandler } from "express";
import path from "node:path";
import { ZodError } from "zod";
import { HttpError } from "./lib";
import { authRouter, usersRouter } from "./auth";
import { documentsRouter } from "./documents";
import { importRouter } from "./import";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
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

app.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));
