import { app } from "./app.js";
import { config } from "./config.js";
import { pool } from "./db.js";
import { initializeDatabase } from "./schema.js";

await initializeDatabase();

const server = app.listen(config.port, "0.0.0.0", () => {
  console.log(`QuickCart API listening on port ${config.port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));