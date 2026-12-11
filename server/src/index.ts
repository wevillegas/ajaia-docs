import { app } from "./app";

const PORT = Number(process.env.PORT) || 3000;

// 0.0.0.0 so the platform's router (Render) can reach the process, not just localhost.
app.listen(PORT, "0.0.0.0", () => console.log(`Server listening on port ${PORT}`));
