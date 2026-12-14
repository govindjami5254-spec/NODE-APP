# QuickCart Database

QuickCart uses PostgreSQL as its primary database.

PostgreSQL runs in its own Docker container. You do not need PostgreSQL installed on the host machine.

## Database

Database name:

quickcart

User:

quickcart

The password is supplied through Docker Compose environment variables.

## Application schema

The Node.js backend owns the application schema.

When the backend starts, it runs:

backend/src/schema.js

This creates:

- users
- categories
- products
- addresses
- carts
- cart_items
- orders
- order_items

The backend seed command can populate initial categories, products and the admin account:

npm run seed

## Persistence

Docker Compose should mount a named volume:

postgres_data:/var/lib/postgresql/data

Do not use:

docker compose down -v

unless you intentionally want to delete the database.

## Connecting from the backend

Inside Docker Compose, the backend should use:

postgresql://quickcart:quickcart@postgres:5432/quickcart

Notice that `postgres` is the Docker Compose service name.

The backend should NOT use:

localhost:5432

when connecting to PostgreSQL from inside its container.

## Connecting from the host

If PostgreSQL is exposed in Docker Compose:

localhost:5432

can be used by tools such as DBeaver or pgAdmin.
