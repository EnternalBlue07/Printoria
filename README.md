# PRINTORA — Premium 3D Printing Marketplace & Custom Printing Studio

> **"Imagine It. Design It. Print It."**

PRINTORA is a full-stack 3D printing marketplace, interactive 3D studio, and custom print quotation platform built with React, TypeScript, Vite, Tailwind CSS, Three.js / React Three Fiber, Framer Motion, Recharts, and an Express.js REST API backed by persistent SQLite (and ready for Supabase PostgreSQL + Storage + Razorpay).

## Architecture Overview

- **Frontend (`/src`)**:
  - Editorial dark industrial aesthetic (`#101114` primary, `#191B20` secondary, `#202229` surfaces, `#FF7138` studio orange, `#E9E3D9` warm cream, `Manrope` + `Space Grotesk` + `JetBrains Mono`).
  - Interactive 3D product viewer & STL/OBJ/3MF custom design inspector using Three.js + React Three Fiber + OrbitControls + lighting presets.
  - Complete e-commerce marketplace: 12+ seeded products across 10 categories, live search, multi-facet filtering, wishlist, dynamic pricing customization (Material, Color, Size, Custom Dimensions, Quantity), cart drawer, checkout, and order tracking.
  - Multi-step Custom 3D Printing Request studio (File upload with real STL/OBJ/3MF 3D preview + STEP/STP metadata, printing parameters, customer conditions, reference images, delivery details, and owner quotation workflow).
  - Customer Account portal: profile, saved addresses, wishlist, order tracking with 11-stage timeline, custom print requests, quotation accept/reject, and verified-order reviews.
  - Owner / Admin Studio Dashboard (`/admin`): KPI overview + Recharts analytics, full Product CRUD + image/3D model upload, Custom Print Request inspection + private file download + Quotation Builder, Order management + status/tracking updates, Review moderation, and Business Settings (WhatsApp number, phone, delivery fees, payment toggles, materials, colors, banners).

- **Backend (`/server`)**:
  - Express.js REST API (`/api/*`) with role-based JWT authentication (`customer` vs `admin`), server-side input validation, Multer secure file uploads (format & size checks, private storage for customer 3D files), and persistent SQLite database (`node:sqlite` / local `.db`).
  - **Supabase PostgreSQL** schema & RLS policies included in `supabase/schema.sql`.
  - **Razorpay** payment order creation + HMAC-SHA256 signature & webhook verification endpoints (`/api/payments/razorpay/*`). When `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are not configured, online payment methods clearly report that live gateway credentials are required and never fabricate verified payments.

## Environment Variables

See `.env.example` for all supported variables:
- `PORT` (default `4000`)
- `JWT_SECRET`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (optional cloud persistence)
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (optional live gateway)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (optional email notifications)

## Running Locally

```bash
npm install
npm run dev
```

Demo accounts seeded on first launch (only for local evaluation):
- **Owner / Admin**: `owner@printora.in` / `PrintoraAdmin#2026`
- **Customer**: `aarav@example.com` / `Customer#2026`
