import express from "express";
import { query, transaction } from "./db.js";
import { asyncHandler, authenticate, requireAdmin } from "./middleware.js";
import { createToken, hashPassword, publicUser, verifyPassword } from "./auth.js";

const router = express.Router();

const money = (value) => Number(value);

function productFromRow(row) {
  return {
    id: row.id,
    category: row.category_slug ? row.category_slug : row.category_id,
    categoryId: row.category_id,
    name: row.name,
    slug: row.slug,
    unit: row.unit,
    price: money(row.price),
    mrp: money(row.mrp),
    emoji: row.emoji,
    description: row.description,
    rating: money(row.rating),
    stock: row.stock,
    popular: row.popular
  };
}

async function getProduct(id) {
  const result = await query(
    `SELECT p.*, c.slug AS category_slug
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.id = $1 AND p.active = TRUE`,
    [id]
  );
  return result.rows[0] || null;
}

async function getOrCreateCart(client, userId) {
  const existing = await client.query("SELECT id FROM carts WHERE user_id = $1", [userId]);
  if (existing.rowCount) return existing.rows[0].id;
  const created = await client.query(
    "INSERT INTO carts (user_id) VALUES ($1) RETURNING id",
    [userId]
  );
  return created.rows[0].id;
}

async function getCart(userId) {
  return transaction(async (client) => {
    const cartId = await getOrCreateCart(client, userId);
    const result = await client.query(
      `SELECT ci.product_id, ci.quantity, p.name, p.unit, p.price, p.mrp, p.emoji, p.stock
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.cart_id = $1
       ORDER BY p.name`,
      [cartId]
    );

    const items = result.rows.map((row) => ({
      productId: row.product_id,
      quantity: row.quantity,
      name: row.name,
      unit: row.unit,
      price: money(row.price),
      mrp: money(row.mrp),
      emoji: row.emoji,
      stock: row.stock
    }));

    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    return { cartId, items, subtotal };
  });
}

router.get("/health", asyncHandler(async (_req, res) => {
  const result = await query("SELECT NOW() AS time");
  res.json({ status: "ok", database: "connected", time: result.rows[0].time });
}));

router.post("/auth/register", asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.body || {};
  if (!name || !email || !password || password.length < 8) {
    return res.status(400).json({ error: "Name, email and password of at least 8 characters are required" });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const exists = await query("SELECT id FROM users WHERE email = $1", [normalizedEmail]);
  if (exists.rowCount) return res.status(409).json({ error: "Email is already registered" });

  const passwordHash = await hashPassword(password);
  const result = await query(
    `INSERT INTO users (name, email, phone, password_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, phone, role`,
    [name.trim(), normalizedEmail, phone?.trim() || null, passwordHash]
  );

  const user = result.rows[0];
  res.status(201).json({ user: publicUser(user), token: createToken(user) });
}));

router.post("/auth/login", asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "Email and password are required" });

  const result = await query("SELECT * FROM users WHERE email = $1", [email.trim().toLowerCase()]);
  if (!result.rowCount || !(await verifyPassword(password, result.rows[0].password_hash))) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const user = result.rows[0];
  res.json({ user: publicUser(user), token: createToken(user) });
}));

router.get("/auth/me", authenticate, asyncHandler(async (req, res) => {
  const result = await query(
    "SELECT id, name, email, phone, role FROM users WHERE id = $1",
    [req.user.id]
  );
  if (!result.rowCount) return res.status(404).json({ error: "User not found" });
  res.json({ user: publicUser(result.rows[0]) });
}));

router.get("/categories", asyncHandler(async (_req, res) => {
  const result = await query(
    `SELECT id, name, slug, emoji
     FROM categories
     ORDER BY name`
  );
  res.json(result.rows);
}));

