# Supabase Database Scripts

This document contains all the SQL scripts needed to set up the Techify Creatives e-commerce database.

## Table of Contents
1. [Enums](#enums)
2. [Tables](#tables)
3. [Functions](#functions)
4. [Triggers](#triggers)
5. [Row Level Security Policies](#row-level-security-policies)
6. [Storage Buckets](#storage-buckets)
7. [M-Pesa Integration](#mpesa-integration)
8. [Product Variants](#product-variants)
9. [Product Reviews](#product-reviews)
10. [Frequently Bought Together](#frequently-bought-together)

---

## Enums

### App Role Enum
```sql
-- Create enum for user roles
CREATE TYPE public.app_role AS ENUM ('admin', 'customer');
```

---

## Tables

### Profiles Table
```sql
-- Create profiles table for user information
CREATE TABLE public.profiles (
  id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  email TEXT,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (id)
);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
```

### User Roles Table
```sql
-- Create user_roles table for role management
CREATE TABLE public.user_roles (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'customer'::app_role,
  PRIMARY KEY (id),
  UNIQUE (user_id, role)
);

-- Enable Row Level Security
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
```

### Categories Table
```sql
-- Create categories table
CREATE TABLE public.categories (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (id)
);

-- Enable Row Level Security
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
```

### Products Table
```sql
-- Create products table
CREATE TABLE public.products (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC NOT NULL,
  discount_price NUMERIC,
  stock INTEGER DEFAULT 0,
  images TEXT[] DEFAULT '{}'::TEXT[],
  category_id UUID REFERENCES public.categories(id),
  brand TEXT,
  featured BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (id)
);

-- Enable Row Level Security
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
```

### Orders Table
```sql
-- Create orders table
CREATE TABLE public.orders (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  total NUMERIC NOT NULL,
  status TEXT DEFAULT 'pending',
  phone TEXT,
  mpesa_code TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (id)
);

-- Enable Row Level Security
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
```

### Order Items Table
```sql
-- Create order_items table
CREATE TABLE public.order_items (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id),
  product_id UUID REFERENCES public.products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  price NUMERIC NOT NULL,
  PRIMARY KEY (id)
);

-- Enable Row Level Security
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
```

---

## Functions

### Has Role Function
```sql
-- Security definer function to check user roles
-- This prevents recursive RLS policy issues
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;
```

### Handle New User Function
```sql
-- Function to automatically create profile when user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert profile data from user metadata
  INSERT INTO public.profiles (id, name, email, phone)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'name',
    NEW.email,
    NEW.raw_user_meta_data->>'phone'
  );
  
  -- Assign default customer role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer');
  
  RETURN NEW;
END;
$$;
```

### Update Updated At Function
```sql
-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;
```

---

## Triggers

### New User Trigger
```sql
-- Trigger to call handle_new_user() when a user signs up
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
```

### Update Products Timestamp Trigger
```sql
-- Trigger to update products.updated_at on update
CREATE TRIGGER update_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
```

---

## Row Level Security Policies

### Profiles Table Policies

```sql
-- Users can view their own profile
CREATE POLICY "Users can view their own profile"
ON public.profiles
FOR SELECT
USING (auth.uid() = id);

-- Users can insert their own profile
CREATE POLICY "Users can insert their own profile"
ON public.profiles
FOR INSERT
WITH CHECK (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update their own profile"
ON public.profiles
FOR UPDATE
USING (auth.uid() = id);
```

### User Roles Table Policies

```sql
-- Users can view their own roles
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
USING (auth.uid() = user_id);

-- Only admins can manage roles
CREATE POLICY "Only admins can manage roles"
ON public.user_roles
FOR ALL
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);
```

### Categories Table Policies

```sql
-- Categories are viewable by everyone
CREATE POLICY "Categories are viewable by everyone"
ON public.categories
FOR SELECT
USING (true);

-- Only admins can insert categories
CREATE POLICY "Only admins can insert categories"
ON public.categories
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);

-- Only admins can update categories
CREATE POLICY "Only admins can update categories"
ON public.categories
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);

-- Only admins can delete categories
CREATE POLICY "Only admins can delete categories"
ON public.categories
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);
```

### Products Table Policies

```sql
-- Products are viewable by everyone
CREATE POLICY "Products are viewable by everyone"
ON public.products
FOR SELECT
USING (true);

-- Only admins can insert products
CREATE POLICY "Only admins can insert products"
ON public.products
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);

-- Only admins can update products
CREATE POLICY "Only admins can update products"
ON public.products
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);

-- Only admins can delete products
CREATE POLICY "Only admins can delete products"
ON public.products
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);
```

### Orders Table Policies

```sql
-- Users can view their own orders
CREATE POLICY "Users can view their own orders"
ON public.orders
FOR SELECT
USING (auth.uid() = user_id);

-- Users can create their own orders
CREATE POLICY "Users can create their own orders"
ON public.orders
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Admins can view all orders
CREATE POLICY "Admins can view all orders"
ON public.orders
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);

-- Admins can update orders
CREATE POLICY "Admins can update orders"
ON public.orders
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);
```

### Order Items Table Policies

```sql
-- Users can view items of their orders
CREATE POLICY "Users can view items of their orders"
ON public.order_items
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.orders
    WHERE orders.id = order_items.order_id AND orders.user_id = auth.uid()
  )
);

-- Users can create order items for their orders
CREATE POLICY "Users can create order items for their orders"
ON public.order_items
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.orders
    WHERE orders.id = order_items.order_id AND orders.user_id = auth.uid()
  )
);

-- Admins can view all order items
CREATE POLICY "Admins can view all order items"
ON public.order_items
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);
```

---

## Storage Buckets

### Product Images Bucket

```sql
-- Create storage bucket for product images
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true);
```

### Storage Policies

```sql
-- Anyone can view product images (bucket is public)
CREATE POLICY "Public Access"
ON storage.objects FOR SELECT
USING (bucket_id = 'product-images');

-- Only admins can upload product images
CREATE POLICY "Admin Upload"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'product-images' AND
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);

-- Only admins can update product images
CREATE POLICY "Admin Update"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'product-images' AND
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);

-- Only admins can delete product images
CREATE POLICY "Admin Delete"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'product-images' AND
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'::app_role
  )
);
```

---

## M-Pesa Integration

### Orders Table M-Pesa Columns

```sql
-- Add M-Pesa payment tracking columns to orders table
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS mpesa_checkout_request_id TEXT,
ADD COLUMN IF NOT EXISTS mpesa_merchant_request_id TEXT,
ADD COLUMN IF NOT EXISTS mpesa_receipt_number TEXT,
ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'processing', 'completed', 'failed')),
ADD COLUMN IF NOT EXISTS payment_date TIMESTAMPTZ;

-- Create indexes for faster M-Pesa transaction lookups
CREATE INDEX IF NOT EXISTS idx_orders_mpesa_checkout ON public.orders(mpesa_checkout_request_id);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_payment_date ON public.orders(payment_date);
```

### M-Pesa Edge Functions

The platform uses two edge functions for M-Pesa integration:

1. **mpesa-stk-push**: Initiates STK Push payment requests
   - Validates input (orderId, phone, amount)
   - Generates OAuth token
   - Sends STK Push request to M-Pesa
   - Updates order with checkout request IDs

2. **mpesa-callback**: Handles M-Pesa payment callbacks
   - Receives payment confirmation from M-Pesa
   - Updates order status based on payment result
   - Records receipt number and payment date

Required environment variables:
- `MPESA_CONSUMER_KEY`
- `MPESA_CONSUMER_SECRET`
- `MPESA_SHORTCODE`
- `MPESA_PASSKEY`



---

## Complete Setup Script

Here's a complete script to set up the entire database from scratch:

```sql
-- ===========================================
-- TECHIFY CREATIVES E-COMMERCE DATABASE SETUP
-- ===========================================

-- 1. Create Enums
CREATE TYPE public.app_role AS ENUM ('admin', 'customer');

-- 2. Create Tables
CREATE TABLE public.profiles (
  id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  email TEXT,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (id)
);

CREATE TABLE public.user_roles (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'customer'::app_role,
  PRIMARY KEY (id),
  UNIQUE (user_id, role)
);

CREATE TABLE public.categories (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (id)
);

CREATE TABLE public.products (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC NOT NULL,
  discount_price NUMERIC,
  stock INTEGER DEFAULT 0,
  images TEXT[] DEFAULT '{}'::TEXT[],
  category_id UUID REFERENCES public.categories(id),
  brand TEXT,
  featured BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (id)
);

CREATE TABLE public.orders (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  total NUMERIC NOT NULL,
  status TEXT DEFAULT 'pending',
  phone TEXT,
  mpesa_code TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (id)
);

CREATE TABLE public.order_items (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id),
  product_id UUID REFERENCES public.products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  price NUMERIC NOT NULL,
  PRIMARY KEY (id)
);

-- 3. Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- 4. Create Functions
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, phone)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'name',
    NEW.email,
    NEW.raw_user_meta_data->>'phone'
  );
  
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer');
  
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 5. Create Triggers
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER update_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 6. Create RLS Policies (see sections above for complete policies)
-- ... (All policies from above sections)

-- 7. Create Storage Bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true);

-- 8. Create Storage Policies
-- ... (Storage policies from above section)
```

---

## Useful Queries

### Create First Admin User
```sql
-- After user signs up, run this to make them admin
INSERT INTO public.user_roles (user_id, role)
VALUES ('<user-uuid-here>', 'admin'::app_role);
```

### Check User Roles
```sql
SELECT 
  p.email,
  p.name,
  ur.role
FROM public.profiles p
LEFT JOIN public.user_roles ur ON p.id = ur.user_id;
```

### View All Products with Categories
```sql
SELECT 
  p.name AS product_name,
  p.price,
  p.stock,
  c.name AS category_name
FROM public.products p
LEFT JOIN public.categories c ON p.category_id = c.id
ORDER BY p.created_at DESC;
```

### View Orders with User Info
```sql
SELECT 
  o.id,
  o.total,
  o.status,
  o.created_at,
  p.name AS customer_name,
  p.email AS customer_email
FROM public.orders o
LEFT JOIN public.profiles p ON o.user_id = p.id
ORDER BY o.created_at DESC;
```

### View Order Details with Items
```sql
SELECT 
  o.id AS order_id,
  o.total,
  o.status,
  oi.product_name,
  oi.quantity,
  oi.price
FROM public.orders o
LEFT JOIN public.order_items oi ON o.id = oi.order_id
WHERE o.id = '<order-uuid-here>';
```

---

## Newsletter Feature

### Newsletter Subscribers Table

Add newsletter subscription functionality by creating this table:

```sql
-- Create newsletter subscribers table
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  subscribed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  active BOOLEAN NOT NULL DEFAULT true
);

-- Enable Row Level Security
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- Create policy for inserting (anyone can subscribe)
CREATE POLICY "Anyone can subscribe to newsletter"
ON public.newsletter_subscribers
FOR INSERT
WITH CHECK (true);

-- Create policy for admins to view subscribers
CREATE POLICY "Admins can view all subscribers"
ON public.newsletter_subscribers
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.users
    WHERE users.id = auth.uid()
    AND users.role = 'admin'
  )
);

-- Create index on email for faster lookups
CREATE INDEX idx_newsletter_email ON public.newsletter_subscribers(email);
```

**Note:** The newsletter feature code is ready in the components but requires this table to be created in your Supabase database first.

---

## Product Variants

### Product Variants Table
```sql
-- Create product_variants table for size, color, storage options
CREATE TABLE public.product_variants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_type TEXT NOT NULL, -- 'color', 'storage', 'size', 'ram'
  variant_value TEXT NOT NULL,
  price_adjustment NUMERIC DEFAULT 0,
  stock INTEGER DEFAULT 0,
  sku TEXT,
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(product_id, variant_type, variant_value)
);

-- Enable RLS
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

-- Create index for performance
CREATE INDEX idx_product_variants_product_id ON public.product_variants(product_id);
```

### Product Variants Policies
```sql
-- Variants are viewable by everyone
CREATE POLICY "Variants are viewable by everyone" ON public.product_variants
  FOR SELECT USING (true);

-- Only admins can insert variants
CREATE POLICY "Only admins can insert variants" ON public.product_variants
  FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Only admins can update variants
CREATE POLICY "Only admins can update variants" ON public.product_variants
  FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));

-- Only admins can delete variants
CREATE POLICY "Only admins can delete variants" ON public.product_variants
  FOR DELETE USING (public.has_role(auth.uid(), 'admin'));
```

---

## Product Reviews

### Product Reviews Table
```sql
-- Create product_reviews table
CREATE TABLE public.product_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT,
  comment TEXT,
  verified_purchase BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX idx_product_reviews_product_id ON public.product_reviews(product_id);
CREATE INDEX idx_product_reviews_user_id ON public.product_reviews(user_id);

-- Update trigger
CREATE TRIGGER update_product_reviews_updated_at
  BEFORE UPDATE ON public.product_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
```

### Review Votes Table
```sql
-- Create review_votes table for helpful votes
CREATE TABLE public.review_votes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  review_id UUID NOT NULL REFERENCES public.product_reviews(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  vote_type TEXT NOT NULL CHECK (vote_type IN ('helpful', 'not_helpful')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(review_id, user_id)
);

-- Enable RLS
ALTER TABLE public.review_votes ENABLE ROW LEVEL SECURITY;

-- Create index
CREATE INDEX idx_review_votes_review_id ON public.review_votes(review_id);
```

### Product Reviews Policies
```sql
-- Reviews are viewable by everyone
CREATE POLICY "Reviews are viewable by everyone" ON public.product_reviews
  FOR SELECT USING (true);

-- Authenticated users can create reviews
CREATE POLICY "Authenticated users can create reviews" ON public.product_reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can update their own reviews
CREATE POLICY "Users can update their own reviews" ON public.product_reviews
  FOR UPDATE USING (auth.uid() = user_id);

-- Users can delete their own reviews
CREATE POLICY "Users can delete their own reviews" ON public.product_reviews
  FOR DELETE USING (auth.uid() = user_id);
```

### Review Votes Policies
```sql
-- Votes are viewable by everyone
CREATE POLICY "Votes are viewable by everyone" ON public.review_votes
  FOR SELECT USING (true);

-- Authenticated users can vote
CREATE POLICY "Authenticated users can vote" ON public.review_votes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can update their own votes
CREATE POLICY "Users can update their own votes" ON public.review_votes
  FOR UPDATE USING (auth.uid() = user_id);

-- Users can delete their own votes
CREATE POLICY "Users can delete their own votes" ON public.review_votes
  FOR DELETE USING (auth.uid() = user_id);
```

---

## Frequently Bought Together

### Frequently Bought Together Table
```sql
-- Create frequently_bought_together table
CREATE TABLE public.frequently_bought_together (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  related_product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  purchase_count INTEGER DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(product_id, related_product_id)
);

-- Enable RLS
ALTER TABLE public.frequently_bought_together ENABLE ROW LEVEL SECURITY;

-- Create index
CREATE INDEX idx_frequently_bought_product_id ON public.frequently_bought_together(product_id);
```

### Frequently Bought Together Policies
```sql
-- Recommendations are viewable by everyone
CREATE POLICY "Recommendations are viewable by everyone" ON public.frequently_bought_together
  FOR SELECT USING (true);

-- Only admins can manage recommendations
CREATE POLICY "Only admins can manage recommendations" ON public.frequently_bought_together
  FOR ALL USING (public.has_role(auth.uid(), 'admin'));
```

---

## Migration Notes

- All migrations are automatically applied via Lovable Cloud
- Scripts are located in `supabase/migrations/` directory
- Always test migrations in a development environment first
- Backup database before running destructive operations

---

## Analyze Purchase Patterns Edge Function

This edge function analyzes completed orders to automatically populate the `frequently_bought_together` table.

### Endpoint
```
POST /functions/v1/analyze-purchase-patterns
```

### Description
- Fetches all completed/delivered/paid orders
- Analyzes which products are frequently purchased together
- Updates the `frequently_bought_together` table with purchase counts
- Can be called manually or scheduled via cron job

### Setting up Cron Job (Optional)
```sql
-- Enable pg_cron and pg_net extensions first
-- Run this SQL to schedule weekly analysis
SELECT cron.schedule(
  'analyze-purchase-patterns-weekly',
  '0 2 * * 0', -- Every Sunday at 2 AM
  $$
  SELECT net.http_post(
    url:='https://qegbbzaeowzkvihpfvem.supabase.co/functions/v1/analyze-purchase-patterns',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer YOUR_ANON_KEY"}'::jsonb,
    body:='{}'::jsonb
  ) as request_id;
  $$
);
```

---

**Last Updated:** January 2026  
**Database Version:** PostgreSQL 15  
**E-commerce Platform:** Techify Creatives v2.2.0
**Supabase Version:** Latest
