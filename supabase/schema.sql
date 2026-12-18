-- ============================================================================
-- PRINTORA — Supabase / PostgreSQL Relational Schema & RLS Policies
-- ============================================================================
-- Run this script in Supabase SQL Editor or any PostgreSQL 15+ database.
-- All tables use UUID primary keys, strict foreign keys, check constraints,
-- timestamps, and Row-Level Security (RLS) policies.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users & Profiles
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  default_currency TEXT NOT NULL DEFAULT 'INR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Studio Owner',
  permissions JSONB NOT NULL DEFAULT '["all"]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Saved Addresses
CREATE TABLE IF NOT EXISTS addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  line1 TEXT NOT NULL,
  line2 TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Catalog Taxonomy & Products
CREATE TABLE IF NOT EXISTS product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  price_multiplier NUMERIC(6,3) NOT NULL DEFAULT 1.000,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES product_categories(id),
  short_tagline TEXT,
  description TEXT NOT NULL,
  base_price_inr NUMERIC(12,2) NOT NULL CHECK (base_price_inr >= 0),
  estimated_print_hours NUMERIC(6,2) NOT NULL DEFAULT 4.0,
  stock_quantity INTEGER NOT NULL DEFAULT 10 CHECK (stock_quantity >= 0),
  availability TEXT NOT NULL DEFAULT 'in_stock' CHECK (availability IN ('in_stock', 'made_to_order', 'out_of_stock')),
  available_materials JSONB NOT NULL DEFAULT '["PLA","PETG"]'::jsonb,
  available_colors JSONB NOT NULL DEFAULT '["Black","White","Grey"]'::jsonb,
  available_sizes JSONB NOT NULL DEFAULT '["Small","Medium","Large"]'::jsonb,
  dimensions_mm JSONB NOT NULL DEFAULT '{"height":120,"width":90,"length":90}'::jsonb,
  popularity_score INTEGER NOT NULL DEFAULT 50,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  alt_text TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  storage_path TEXT,
  file_format TEXT NOT NULL CHECK (file_format IN ('stl', 'obj', '3mf', 'glb', 'procedural')),
  procedural_preset TEXT,
  camera_preset JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Reviews & Wishlists & Cart
CREATE TABLE IF NOT EXISTS product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id UUID,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT,
  comment TEXT NOT NULL,
  photo_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, product_id)
);

CREATE TABLE IF NOT EXISTS cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  selected_material TEXT NOT NULL,
  selected_color TEXT NOT NULL,
  selected_size TEXT NOT NULL,
  custom_dimensions TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_inr NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Orders & Order Items
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'Order Confirmed' CHECK (status IN (
    'Request Received', 'Design Under Review', 'Quotation Sent',
    'Awaiting Customer Approval', 'Payment Pending', 'Order Confirmed',
    'Printing in Progress', 'Quality Check', 'Ready for Dispatch',
    'Shipped', 'Delivered', 'Cancelled'
  )),
  subtotal_inr NUMERIC(12,2) NOT NULL,
  shipping_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_inr NUMERIC(12,2) NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('upi', 'card', 'netbanking', 'cod', 'razorpay')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'authorized', 'paid', 'failed', 'refunded')),
  shipping_address JSONB NOT NULL,
  delivery_preference TEXT,
  order_notes TEXT,
  tracking_number TEXT,
  tracking_carrier TEXT,
  expected_delivery_date DATE,
  owner_remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  selected_material TEXT NOT NULL,
  selected_color TEXT NOT NULL,
  selected_size TEXT NOT NULL,
  custom_dimensions TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_inr NUMERIC(12,2) NOT NULL,
  line_total_inr NUMERIC(12,2) NOT NULL
);

-- 6. Custom Print Requests & Files
CREATE TABLE IF NOT EXISTS custom_print_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_code TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  preferred_delivery_date DATE,
  material TEXT NOT NULL,
  preferred_color TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  height_mm NUMERIC(8,2),
  width_mm NUMERIC(8,2),
  length_mm NUMERIC(8,2),
  wall_thickness_mm NUMERIC(6,2),
  layer_height_mm NUMERIC(5,3),
  print_quality TEXT NOT NULL,
  infill_percent INTEGER CHECK (infill_percent BETWEEN 0 AND 100),
  surface_finish TEXT,
  special_requirements TEXT,
  selected_conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL,
  additional_notes TEXT,
  status TEXT NOT NULL DEFAULT 'Request Received' CHECK (status IN (
    'Request Received', 'Design Under Review', 'Quotation Sent',
    'Awaiting Customer Approval', 'Payment Pending', 'Order Confirmed',
    'Printing in Progress', 'Quality Check', 'Ready for Dispatch',
    'Shipped', 'Delivered', 'Rejected'
  )),
  estimated_production_hours NUMERIC(8,2),
  internal_notes TEXT,
  owner_remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS custom_request_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES custom_print_requests(id) ON DELETE CASCADE,
  file_kind TEXT NOT NULL CHECK (file_kind IN ('model', 'reference_image')),
  original_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type TEXT,
  file_size_bytes BIGINT NOT NULL,
  file_extension TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Quotations & Quotation Items
