import { initializeDatabase } from "./schema.js";
import { query, pool } from "./db.js";
import { hashPassword } from "./auth.js";

const categories = [
  ["Fruits & Vegetables", "fruits", "🥦"],
  ["Dairy & Breakfast", "dairy", "🥛"],
  ["Snacks", "snacks", "🍿"],
  ["Beverages", "beverages", "🥤"],
  ["Staples", "staples", "🌾"],
  ["Personal Care", "personal-care", "🧴"]
];

const products = [
  ["fruits", "Fresh Bananas", "fresh-bananas", "6 pcs", 42, 50, "🍌", 4.7, true],
  ["fruits", "Farm Fresh Tomatoes", "farm-fresh-tomatoes", "500 g", 36, 45, "🍅", 4.6, true],
  ["fruits", "Alphonso Mangoes", "alphonso-mangoes", "1 kg", 249, 299, "🥭", 4.8, true],
  ["dairy", "Full Cream Milk", "full-cream-milk", "1 L", 64, 68, "🥛", 4.8, true],
  ["dairy", "Farm Eggs", "farm-eggs", "12 pcs", 96, 110, "🥚", 4.7, true],
  ["dairy", "Greek Yogurt", "greek-yogurt", "400 g", 119, 140, "🍶", 4.5, false],
  ["snacks", "Classic Potato Chips", "classic-potato-chips", "100 g", 35, 40, "🥔", 4.4, true],
  ["snacks", "Chocolate Cookies", "chocolate-cookies", "120 g", 49, 60, "🍪", 4.6, false],
  ["snacks", "Salted Peanuts", "salted-peanuts", "200 g", 75, 90, "🥜", 4.5, false],
  ["beverages", "Sparkling Lemon Drink", "sparkling-lemon-drink", "750 ml", 55, 65, "🍋", 4.3, false],
  ["beverages", "Cold Coffee", "cold-coffee", "300 ml", 89, 100, "☕", 4.6, false],
  ["staples", "Premium Basmati Rice", "premium-basmati-rice", "5 kg", 549, 625, "🍚", 4.8, false],
  ["staples", "Toor Dal", "toor-dal", "1 kg", 159, 185, "🫘", 4.7, false],
  ["personal-care", "Dishwash Liquid", "dishwash-liquid", "500 ml", 99, 120, "🧼", 4.5, false]
];

await initializeDatabase();

for (const [name, slug, emoji] of categories) {
  await query(
    `INSERT INTO categories (name, slug, emoji)
     VALUES ($1, $2, $3)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, emoji = EXCLUDED.emoji`,
    [name, slug, emoji]
  );
}

for (const [categorySlug, name, slug, unit, price, mrp, emoji, rating, popular] of products) {
  await query(
    `INSERT INTO products
      (category_id, name, slug, unit, price, mrp, emoji, rating, stock, popular)
     VALUES (
       (SELECT id FROM categories WHERE slug = $1),
       $2, $3, $4, $5, $6, $7, $8, 100, $9
     )
     ON CONFLICT (slug) DO UPDATE SET
       category_id = EXCLUDED.category_id,
       name = EXCLUDED.name,
       unit = EXCLUDED.unit,
       price = EXCLUDED.price,
       mrp = EXCLUDED.mrp,
       emoji = EXCLUDED.emoji,
       rating = EXCLUDED.rating,
       stock = EXCLUDED.stock,
       popular = EXCLUDED.popular,
       active = TRUE,
       updated_at = NOW()`,
    [categorySlug, name, slug, unit, price, mrp, emoji, rating, popular]
  );
}

const passwordHash = await hashPassword("Admin@12345");

await query(
  `INSERT INTO users (name, email, phone, password_hash, role)
   VALUES ($1, $2, $3, $4, 'admin')
   ON CONFLICT (email) DO UPDATE SET
     name = EXCLUDED.name,
     phone = EXCLUDED.phone,
     password_hash = EXCLUDED.password_hash,
     role = 'admin'`,
  ["QuickCart Admin", "admin@quickcart.local", "9999999999", passwordHash]
);

console.log("Database seeded successfully.");
console.log("Admin login: admin@quickcart.local / Admin@12345");

await pool.end();