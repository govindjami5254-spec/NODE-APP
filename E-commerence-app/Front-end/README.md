# QuickCart Frontend

A responsive Zepto-style quick-commerce storefront built with React, Vite and plain CSS.

## Features

- Responsive customer storefront
- Search and category filtering
- Product detail pages
- Cart with persistent localStorage state
- Quantity controls
- Wishlist/favorites
- Checkout flow
- Mock order placement and order tracking
- Address management
- Mobile bottom navigation
- Docker + Nginx production image
- `/api/` reverse proxy prepared for the Node/Express backend

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Build

```bash
npm run build
npm run preview
```

## Docker

```bash
docker build -t quick-commerce-frontend .
docker run --rm -p 3000:80 quick-commerce-frontend
```

Open `http://localhost:3000`.

## Backend integration

The frontend currently uses local demo data so it works independently. The Nginx configuration already proxies `/api/` to a Docker Compose service named `backend` on port `5000`.

When the backend is ready, replace the demo data/actions in `src/data/products.js` and `src/App.jsx` with API calls.

## Production notes

- Do not put secrets in frontend source code.
- Payment secrets must stay in the backend.
- Authentication tokens should use a secure strategy once the backend is connected.
- Product images should eventually move to object storage/CDN.
