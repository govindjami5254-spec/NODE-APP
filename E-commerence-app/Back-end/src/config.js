import "dotenv/config";

export const config = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 5000),
  databaseUrl: process.env.DATABASE_URL || "postgresql://quickcart:quickcart@localhost:5432/quickcart",
  jwtSecret: process.env.JWT_SECRET || "development-only-change-me",
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:3000"
};