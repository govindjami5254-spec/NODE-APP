import jwt from "jsonwebtoken";
import { config } from "./config.js";
import { query } from "./db.js";

export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

export function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const token = header.slice(7);

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}

export async function requireUserExists(req, res, next) {
  const result = await query("SELECT id, role FROM users WHERE id = $1", [req.user.id]);
  if (!result.rowCount) {
    return res.status(401).json({ error: "User no longer exists" });
  }
  req.user.role = result.rows[0].role;
  next();
}