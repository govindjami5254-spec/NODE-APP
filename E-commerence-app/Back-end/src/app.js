import express from "express";
import cors from "cors";
import helmet from "helmet";
import routes from "./routes.js";
import { config } from "./config.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: config.corsOrigin === "*" ? true : config.corsOrigin,
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));

app.use("/api", routes);

app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((error, _req, res, _next) => {
  console.error(error);

  const status = Number(error.status) || (error.code === "23505" ? 409 : 500);
  const message = status >= 500 ? "Internal server error" : error.message;

  res.status(status).json({ error: message });
});