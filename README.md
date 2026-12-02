# Techify Kenya — E-Commerce Platform

> Premium electronics & gadgets store for the Kenyan market. Built with React + Vite + Supabase + M-Pesa.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOUR_USERNAME/techify-clone-kenya)

---

## Table of Contents

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Folder Structure](#folder-structure)
4. [Local Development Setup](#local-development-setup)
5. [Environment Variables](#environment-variables)
6. [Database Setup](#database-setup)
7. [Admin Dashboard](#admin-dashboard)
8. [Content Management](#content-management)
9. [Checkout & M-Pesa Flow](#checkout--m-pesa-flow)
10. [SEO](#seo)
11. [Security](#security)
12. [Deployment (Vercel)](#deployment-vercel)
13. [Roadmap](#roadmap)

---

## Overview

Techify Kenya is a full-featured, production-ready e-commerce platform with:

- Product catalogue with categories, brands, variants, and filtering
- M-Pesa STK Push payment integration (Safaricom Daraja API)
- Dynamic content management (announcements, hero banners, promotional banners)
- Admin dashboard with full CRUD for all content
- Progressive Web App (PWA) support
- Real-time updates via Supabase Realtime
- SEO optimised with JSON-LD structured data

---

## Tech Stack

| Layer         | Technology                          |
|---------------|-------------------------------------|
| Frontend      | React 18, Vite, TypeScript          |
| Styling       | Tailwind CSS + shadcn/ui            |
| Backend       | Supabase (PostgreSQL + Auth + RLS)  |
| Serverless    | Vercel Functions (TypeScript)       |
| Payments      | M-Pesa Daraja API (STK Push)        |
| Analytics     | Vercel Analytics + Speed Insights   |
| Deployment    | Vercel                              |

---

## Folder Structure

```
techify-clone-kenya/
├── api/                    # Vercel serverless functions
│   ├── mpesa/
│   │   ├── callback.ts     # M-Pesa payment callback webhook
│   │   ├── reconcile.ts    # Admin: reconcile stuck payments
│   │   └── stkpush.ts      # Initiate STK Push (authenticated users)
│   └── orders/
│       ├── checkout.ts     # Create order + trigger STK Push
│       ├── create-items.ts # Add items to an existing order
│       └── quote.ts        # Get a checkout price quote
├── public/                 # Static assets
│   ├── sitemap.xml         # SEO sitemap
│   ├── robots.txt          # Crawler directives
│   └── site.webmanifest    # PWA manifest
├── server/                 # Shared server utilities
│   └── utils/
│       ├── auth.ts         # requireUser / requireAdmin helpers
│       ├── checkout.ts     # Cart validation, price calculation
│       ├── mpesa.ts        # STK push, callback, payment state logic
│       ├── orders.ts       # Order status normalisation
│       ├── orders-schema.ts # DB schema validation guard
│       └── supabase.ts     # Supabase Admin client
├── src/
│   ├── components/         # Shared UI components
│   │   ├── admin/          # Admin-specific components
│   │   └── product/        # Product-specific components
│   ├── hooks/              # Custom React hooks
│   │   ├── useAnnouncement.ts  # Dynamic announcement bar
│   │   ├── useCart.ts
│   │   └── useWishlist.ts
│   ├── lib/
│   │   ├── seo.ts          # JSON-LD structured data builders
│   │   └── checkoutPricing.ts  # Shared pricing logic (client + server)
│   ├── pages/
│   │   ├── admin/          # Admin dashboard pages
│   │   └── ...             # Public pages
│   └── App.tsx             # Router + QueryClient configuration
├── index.html              # Entry HTML with meta tags + base JSON-LD
├── vercel.json             # Rewrites + security headers (HSTS, CSP, etc.)
├── DATABASE_SETUP.sql              # Initial DB schema
├── DATABASE_SETUP_REPAIRS_AND_BANNERS.sql  # Phase 2 schema
└── SUPABASE_MIGRATIONS.sql         # Production readiness migrations
```

---

## Local Development Setup

### Prerequisites

- Node.js 18+
- npm 9+
- A Supabase project
- (Optional) Safaricom Daraja API credentials for M-Pesa testing

### Steps

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/techify-clone-kenya.git
cd techify-clone-kenya

# 2. Install dependencies
npm install

# 3. Copy the environment template
cp .env.example .env.local

# 4. Fill in your environment variables (see section below)
nano .env.local

# 5. Set up the database (see section below)

# 6. Start the development server
npm run dev
```

The app will be available at `http://localhost:8080`.

---

## Environment Variables

Create a `.env.local` file (never commit this):

```env
# ── Supabase ─────────────────────────────────────────────────────────────────
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here   # Server-side only

# ── M-Pesa (Safaricom Daraja) ─────────────────────────────────────────────────
MPESA_ENV=sandbox                        # or: production
MPESA_CONSUMER_KEY=your_consumer_key
MPESA_CONSUMER_SECRET=your_consumer_secret
MPESA_SHORTCODE=174379                   # Your Till or Paybill number
MPESA_PASSKEY=your_passkey
MPESA_CALLBACK_URL=https://your-domain.vercel.app/api/mpesa/callback

# Optional: For Till (Buy Goods) model
MPESA_TILL_NUMBER=your_till_number
MPESA_HEAD_OFFICE_SHORTCODE=your_head_office_shortcode

# Security: comma-separated list of Safaricom callback IP addresses
# Production: 196.201.214.200,196.201.214.206,196.201.213.114,196.201.214.207,
#             196.201.214.208,196.201.213.44,196.201.214.171,196.201.213.130,
#             196.201.212.127,196.201.212.128,196.201.212.129,196.201.212.136
MPESA_IP_WHITELIST=196.201.214.200,196.201.214.206
```

---

## Database Setup

Run these SQL scripts **in order** in your Supabase SQL Editor:

1. **`DATABASE_SETUP.sql`** — Core tables (products, categories, orders, users, etc.)
2. **`DATABASE_SETUP_REPAIRS_AND_BANNERS.sql`** — Repair requests, hero_banners, homepage_banners
3. **`SUPABASE_MIGRATIONS.sql`** — Production migrations (announcements, audit log, scheduling columns)

### Key Tables

| Table                | Purpose                                      |
|----------------------|----------------------------------------------|
| `products`           | Product catalogue                            |
| `categories`         | Product categories (hierarchical)            | 
| `brands`             | Product brands                               |
| `orders`             | Customer orders with payment state           |
| `order_items`        | Line items per order                         |
| `hero_banners`       | Homepage hero carousel slides                |
| `homepage_banners`   | Promotional banners between category sections|
| `announcements`      | Top-of-page announcement bar content         |
| `admin_audit_log`    | Audit trail of admin actions                 |
| `coupons`            | Discount coupon codes                        |
| `repair_requests`    | Device repair service requests               |
| `user_roles`         | Admin role assignments                       |

---

## Admin Dashboard

Access the admin dashboard at `/admin` (requires admin role).

### Creating an Admin User

1. Register normally via `/auth`
2. In Supabase SQL Editor, run:
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   VALUES ('YOUR_USER_UUID', 'admin');
   ```
3. Or use the in-app **Create Admin** page (requires existing admin).

### Admin Pages

| URL                        | Purpose                              |
|----------------------------|--------------------------------------|
| `/admin`                   | Dashboard overview                   |
| `/admin/products`          | Product management                   |
| `/admin/categories`        | Category management                  |
| `/admin/brands`            | Brand management                     |
| `/admin/orders`            | Order management & status updates    |
| `/admin/repair-requests`   | Repair service requests              |
| `/admin/hero-slides`       | Homepage hero carousel               |
| `/admin/banners`           | Promotional section banners          |
| `/admin/announcements`     | Top-bar announcement management      |
| `/admin/users`             | User management                      |
| `/admin/create-admin`      | Grant admin role to a user           |
| `/admin/mpesa-test`        | Test M-Pesa STK Push                 |

---

## Content Management

### Announcement Bar

The red top bar on every page is fully database-driven.

- Go to **Admin → Announcements**
- Create an announcement with text, optional link URL, priority, and optional start/end dates
- The highest-priority active announcement is shown; bar disappears if none are active
- Changes are reflected in real-time via Supabase Realtime

### Hero Carousel

- Go to **Admin → Hero Slides**
- Upload an image, set title/subtitle/description/CTA
- Supports mobile images and scheduling (start/end dates)
- Text overlays render on top of the image automatically

### Promotional Banners

- Go to **Admin → Banners**
- Banners appear between product category sections on the homepage
- Supports left/right alignment, light/dark text themes, and CTA buttons

---

## Checkout & M-Pesa Flow

```
Customer → Cart → Checkout page
  → POST /api/orders/checkout
      ✓ Validate cart items (server-side stock + price check)
      ✓ Apply coupon discount
      ✓ Calculate delivery fee
      ✓ Create order (idempotent via checkout_session_id)
      ✓ Trigger STK Push via Daraja API
  → Customer sees payment prompt on phone
  → Customer enters M-Pesa PIN
  → Safaricom sends callback to POST /api/mpesa/callback
      ✓ Validate IP whitelist
      ✓ Verify payment amount + order
      ✓ Update order status to 'completed' or 'failed'
  → UI polls order status and shows success/failure
```

### Stuck Payment Recovery

Run `POST /api/mpesa/reconcile` (admin only) to query Safaricom's STK status API for orders stuck in `initiated` or `processing` state for > 90 seconds.

---

## SEO

- **Per-page meta tags** — title, description, keywords, OG, Twitter updated by `<SEO>` component
- **JSON-LD structured data** — Product, BreadcrumbList, CollectionPage on listing/detail pages
- **Homepage schema** — Store + WebSite (with SearchAction for Sitelinks Searchbox) in `index.html`
- **`/sitemap.xml`** — Static XML sitemap; update `public/sitemap.xml` when adding categories
- **`/robots.txt`** — Disallows admin, API, and user account pages

---

## Security

| Control                    | Implementation                                      |
|----------------------------|-----------------------------------------------------|
| Authentication             | Supabase Auth (JWT Bearer tokens)                   |
| Row Level Security         | All tables protected by Supabase RLS policies       |
| Admin access               | `has_role(uid, 'admin')` RLS function               |
| HTTPS enforcement          | HSTS header (`max-age=31536000; includeSubDomains; preload`) |
| Content Security Policy    | Server-side header in `vercel.json` (no `unsafe-eval`) |
| Clickjacking protection    | `X-Frame-Options: DENY` + `frame-ancestors 'none'` |
| M-Pesa callback security   | IP allowlist (`MPESA_IP_WHITELIST` env var)         |
| Order ownership            | STK push verifies `order.user_id === auth.user.id`  |
| Input validation           | Server-side cart + phone + amount validation        |
| Coupon security            | Server-side only; not client-trusted                |
| Idempotency                | `checkout_session_id` prevents duplicate orders     |

---

## Deployment (Vercel)

1. Push to GitHub
2. Import project in Vercel dashboard
3. Set all environment variables in Vercel → Settings → Environment Variables
4. Deploy

The `vercel.json` handles:
- SPA rewrite (`/*` → `index.html`)
- API routes (`/api/*` → serverless functions)
- Security headers (HSTS, CSP, X-Frame-Options, etc.)
- Asset caching (1 year for `/assets/*`)

---

## Roadmap

- [ ] Dynamic sitemap generation via Vercel function (auto-includes product URLs)
- [ ] Email notifications (order confirmation, shipping updates)
- [ ] SMS notifications via Twilio/Africa's Talking
- [ ] Product reviews with photo uploads
- [ ] Wishlist sharing
- [ ] Loyalty points system
- [ ] Multi-currency support (USD + KES)
- [ ] Supplier/vendor portal
- [ ] Automated M-Pesa reconciliation via cron (Vercel Cron)
