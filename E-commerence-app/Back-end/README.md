# QuickCart Backend

Node.js + Express + PostgreSQL backend for the QuickCart quick-commerce frontend.

## Included

- REST API
- PostgreSQL connection pool
- Database initialization and seed
- JWT authentication
- Customer registration/login
- Products
- Categories
- Cart
- Addresses
- Orders
- Admin product management
- Health check
- Security headers
- CORS
- Docker-ready

## API

### Health

GET `/api/health`

### Authentication

POST `/api/auth/register`

POST `/api/auth/login`

GET `/api/auth/me`

### Catalog

GET `/api/categories`

GET `/api/products`

GET `/api/products/:id`

### Cart

GET `/api/cart`

POST `/api/cart/items`

PATCH `/api/cart/items/:productId`

DELETE `/api/cart/items/:productId`

DELETE `/api/cart`

### Addresses

GET `/api/addresses`

POST `/api/addresses`

### Orders

POST `/api/orders`

GET `/api/orders`

GET `/api/orders/:id`

### Admin

GET `/api/admin/products`

POST `/api/admin/products`

PATCH `/api/admin/products/:id`

DELETE `/api/admin/products/:id`

## Local development

Create `.env` from `.env.example`, then:

```bash
npm install
npm run dev
```

The server runs on port 5000.

## Docker

The backend expects a PostgreSQL service named `postgres` when running inside Docker Compose.

```bash
docker build -t quick-commerce-backend .
docker run --rm -p 5000:5000 --env-file .env quick-commerce-backend
```

For the complete stack, use the Docker Compose file from the root project.
