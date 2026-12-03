# DineFlow — Restaurant Digital Ordering & Management Platform

A full-stack, multi-restaurant digital ordering, QR dine-in, kitchen display, billing, and analytics platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL, Auth, Storage, Realtime)**, and **Cloudflare Workers** via **OpenNext**.

---

## 1. Architecture Overview

### Customer Storefront (`/[restaurantSlug]/*`)
- `/[restaurantSlug]` — Restaurant landing page (banner, logo, hours, open/closed status, categories, featured dishes, search)
- `/[restaurantSlug]/menu` — Live menu with horizontal category filter, dietary filters (`veg`, `non_veg`, `egg`, `vegan`), search, and dish customizer modal
- `/[restaurantSlug]/product/[productId]` — Dedicated product detail & customization page (image gallery, variants, required/optional single/multi-select modifier groups, special instructions)
- `/[restaurantSlug]/cart` — Persistent shopping cart (`localStorage` per restaurant), edit customizations, quantity controls, bill breakdown
- `/[restaurantSlug]/checkout` — Dine-in (QR table sync), Takeaway, and Delivery checkout with idempotency protection and non-gateway payment selection (`pay_at_counter`, `cash_on_delivery`)
- `/[restaurantSlug]/orders/[orderId]` — Order confirmation & live status tracking timeline

### Admin Dashboard & Kitchen Display (`/admin/*`)
- `/admin/login`, `/admin/register`, `/admin/onboarding` — Supabase Auth & atomic restaurant creation
- `/admin/dashboard` — Real-time KPIs, date range filters (Today, Yesterday, 7d, 30d, Custom), sales trend chart, best-selling products, recent orders
- `/admin/orders` — Live order management with Supabase Realtime & server-validated state transitions
- `/admin/kitchen` — Tablet/desktop Kitchen Order Display (KOT) with large action buttons and print view
- `/admin/categories` — Category CRUD, image uploads, display order, safe deletion checks
- `/admin/products` — Product CRUD, multi-image uploads, variants, and modifier group assignments
- `/admin/customizations` — Reusable modifier groups & options (min/max limits, required/optional, pricing)
- `/admin/tables` — Table CRUD, unique QR code generation, PNG download, and printable QR cards
- `/admin/payments` — Manual payment & refund recording (`cash`, `card_counter`, `upi_counter`, `pay_at_counter`, `cash_on_delivery`)
- `/admin/invoices` — GST-ready invoice generation & downloadable PDF invoices
- `/admin/reports` — Product, category, payment, and status analytics with CSV export
- `/admin/settings` — Branding, contact info, opening hours, GSTIN, tax/service/delivery charges, order mode toggles

---

## 2. Database Setup (Supabase)

1. Create a new project in [Supabase](https://supabase.com).
2. Apply the SQL migrations in `supabase/migrations/` in order via the Supabase SQL Editor or Supabase CLI (`supabase db push`):
   - `supabase/migrations/20261203000001_initial_schema.sql` (19 normalized tables, constraints, indexes, triggers)
   - `supabase/migrations/20261203000002_rls_and_storage.sql` (Row Level Security policies, `restaurant-media` Storage bucket, Realtime publication)
   - `supabase/migrations/20261203000003_rpc_functions.sql` (`bootstrap_restaurant` and transactional `create_restaurant_order` RPC with server-side price & modifier validation)
3. In **Supabase Dashboard → Authentication → Providers**, ensure Email/Password sign-in is enabled.

---

## 3. Environment Variables

Copy `.env.example` to `.env.local` for local development:

```bash
cp .env.example .env.local
```

| Variable | Visibility | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Your Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Your Supabase Project `anon` public key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server Secret** | Supabase `service_role` key (used strictly on server for `create_restaurant_order` RPC & scoped order tracking; never expose to browser) |
| `NEXT_PUBLIC_APP_URL` | Public | Deployed base URL (used for generating table QR codes) |

---

## 4. Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`, register an admin account at `/admin/register`, complete `/admin/onboarding`, and start adding categories, products, and tables.

---

## 5. Cloudflare Workers Deployment (OpenNext)

This project is configured for **Cloudflare Workers** using `@opennextjs/cloudflare` (`open-next.config.ts` and `wrangler.jsonc`). **Do not use Vercel.**

### Step 1: Authenticate Wrangler
```bash
npx wrangler login
```

### Step 2: Configure Production Environment Variables & Secrets
Set public variables in `wrangler.jsonc` or via Cloudflare Dashboard, and set secrets securely via Wrangler:

```bash
npx wrangler secret put NEXT_PUBLIC_SUPABASE_URL
npx wrangler secret put NEXT_PUBLIC_SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put NEXT_PUBLIC_APP_URL
```

*(Note: Because `NEXT_PUBLIC_*` variables are inlined at build time for client bundles, ensure they are also present in `.env.production` or your CI/CD build environment before running the build command.)*

### Step 3: Build & Preview Locally in Workers Runtime
```bash
npm run preview
```

### Step 4: Deploy to Cloudflare Workers
```bash
npm run deploy
```

### Troubleshooting Cloudflare Deployment
- **Compatibility flags**: Ensure `nodejs_compat` and `global_fetch_strictly_public` remain in `wrangler.jsonc`.
- **Image optimization**: `images: { unoptimized: true }` is set in `next.config.ts` so Supabase Storage URLs work without requiring a paid Cloudflare Images binding.
- **`NEXT_PUBLIC_*` missing in client bundle**: Verify `.env.production` or shell env vars are exported *before* running `opennextjs-cloudflare build`.

---

## 6. Future Online Payment Integration

Online payment gateways (Razorpay, Stripe, UPI) are intentionally excluded from this release. The `payments` table includes `provider`, `transaction_reference`, and `payment_status` columns, and `orders` tracks `payment_method` and `payment_status` independently so a future `/api/payments/webhook` and gateway checkout intent endpoint can be added without modifying the core order schema.

---

## 7. Features Requiring External Credentials or Hardware

- **Supabase Database, Auth, Storage & Realtime**: Requires `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
- **Cloudflare Workers Deployment**: Requires a Cloudflare account authenticated via `wrangler login` or `CLOUDFLARE_API_TOKEN`.
- **Kitchen Order Ticket (KOT) Hardware Printing**: The `/admin/kitchen` board provides browser-based printing (`window.print()`). Direct silent thermal receipt printing requires connecting a local ESC/POS thermal printer or print bridge agent.
