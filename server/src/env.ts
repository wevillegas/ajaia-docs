import fs from "node:fs";

// Load .env only when it exists (local dev, tests); on Render the env comes from the dashboard.
// Imported first by app.ts so JWT_SECRET is set before auth.ts reads it.
if (fs.existsSync(".env")) process.loadEnvFile(".env");