router.get("/products", asyncHandler(async (req, res) => {
  const { category, q, popular, limit = "50", offset = "0" } = req.query;
  const values = [];
  const conditions = ["p.active = TRUE"];

  if (category) {
    values.push(category);
    conditions.push(`c.slug = $${values.length}`);
  }

  if (q) {
    values.push(`%${q}%`);
    conditions.push(`p.name ILIKE $${values.length}`);
  }

  if (popular === "true") conditions.push("p.popular = TRUE");

  const parsedLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const parsedOffset = Math.max(Number(offset) || 0, 0);

  values.push(parsedLimit, parsedOffset);

  const result = await query(
    `SELECT p.*, c.slug AS category_slug
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY p.popular DESC, p.name ASC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  res.json({ products: result.rows.map(productFromRow) });
}));

router.get("/products/:id", asyncHandler(async (req, res) => {
  const product = await getProduct(Number(req.params.id));
  if (!product) return res.status(404).json({ error: "Product not found" });
  res.json({ product: productFromRow(product) });
}));

router.get("/cart", authenticate, asyncHandler(async (req, res) => {
  res.json(await getCart(req.user.id));
}));

router.post("/cart/items", authenticate, asyncHandler(async (req, res) => {
  const productId = Number(req.body?.productId);
  const quantity = Number(req.body?.quantity || 1);

  if (!Number.isInteger(productId) || quantity < 1) {
    return res.status(400).json({ error: "Valid productId and positive quantity are required" });
  }

  await transaction(async (client) => {
    const product = await client.query(
      "SELECT id, stock, active FROM products WHERE id = $1",
      [productId]
    );
    if (!product.rowCount || !product.rows[0].active) {
      const error = new Error("Product not found");
      error.status = 404;
      throw error;
    }
    if (product.rows[0].stock < quantity) {
      const error = new Error("Insufficient stock");
      error.status = 409;
      throw error;
    }

    const cartId = await getOrCreateCart(client, req.user.id);
    await client.query(
      `INSERT INTO cart_items (cart_id, product_id, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (cart_id, product_id)
       DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity`,
      [cartId, productId, quantity]
    );
    await client.query("UPDATE carts SET updated_at = NOW() WHERE id = $1", [cartId]);
  });

  res.status(201).json(await getCart(req.user.id));
}));

router.patch("/cart/items/:productId", authenticate, asyncHandler(async (req, res) => {
  const productId = Number(req.params.productId);
  const quantity = Number(req.body?.quantity);

  if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity < 0) {
    return res.status(400).json({ error: "Product ID and non-negative integer quantity are required" });
  }

  await transaction(async (client) => {
    const cart = await client.query("SELECT id FROM carts WHERE user_id = $1", [req.user.id]);
    if (!cart.rowCount) return;

    if (quantity === 0) {
      await client.query(
        "DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2",
        [cart.rows[0].id, productId]
      );
    } else {
      const stock = await client.query("SELECT stock FROM products WHERE id = $1 AND active = TRUE", [productId]);
      if (!stock.rowCount) {
        const error = new Error("Product not found");
        error.status = 404;
        throw error;
      }
      if (stock.rows[0].stock < quantity) {
        const error = new Error("Insufficient stock");
        error.status = 409;
        throw error;
      }
      await client.query(
        `UPDATE cart_items SET quantity = $1
         WHERE cart_id = $2 AND product_id = $3`,
        [quantity, cart.rows[0].id, productId]
      );
    }
  });

  res.json(await getCart(req.user.id));
}));

router.delete("/cart/items/:productId", authenticate, asyncHandler(async (req, res) => {
  const productId = Number(req.params.productId);
  await query(
    `DELETE FROM cart_items
     WHERE cart_id = (SELECT id FROM carts WHERE user_id = $1)
     AND product_id = $2`,
    [req.user.id, productId]
  );
  res.json(await getCart(req.user.id));
}));

router.delete("/cart", authenticate, asyncHandler(async (req, res) => {
  await query(
    `DELETE FROM cart_items
     WHERE cart_id = (SELECT id FROM carts WHERE user_id = $1)`,
    [req.user.id]
  );
  res.json({ items: [], subtotal: 0 });
}));

router.get("/addresses", authenticate, asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT id, label, address_line, city, state, postal_code, latitude, longitude, is_default
     FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC`,
    [req.user.id]
  );
  res.json({ addresses: result.rows });
}));

router.post("/addresses", authenticate, asyncHandler(async (req, res) => {
  const { label = "Home", addressLine, city, state, postalCode, latitude, longitude, isDefault = false } = req.body || {};
  if (!addressLine || !city || !state || !postalCode) {
    return res.status(400).json({ error: "Address line, city, state and postal code are required" });
  }

  const address = await transaction(async (client) => {
    if (isDefault) {
      await client.query("UPDATE addresses SET is_default = FALSE WHERE user_id = $1", [req.user.id]);
    }
    const result = await client.query(
      `INSERT INTO addresses
        (user_id, label, address_line, city, state, postal_code, latitude, longitude, is_default)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, label, address_line, city, state, postal_code, latitude, longitude, is_default`,
      [req.user.id, label, addressLine, city, state, postalCode, latitude || null, longitude || null, isDefault]
    );
    return result.rows[0];
  });

  res.status(201).json({ address });
}));

router.post("/orders", authenticate, asyncHandler(async (req, res) => {
  const { addressId, paymentMethod = "cod" } = req.body || {};
  const allowedPaymentMethods = new Set(["cod", "upi", "card"]);
  if (!allowedPaymentMethods.has(paymentMethod)) {
    return res.status(400).json({ error: "Unsupported payment method" });
  }

  const order = await transaction(async (client) => {
    const cartResult = await client.query(
      `SELECT ci.product_id, ci.quantity, p.name, p.unit, p.price, p.stock
       FROM cart_items ci
       JOIN carts c ON c.id = ci.cart_id
       JOIN products p ON p.id = ci.product_id
       WHERE c.user_id = $1
       FOR UPDATE OF p`,
      [req.user.id]
    );

    if (!cartResult.rowCount) {
      const error = new Error("Cart is empty");
      error.status = 400;
      throw error;
    }

    for (const item of cartResult.rows) {
      if (item.quantity > item.stock) {
        const error = new Error(`Insufficient stock for ${item.name}`);
        error.status = 409;
        throw error;
      }
    }

    const subtotal = cartResult.rows.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
    const deliveryFee = subtotal >= 299 ? 0 : 25;
    const handlingFee = 5;
    const total = subtotal + deliveryFee + handlingFee;

    if (addressId) {
      const address = await client.query(
        "SELECT id FROM addresses WHERE id = $1 AND user_id = $2",
        [addressId, req.user.id]
      );
      if (!address.rowCount) {
        const error = new Error("Invalid delivery address");
        error.status = 400;
        throw error;
      }
    }

    const orderNumber = `QC${Date.now().toString().slice(-9)}`;
    const created = await client.query(
      `INSERT INTO orders
        (order_number, user_id, address_id, status, payment_method, payment_status, subtotal, delivery_fee, handling_fee, total)
       VALUES ($1,$2,$3,'confirmed',$4,'pending',$5,$6,$7,$8)
       RETURNING *`,
      [orderNumber, req.user.id, addressId || null, paymentMethod, subtotal, deliveryFee, handlingFee, total]
    );

    for (const item of cartResult.rows) {
      await client.query(
        `INSERT INTO order_items
          (order_id, product_id, product_name, unit, unit_price, quantity, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [created.rows[0].id, item.product_id, item.name, item.unit, item.price, item.quantity, Number(item.price) * item.quantity]
      );

      await client.query(
        "UPDATE products SET stock = stock - $1, updated_at = NOW() WHERE id = $2",
        [item.quantity, item.product_id]
      );
    }

    await client.query(
      "DELETE FROM cart_items WHERE cart_id = (SELECT id FROM carts WHERE user_id = $1)",
      [req.user.id]
    );

    return created.rows[0];
  });

  res.status(201).json({
    order: {
      id: order.id,
      orderNumber: order.order_number,
      status: order.status,
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      subtotal: money(order.subtotal),
      deliveryFee: money(order.delivery_fee),
      handlingFee: money(order.handling_fee),
      total: money(order.total),
      createdAt: order.created_at
    }
  });
}));

router.get("/orders", authenticate, asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT id, order_number, status, payment_method, payment_status,
            subtotal, delivery_fee, handling_fee, total, created_at
     FROM orders
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [req.user.id]
  );

  res.json({
    orders: result.rows.map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      status: row.status,
      paymentMethod: row.payment_method,
      paymentStatus: row.payment_status,
      subtotal: money(row.subtotal),
      deliveryFee: money(row.delivery_fee),
      handlingFee: money(row.handling_fee),
      total: money(row.total),
      createdAt: row.created_at
    }))
  });
}));

router.get("/orders/:id", authenticate, asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT * FROM orders WHERE id = $1 AND user_id = $2`,
    [Number(req.params.id), req.user.id]
  );
  if (!result.rowCount) return res.status(404).json({ error: "Order not found" });

  const order = result.rows[0];
  const items = await query(
    `SELECT product_id, product_name, unit, unit_price, quantity, line_total
     FROM order_items WHERE order_id = $1 ORDER BY id`,
    [order.id]
  );

  res.json({
    order: {
      id: order.id,
      orderNumber: order.order_number,
      status: order.status,
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      subtotal: money(order.subtotal),
      deliveryFee: money(order.delivery_fee),
      handlingFee: money(order.handling_fee),
      total: money(order.total),
      createdAt: order.created_at,
      items: items.rows.map((item) => ({
        productId: item.product_id,
        name: item.product_name,
        unit: item.unit,
        unitPrice: money(item.unit_price),
        quantity: item.quantity,
        lineTotal: money(item.line_total)
      }))
    }
  });
}));

router.get("/admin/products", authenticate, requireAdmin, asyncHandler(async (_req, res) => {
  const result = await query(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     ORDER BY p.created_at DESC`
  );
  res.json({ products: result.rows.map(productFromRow) });
}));

router.post("/admin/products", authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const { categoryId, name, slug, unit, price, mrp, emoji, description, stock = 0, popular = false } = req.body || {};
  if (!name || !slug || !unit || price == null || mrp == null) {
    return res.status(400).json({ error: "name, slug, unit, price and mrp are required" });
  }

  const result = await query(
    `INSERT INTO products
      (category_id, name, slug, unit, price, mrp, emoji, description, stock, popular)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING *`,
    [categoryId || null, name, slug, unit, price, mrp, emoji || null, description || null, stock, popular]
  );

  res.status(201).json({ product: result.rows[0] });
}));

router.patch("/admin/products/:id", authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const allowed = ["categoryId", "name", "unit", "price", "mrp", "emoji", "description", "stock", "popular", "active"];
  const fields = [];
  const values = [];

  for (const key of allowed) {
    if (req.body?.[key] !== undefined) {
      const column = {
        categoryId: "category_id",
        name: "name",
        unit: "unit",
        price: "price",
        mrp: "mrp",
        emoji: "emoji",
        description: "description",
        stock: "stock",
        popular: "popular",
        active: "active"
      }[key];
      values.push(req.body[key]);
      fields.push(`${column} = $${values.length}`);
    }
  }

  if (!fields.length) return res.status(400).json({ error: "No valid fields supplied" });

  values.push(Number(req.params.id));
  const result = await query(
    `UPDATE products SET ${fields.join(", ")}, updated_at = NOW()
     WHERE id = $${values.length}
     RETURNING *`,
    values
  );

  if (!result.rowCount) return res.status(404).json({ error: "Product not found" });
  res.json({ product: result.rows[0] });
}));

router.delete("/admin/products/:id", authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const result = await query(
    `UPDATE products SET active = FALSE, updated_at = NOW()
     WHERE id = $1
     RETURNING id`,
    [Number(req.params.id)]
  );

  if (!result.rowCount) return res.status(404).json({ error: "Product not found" });
  res.status(204).send();
}));

export default router;