import express from "express";
import path from "node:path";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// Serves the built client (client/dist) when present; in dev Vite serves it instead.
const clientDist = path.resolve(__dirname, "../../client/dist");
app.use(express.static(clientDist));
app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, "index.html")));

app.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));