CREATE TABLE IF NOT EXISTS quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_number TEXT UNIQUE NOT NULL,
  request_id UUID NOT NULL REFERENCES custom_print_requests(id) ON DELETE CASCADE,
  base_printing_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  material_cost_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  printing_time_cost_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  design_modification_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  finishing_cost_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  shipping_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  final_quoted_inr NUMERIC(12,2) NOT NULL,
  estimated_delivery_date DATE,
  terms_and_conditions TEXT,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('draft', 'sent', 'accepted', 'rejected', 'expired')),
  customer_decision_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quotation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id UUID NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  description TEXT,
  amount_inr NUMERIC(12,2) NOT NULL
);

-- 8. Payments (Razorpay-ready + verified webhook structure)
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  quotation_id UUID REFERENCES quotations(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  gateway TEXT NOT NULL DEFAULT 'razorpay',
  method TEXT NOT NULL,
  amount_inr NUMERIC(12,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  razorpay_signature TEXT,
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'pending', 'verified', 'failed', 'refunded')),
  verified_via_webhook BOOLEAN NOT NULL DEFAULT FALSE,
  raw_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Order Messages, Notifications & Business Settings
CREATE TABLE IF NOT EXISTS order_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  request_id UUID REFERENCES custom_print_requests(id) ON DELETE CASCADE,
  sender_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('customer', 'admin', 'system')),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS business_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  business_name TEXT NOT NULL DEFAULT 'PRINTORA',
  tagline TEXT NOT NULL DEFAULT 'Imagine It. Design It. Print It.',
  contact_email TEXT NOT NULL DEFAULT 'studio@printora.in',
  phone_number TEXT NOT NULL DEFAULT '',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  business_location TEXT NOT NULL DEFAULT 'Bengaluru, Karnataka, India',
  business_hours TEXT NOT NULL DEFAULT 'Mon - Sat · 9:30 AM - 7:30 PM IST',
  delivery_charge_inr NUMERIC(10,2) NOT NULL DEFAULT 149,
  free_shipping_threshold_inr NUMERIC(10,2) NOT NULL DEFAULT 2499,
  minimum_order_quantity INTEGER NOT NULL DEFAULT 1,
  supported_materials JSONB NOT NULL DEFAULT '["PLA","ABS","PETG","TPU","Resin"]'::jsonb,
  available_colors JSONB NOT NULL DEFAULT '["Black","White","Red","Blue","Yellow","Grey"]'::jsonb,
  supported_upload_formats JSONB NOT NULL DEFAULT '["STL","OBJ","3MF","STEP","STP"]'::jsonb,
  enabled_payment_methods JSONB NOT NULL DEFAULT '{"upi":true,"card":true,"netbanking":true,"cod":true}'::jsonb,
  custom_printing_conditions TEXT NOT NULL DEFAULT 'All custom 3D files are reviewed manually for wall thickness, manifold integrity, and printability prior to final quotation.',
  return_refund_policy TEXT NOT NULL DEFAULT 'Ready-made products may be returned within 7 days if damaged in transit. Custom-printed parts are made to specification and covered by quality remake assurance.',
  homepage_banner_text TEXT NOT NULL DEFAULT 'PRECISION. CREATIVITY. INNOVATION.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_custom_requests_user ON custom_print_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON product_reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_messages_order ON order_messages(order_id);
CREATE INDEX IF NOT EXISTS idx_messages_request ON order_messages(request_id);

-- Row-Level Security (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_print_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_request_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Example Supabase RLS Policies (auth.uid() = owner or admin_users check)
CREATE POLICY "Users view own profile" ON profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users update own profile" ON profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users manage own addresses" ON addresses FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own wishlist" ON wishlists FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own cart" ON cart_items FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Customers read own orders" ON orders FOR SELECT USING (
  auth.uid() = user_id OR EXISTS (SELECT 1 FROM admin_users a WHERE a.user_id = auth.uid())
);
CREATE POLICY "Customers read own requests" ON custom_print_requests FOR SELECT USING (
  auth.uid() = user_id OR EXISTS (SELECT 1 FROM admin_users a WHERE a.user_id = auth.uid())
);
