import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
const uuidv4 = () => crypto.randomUUID();
import { hashPassword } from './auth.js';
import { ensureSeedModels } from './seed-models.js';

export const IS_SERVERLESS = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT
);
export const UPLOAD_ROOT = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'printora-uploads')
  : path.resolve(process.cwd(), 'server', 'uploads');
export const PUBLIC_UPLOAD_ROOT = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'printora-public-uploads')
  : path.resolve(process.cwd(), 'public', 'uploads', 'products');

const DATA_DIR = IS_SERVERLESS ? os.tmpdir() : path.resolve(process.cwd(), 'server', 'data');
const DB_PATH = process.env.LOCAL_DB_PATH
  ? path.resolve(process.cwd(), process.env.LOCAL_DB_PATH)
  : path.join(DATA_DIR, 'printora.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(path.join(UPLOAD_ROOT, 'private-models'), { recursive: true });
fs.mkdirSync(path.join(UPLOAD_ROOT, 'reference-images'), { recursive: true });
fs.mkdirSync(PUBLIC_UPLOAD_ROOT, { recursive: true });
if (!IS_SERVERLESS) {
  ensureSeedModels(path.resolve(process.cwd(), 'public', 'models'));
}

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      default_currency TEXT NOT NULL DEFAULT 'INR',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS addresses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL DEFAULT 'Home',
      recipient_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      line1 TEXT NOT NULL,
      line2 TEXT DEFAULT '',
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'India',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_categories (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      display_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS product_materials (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      price_multiplier REAL NOT NULL DEFAULT 1.0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      category_name TEXT NOT NULL,
      short_tagline TEXT,
      description TEXT NOT NULL,
      base_price_inr REAL NOT NULL,
      estimated_print_hours REAL NOT NULL DEFAULT 4.0,
      stock_quantity INTEGER NOT NULL DEFAULT 10,
      availability TEXT NOT NULL DEFAULT 'in_stock' CHECK (availability IN ('in_stock', 'made_to_order', 'out_of_stock')),
      available_materials TEXT NOT NULL DEFAULT '["PLA","PETG"]',
      available_colors TEXT NOT NULL DEFAULT '["Black","White","Grey"]',
      available_sizes TEXT NOT NULL DEFAULT '["Small","Medium","Large"]',
      dimensions_mm TEXT NOT NULL DEFAULT '{"height":120,"width":90,"length":90}',
      popularity_score INTEGER NOT NULL DEFAULT 50,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      images TEXT NOT NULL DEFAULT '[]',
      model_format TEXT NOT NULL DEFAULT 'procedural',
      model_url TEXT DEFAULT '',
      procedural_preset TEXT DEFAULT 'torus',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_reviews (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      order_id TEXT,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      title TEXT,
      comment TEXT NOT NULL,
      photo_urls TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'hidden')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wishlists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id),
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Order Confirmed',
      subtotal_inr REAL NOT NULL,
      shipping_inr REAL NOT NULL DEFAULT 0,
      discount_inr REAL NOT NULL DEFAULT 0,
      total_inr REAL NOT NULL,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'pending',
      shipping_address TEXT NOT NULL,
      delivery_preference TEXT DEFAULT 'Standard Courier',
      order_notes TEXT DEFAULT '',
      tracking_number TEXT DEFAULT '',
      tracking_carrier TEXT DEFAULT '',
      expected_delivery_date TEXT DEFAULT '',
      owner_remarks TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT,
      product_name TEXT NOT NULL,
      product_image TEXT DEFAULT '',
      selected_material TEXT NOT NULL,
      selected_color TEXT NOT NULL,
      selected_size TEXT NOT NULL,
      custom_dimensions TEXT DEFAULT '',
      quantity INTEGER NOT NULL,
      unit_price_inr REAL NOT NULL,
      line_total_inr REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_print_requests (
      id TEXT PRIMARY KEY,
      request_code TEXT UNIQUE NOT NULL,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      preferred_delivery_date TEXT DEFAULT '',
      material TEXT NOT NULL,
      preferred_color TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      height_mm REAL DEFAULT 100,
      width_mm REAL DEFAULT 100,
      length_mm REAL DEFAULT 100,
      wall_thickness_mm REAL DEFAULT 2.0,
      layer_height_mm REAL DEFAULT 0.16,
      print_quality TEXT NOT NULL DEFAULT 'High Detail (0.16mm)',
      infill_percent INTEGER DEFAULT 25,
      surface_finish TEXT DEFAULT 'Matte Studio Smooth',
      special_requirements TEXT DEFAULT '',
      selected_conditions TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL,
      additional_notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Request Received',
      estimated_production_hours REAL DEFAULT 0,
      internal_notes TEXT DEFAULT '',
      owner_remarks TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS custom_request_files (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES custom_print_requests(id) ON DELETE CASCADE,
      file_kind TEXT NOT NULL CHECK (file_kind IN ('model', 'reference_image')),
      original_name TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      storage_path TEXT NOT NULL,
      mime_type TEXT,
      file_size_bytes INTEGER NOT NULL,
      file_extension TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id TEXT PRIMARY KEY,
      quotation_number TEXT UNIQUE NOT NULL,
      request_id TEXT NOT NULL REFERENCES custom_print_requests(id) ON DELETE CASCADE,
      base_printing_inr REAL NOT NULL DEFAULT 0,
      material_cost_inr REAL NOT NULL DEFAULT 0,
      printing_time_cost_inr REAL NOT NULL DEFAULT 0,
      design_modification_inr REAL NOT NULL DEFAULT 0,
      finishing_cost_inr REAL NOT NULL DEFAULT 0,
      shipping_inr REAL NOT NULL DEFAULT 0,
      discount_inr REAL NOT NULL DEFAULT 0,
      final_quoted_inr REAL NOT NULL,
      estimated_delivery_date TEXT DEFAULT '',
      terms_and_conditions TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('draft', 'sent', 'accepted', 'rejected', 'expired')),
      customer_decision_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
      quotation_id TEXT REFERENCES quotations(id) ON DELETE SET NULL,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      gateway TEXT NOT NULL DEFAULT 'razorpay',
      method TEXT NOT NULL,
      amount_inr REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      razorpay_order_id TEXT DEFAULT '',
      razorpay_payment_id TEXT DEFAULT '',
      razorpay_signature TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'created',
      verified_via_webhook INTEGER NOT NULL DEFAULT 0,
      raw_payload TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_messages (
      id TEXT PRIMARY KEY,
      order_id TEXT REFERENCES orders(id) ON DELETE CASCADE,
      request_id TEXT REFERENCES custom_print_requests(id) ON DELETE CASCADE,
      sender_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL CHECK (sender_role IN ('customer', 'admin', 'system')),
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_enquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'in_app',
      is_read INTEGER NOT NULL DEFAULT 0,
      metadata TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS business_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      business_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      phone_number TEXT NOT NULL DEFAULT '',
      whatsapp_number TEXT NOT NULL DEFAULT '',
      business_location TEXT NOT NULL,
      business_hours TEXT NOT NULL,
      delivery_charge_inr REAL NOT NULL DEFAULT 149,
      free_shipping_threshold_inr REAL NOT NULL DEFAULT 2499,
      minimum_order_quantity INTEGER NOT NULL DEFAULT 1,
      supported_materials TEXT NOT NULL,
      available_colors TEXT NOT NULL,
      supported_upload_formats TEXT NOT NULL,
      enabled_payment_methods TEXT NOT NULL,
      custom_printing_conditions TEXT NOT NULL,
      return_refund_policy TEXT NOT NULL,
      homepage_banner_text TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
}

function seedInitialData() {
  const existingSettings = db.prepare('SELECT id FROM business_settings WHERE id = 1').get();
  if (!existingSettings) {
    db.prepare(`
      INSERT INTO business_settings (
        id, business_name, tagline, contact_email, phone_number, whatsapp_number,
        business_location, business_hours, delivery_charge_inr, free_shipping_threshold_inr,
        minimum_order_quantity, supported_materials, available_colors, supported_upload_formats,
        enabled_payment_methods, custom_printing_conditions, return_refund_policy, homepage_banner_text
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'PRINTORA',
      'Imagine It. Design It. Print It.',
      'studio@printora.in',
      '', // Intentionally empty until configured by owner
      '', // Intentionally empty until configured by owner
      'Indiranagar Design District, Bengaluru, India',
      'Mon – Sat · 9:30 AM – 7:30 PM IST',
      149,
      2499,
      1,
      JSON.stringify(['PLA', 'ABS', 'PETG', 'TPU', 'Resin']),
      JSON.stringify(['Black', 'White', 'Red', 'Blue', 'Yellow', 'Grey']),
      JSON.stringify(['STL', 'OBJ', '3MF', 'STEP', 'STP']),
      JSON.stringify({ upi: true, card: true, netbanking: true, cod: true }),
      'Every uploaded 3D model is inspected by our print engineers for wall thickness, overhang geometry, and structural tolerance before a final quotation is issued.',
      'Ready-to-buy creations carry a 7-day transit-damage replacement guarantee. Custom-printed commissions undergo strict QA before dispatch and are backed by our precision remake promise.',
      'PRECISION. CREATIVITY. INNOVATION.'
    );
  }

  const categories = [
    ['home-decor', 'Home Decor', 'Sculptural luminaires, fluted vessels, and ambient interior pieces.', 1],
    ['desk-accessories', 'Desk Accessories', 'Architectural organizers, headphone stands, and cable stations.', 2],
    ['miniatures-collectibles', 'Miniatures & Collectibles', 'Fine-layer geometric editions and display pieces.', 3],
    ['toys-figures', 'Toys & Figures', 'Articulated mechs, kinetic puzzles, and tactile sculptures.', 4],
    ['architecture-models', 'Architecture Models', 'Scale pavilions, topographic maps, and presentation models.', 5],
    ['functional-parts', 'Functional Parts', 'Load-bearing brackets, planetary gears, and mechanical assemblies.', 6],
    ['jewellery-accessories', 'Jewellery & Accessories', 'High-resolution SLA resin cuffs, rings, and display forms.', 7],
    ['automotive-parts', 'Automotive Parts', 'Heat-resistant PETG/ABS ducts, mounts, and trim brackets.', 8],
    ['gadgets', 'Gadgets', 'Precision docks, ergonomic rests, and modular hardware.', 9],
    ['custom-creations', 'Custom Creations', 'Bespoke studio commissions and architectural relief panels.', 10],
  ] as const;

  const catStmt = db.prepare(
    'INSERT OR IGNORE INTO product_categories (id, slug, name, description, display_order) VALUES (?, ?, ?, ?, ?)'
  );
  for (const [slug, name, description, order] of categories) {
    catStmt.run(uuidv4(), slug, name, description, order);
  }

  const materials = [
    ['PLA', 'Matte Studio PLA', 'Plant-derived bio-polymer with ultra-crisp surface finish for decor & display.', 1.0],
    ['PETG', 'Engineering PETG', 'Tough, moisture-resistant filament suited for functional mounts & daily hardware.', 1.18],
    ['ABS', 'Thermal ABS', 'High-temperature structural polymer for mechanical housings & automotive trim.', 1.24],
    ['TPU', 'Flexible TPU 95A', 'Impact-absorbing elastomer for protective bumpers, grips, and gaskets.', 1.38],
    ['Resin', 'Precision SLA Resin', 'Micron-level 8K photopolymer for jewellery, miniatures, and sharp micro-detail.', 1.55],
  ] as const;

  const matStmt = db.prepare(
    'INSERT OR IGNORE INTO product_materials (id, code, name, description, price_multiplier) VALUES (?, ?, ?, ?, ?)'
  );
  for (const [code, name, desc, mult] of materials) {
    matStmt.run(uuidv4(), code, name, desc, mult);
  }

  // Seed Users (Admin + Demo Customer)
  let adminUser = db.prepare('SELECT id FROM users WHERE email = ?').get('owner@printora.in') as { id: string } | undefined;
  if (!adminUser) {
    const adminId = uuidv4();
    db.prepare('INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)').run(
      adminId,
      'owner@printora.in',
      hashPassword('PrintoraAdmin#2026'),
      'admin'
    );
    db.prepare('INSERT INTO profiles (id, user_id, full_name, phone) VALUES (?, ?, ?, ?)').run(
      uuidv4(),
      adminId,
      'Vikramaditya Rao (Studio Owner)',
      ''
    );
    adminUser = { id: adminId };
  }

  let customerUser = db.prepare('SELECT id FROM users WHERE email = ?').get('aarav@example.com') as { id: string } | undefined;
  if (!customerUser) {
    const custId = uuidv4();
    db.prepare('INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)').run(
      custId,
      'aarav@example.com',
      hashPassword('Customer#2026'),
      'customer'
    );
    db.prepare('INSERT INTO profiles (id, user_id, full_name, phone) VALUES (?, ?, ?, ?)').run(
      uuidv4(),
      custId,
      'Aarav Mehta',
      '+91 98450 00112'
    );
    db.prepare(`
      INSERT INTO addresses (id, user_id, label, recipient_name, phone, line1, line2, city, state, postal_code, country, is_default)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      uuidv4(),
      custId,
      'Studio Loft',
      'Aarav Mehta',
      '+91 98450 00112',
      '42, 12th Main Road, HAL 2nd Stage',
      'Indiranagar',
      'Bengaluru',
      'Karnataka',
      '560038',
      'India'
    );
    customerUser = { id: custId };
  }

  // Seed 14 Realistic Sample Products across all 10 categories
  const productCount = db.prepare('SELECT COUNT(*) as cnt FROM products').get() as { cnt: number };
  if (productCount.cnt === 0) {
    const sampleProducts = [
      {
        slug: 'helion-fluted-luminaire',
        name: 'Helion Fluted Luminaire',
        category_slug: 'home-decor',
        category_name: 'Home Decor',
        short_tagline: 'Parametric ribbed ambient table lamp with warm diffusion core.',
        description:
          'Printed in continuous spiral-vase mode using custom-extruded matte filament, the Helion Luminaire channels warm 2700K LED light through 36 precision flutes. Includes a weighted architectural base and braided textile cord.',
        base_price_inr: 2890,
        estimated_print_hours: 11.5,
        stock_quantity: 14,
        availability: 'in_stock',
        available_materials: ['PLA', 'PETG'],
        available_colors: ['White', 'Black', 'Grey', 'Yellow'],
        available_sizes: ['Small', 'Medium', 'Large'],
        dimensions_mm: { height: 240, width: 155, length: 155 },
        popularity_score: 98,
        is_featured: 1,
        images: ['/images/prod-lamp.jpg'],
        model_format: 'stl',
        model_url: '/models/fluted-vase.stl',
        procedural_preset: 'vase',
      },
      {
        slug: 'monolith-desk-totem',
        name: 'Monolith Modular Desk Totem',
        category_slug: 'desk-accessories',
        category_name: 'Desk Accessories',
        short_tagline: 'Magnetic tiered workstation tray & architectural pen silo.',
        description:
          'Designed for minimal studio desks, the Monolith Totem integrates micro-ribbed compartments for fountain pens, SD cards, brass calipers, and daily EDC tools with hidden neodymium alignment magnets.',
        base_price_inr: 1690,
        estimated_print_hours: 6.5,
        stock_quantity: 22,
        availability: 'in_stock',
        available_materials: ['PLA', 'PETG', 'ABS'],
        available_colors: ['Black', 'Grey', 'White', 'Red'],
        available_sizes: ['Small', 'Medium', 'Large', 'Custom Dimensions'],
        dimensions_mm: { height: 110, width: 210, length: 95 },
        popularity_score: 94,
        is_featured: 1,
        images: ['/images/prod-desk.jpg'],
        model_format: 'procedural',
        model_url: '',
        procedural_preset: 'desk-totem',
      },
      {
        slug: 'kinetix-planetary-actuator',
        name: 'Kinetix Planetary Gear Core',
        category_slug: 'functional-parts',
        category_name: 'Functional Parts',
        short_tagline: 'Zero-backlash 5:1 planetary reduction assembly in carbon-PETG.',
        description:
          'Engineered with involute helical teeth at 0.12mm layer precision for silent torque transmission. Ideal for robotics prototypes, camera sliders, and desktop mechanical demonstrations.',
        base_price_inr: 1450,
        estimated_print_hours: 5.0,
        stock_quantity: 18,
        availability: 'in_stock',
        available_materials: ['PETG', 'ABS', 'PLA'],
        available_colors: ['Black', 'Red', 'Grey', 'Blue'],
        available_sizes: ['Small', 'Medium', 'Large', 'Custom Dimensions'],
        dimensions_mm: { height: 32, width: 118, length: 118 },
        popularity_score: 91,
        is_featured: 1,
        images: ['/images/prod-mech.jpg'],
        model_format: 'stl',
        model_url: '/models/planetary-gear.stl',
        procedural_preset: 'gear',
      },
      {
        slug: 'brutalist-cantilever-pavilion',
        name: 'Brutalist Pavilion 1:100 Model',
        category_slug: 'architecture-models',
        category_name: 'Architecture Models',
        short_tagline: 'Museum-grade architectural scale study in warm limestone PLA.',
        description:
          'A multi-level cantilevered modernist residence scale model featuring crisp stepped staircases, recessed courtyard overhangs, and ultra-fine 0.10mm facade striations for design studios and collectors.',
        base_price_inr: 3950,
        estimated_print_hours: 16.0,
        stock_quantity: 6,
        availability: 'made_to_order',
        available_materials: ['PLA', 'Resin'],
        available_colors: ['White', 'Grey', 'Black'],
        available_sizes: ['Medium', 'Large', 'Custom Dimensions'],
        dimensions_mm: { height: 145, width: 260, length: 220 },
        popularity_score: 89,
        is_featured: 1,
        images: ['/images/prod-arch.jpg'],
        model_format: 'procedural',
        model_url: '',
        procedural_preset: 'architecture',
      },
      {
        slug: 'voronoi-mobius-sculpture',
        name: 'Mobius Voronoi Infinity Knot',
        category_slug: 'miniatures-collectibles',
        category_name: 'Miniatures & Collectibles',
        short_tagline: 'Continuous topological torus sculpture printed in dual-tone satin.',
        description:
          'Mathematically generated minimal surface sculpture celebrating additive manufacturing freedom—impossible to CNC or cast in one piece. Hand-finished and mounted on a weighted studio plinth.',
        base_price_inr: 2150,
        estimated_print_hours: 8.5,
        stock_quantity: 12,
        availability: 'in_stock',
        available_materials: ['PLA', 'Resin', 'PETG'],
        available_colors: ['Black', 'Red', 'White', 'Blue', 'Yellow'],
        available_sizes: ['Small', 'Medium', 'Large'],
        dimensions_mm: { height: 165, width: 165, length: 165 },
        popularity_score: 95,
        is_featured: 1,
        images: ['/images/prod-sculpture.jpg'],
        model_format: 'stl',
        model_url: '/models/mobius-sculpture.stl',
        procedural_preset: 'torus',
      },
      {
        slug: 'axis-headphone-cantilever',
        name: 'Axis Articulated Headphone Stand',
        category_slug: 'desk-accessories',
        category_name: 'Desk Accessories',
        short_tagline: 'Counter-balanced studio headphone cradle with orange collar.',
        description:
          'Sculpted ergonomic saddle distributes headband pressure evenly without deforming leather cushions. Weighted base includes hidden cable routing channels.',
        base_price_inr: 2290,
        estimated_print_hours: 9.0,
        stock_quantity: 15,
        availability: 'in_stock',
        available_materials: ['PETG', 'PLA', 'ABS'],
        available_colors: ['Black', 'Grey', 'White', 'Red'],
        available_sizes: ['Medium', 'Large'],
        dimensions_mm: { height: 275, width: 130, length: 145 },
        popularity_score: 88,
        is_featured: 0,
        images: ['/images/prod-desk.jpg'],
        model_format: 'procedural',
        model_url: '',
        procedural_preset: 'stand',
      },
      {
        slug: 'magfloat-angled-dock',
        name: 'MagFloat Angled Charging Dock',
        category_slug: 'gadgets',
        category_name: 'Gadgets',
        short_tagline: '45-degree acoustic-chamber smartphone dock & watch perch.',
        description:
          'Precision-printed MagSafe puck housing with passive acoustic horn routing for clearer speakerphone calls and a soft TPU micro-grip base pad.',
        base_price_inr: 1290,
        estimated_print_hours: 4.5,
        stock_quantity: 28,
        availability: 'in_stock',
        available_materials: ['PLA', 'PETG', 'TPU'],
        available_colors: ['Grey', 'White', 'Black', 'Blue'],
        available_sizes: ['Small', 'Medium'],
        dimensions_mm: { height: 118, width: 88, length: 96 },
        popularity_score: 92,
        is_featured: 1,
        images: ['/images/prod-gadget.jpg'],
        model_format: 'procedural',
        model_url: '',
        procedural_preset: 'dock',
      },
      {
        slug: 'aura-lattice-sla-cuff',
        name: 'Aura Lattice SLA Cuff & Stand',
        category_slug: 'jewellery-accessories',
        category_name: 'Jewellery & Accessories',
        short_tagline: '8K photopolymer architectural cuff bracelet with sculpted ring cone.',
        description:
          'Cured from skin-safe bio-resin at 25-micron layer resolution, then vapor-polished for a porcelain-smooth wearable finish. Ships with matching geometric ring display cone.',
        base_price_inr: 1890,
        estimated_print_hours: 5.5,
        stock_quantity: 9,
        availability: 'made_to_order',
        available_materials: ['Resin', 'TPU'],
        available_colors: ['White', 'Black', 'Red', 'Yellow'],
        available_sizes: ['Small', 'Medium', 'Large', 'Custom Dimensions'],
        dimensions_mm: { height: 68, width: 74, length: 74 },
        popularity_score: 86,
        is_featured: 0,
        images: ['/images/prod-jewellery.jpg'],
        model_format: 'procedural',
        model_url: '',
        procedural_preset: 'ring',
      },
      {
        slug: 'apex-velocity-intake-duct',
        name: 'Apex Carbon-ABS Velocity Duct',
        category_slug: 'automotive-parts',
        category_name: 'Automotive Parts',
        short_tagline: 'High-temp aerodynamic brake & intake bellmouth shroud.',
        description:
          'Printed in heat-stabilized ABS/PETG with annealed crystalline structure rated up to 105°C under-hood ambient temperatures. Smooth internal laminar airflow geometry.',
        base_price_inr: 3490,
        estimated_print_hours: 12.0,
        stock_quantity: 7,
        availability: 'made_to_order',
        available_materials: ['ABS', 'PETG'],
        available_colors: ['Black', 'Grey', 'Red'],
        available_sizes: ['Medium', 'Large', 'Custom Dimensions'],
        dimensions_mm: { height: 110, width: 160, length: 180 },
        popularity_score: 84,
        is_featured: 0,
        images: ['/images/prod-mech.jpg'],
        model_format: 'procedural',
        model_url: '',
        procedural_preset: 'duct',
      },
      {
        slug: 'sentinel-articulated-mech',
        name: 'Sentinel-04 Articulated Figure',
        category_slug: 'toys-figures',
        category_name: 'Toys & Figures',
        short_tagline: '22-joint print-in-place robotic collector figure with magnetic shield.',
        description:
          'Engineered with tight-tolerance ball and socket joints in durable PETG so every pose locks firmly without loosening. Zero assembly glue required.',
        base_price_inr: 1590,
        estimated_print_hours: 7.2,
        stock_quantity: 19,
        availability: 'in_stock',
        available_materials: ['PETG', 'PLA', 'Resin'],
        available_colors: ['Black', 'Red', 'Blue', 'Yellow', 'White'],
        available_sizes: ['Small', 'Medium', 'Large'],
        dimensions_mm: { height: 185, width: 92, length: 58 },
        popularity_score: 90,
        is_featured: 0,
        images: ['/images/prod-sculpture.jpg'],
        model_format: 'procedural',
        model_url: '',
        procedural_preset: 'polyhedron',
      },
      {
        slug: 'topo-ergo-wrist-rest',
        name: 'Topo-65 Mechanical Wrist Rest',
        category_slug: 'gadgets',
        category_name: 'Gadgets',
        short_tagline: 'Topographic contour 65% keyboard wrist rest with orange key-inlay.',
        description:
          'Sculpted at an ergonomic 6.5-degree tilt with subtle matte contour lines and internal gyroid dampening infill for zero desk resonance.',
        base_price_inr: 1790,
        estimated_print_hours: 6.0,
        stock_quantity: 16,
        availability: 'in_stock',
        available_materials: ['PLA', 'PETG', 'TPU'],
        available_colors: ['Grey', 'Black', 'White', 'Blue'],
        available_sizes: ['Small', 'Medium', 'Large', 'Custom Dimensions'],
        dimensions_mm: { height: 21, width: 315, length: 82 },
        popularity_score: 87,
        is_featured: 0,
        images: ['/images/prod-gadget.jpg'],
        model_format: 'procedural',
        model_url: '',
        procedural_preset: 'wrist-rest',
      },
      {
        slug: 'solstice-gyroid-vessel',
        name: 'Solstice Gyroid Ripple Planter',
        category_slug: 'home-decor',
        category_name: 'Home Decor',
        short_tagline: 'Self-draining double-wall architectural planter with hidden saucer.',
        description:
          'Watertight PETG inner core wrapped in an organic wave-ribbed matte shell. Built-in capillary reservoir keeps succulents and indoor botanicals hydrated.',
        base_price_inr: 1390,
        estimated_print_hours: 5.8,
        stock_quantity: 25,
        availability: 'in_stock',
        available_materials: ['PLA', 'PETG'],
        available_colors: ['White', 'Grey', 'Black', 'Yellow'],
        available_sizes: ['Small', 'Medium', 'Large'],
        dimensions_mm: { height: 145, width: 140, length: 140 },
        popularity_score: 85,
        is_featured: 0,
        images: ['/images/prod-lamp.jpg'],
        model_format: 'stl',
        model_url: '/models/fluted-vase.stl',
        procedural_preset: 'vase',
      },
      {
        slug: 'parametric-wall-relief-triptych',
        name: 'Parametric Acoustic Wall Relief',
        category_slug: 'custom-creations',
        category_name: 'Custom Creations',
        short_tagline: 'Bespoke wave-diffuser architectural panel customizable to wall width.',
        description:
          'Modular interlocking acoustic sculpture panels tailored for listening rooms, studio lobbies, and minimalist living spaces. Custom dimensions and colorways available on request.',
        base_price_inr: 4490,
        estimated_print_hours: 18.0,
        stock_quantity: 4,
        availability: 'made_to_order',
        available_materials: ['PLA', 'PETG', 'ABS'],
        available_colors: ['White', 'Black', 'Grey', 'Red'],
        available_sizes: ['Medium', 'Large', 'Custom Dimensions'],
        dimensions_mm: { height: 300, width: 300, length: 42 },
        popularity_score: 83,
        is_featured: 0,
        images: ['/images/prod-arch.jpg'],
        model_format: 'procedural',
        model_url: '',
        procedural_preset: 'architecture',
      },
      {
        slug: 'obsidian-icosa-polyhedron',
        name: 'Obsidian Geodesic Relic',
        category_slug: 'miniatures-collectibles',
        category_name: 'Miniatures & Collectibles',
        short_tagline: 'Nested dual-extrusion kinetic polyhedron desk artifact.',
        description:
          'A precision-toleranced free-floating inner core encased inside an open-lattice geodesic shell—printed simultaneously in a single build cycle.',
        base_price_inr: 1950,
        estimated_print_hours: 7.5,
        stock_quantity: 11,
        availability: 'in_stock',
        available_materials: ['PLA', 'Resin', 'PETG'],
        available_colors: ['Black', 'Red', 'Grey', 'White'],
        available_sizes: ['Small', 'Medium', 'Large'],
        dimensions_mm: { height: 115, width: 115, length: 115 },
        popularity_score: 89,
        is_featured: 0,
        images: ['/images/prod-sculpture.jpg'],
        model_format: 'procedural',
        model_url: '',
        procedural_preset: 'polyhedron',
      },
    ];

    const prodStmt = db.prepare(`
      INSERT INTO products (
        id, slug, name, category_slug, category_name, short_tagline, description,
        base_price_inr, estimated_print_hours, stock_quantity, availability,
        available_materials, available_colors, available_sizes, dimensions_mm,
        popularity_score, is_featured, is_active, images, model_format, model_url, procedural_preset
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
    `);

    const insertedProducts: Array<{ id: string; slug: string; name: string; image: string; price: number }> = [];
    for (const p of sampleProducts) {
      const id = uuidv4();
      prodStmt.run(
        id,
        p.slug,
        p.name,
        p.category_slug,
        p.category_name,
        p.short_tagline,
        p.description,
        p.base_price_inr,
        p.estimated_print_hours,
        p.stock_quantity,
        p.availability,
        JSON.stringify(p.available_materials),
        JSON.stringify(p.available_colors),
        JSON.stringify(p.available_sizes),
        JSON.stringify(p.dimensions_mm),
        p.popularity_score,
        p.is_featured,
        JSON.stringify(p.images),
        p.model_format,
        p.model_url,
        p.procedural_preset
      );
      insertedProducts.push({ id, slug: p.slug, name: p.name, image: p.images[0], price: p.base_price_inr });
    }

    // Seed approved product reviews
    const revStmt = db.prepare(`
      INSERT INTO product_reviews (id, product_id, user_id, author_name, rating, title, comment, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'approved')
    `);
    revStmt.run(
      uuidv4(),
      insertedProducts[0].id,
      customerUser.id,
      'Rohan Kulkarni',
      5,
      'Gallery-grade finish and zero visible layer seams',
      'The matte cream diffusion on the Helion lamp feels like ceramic in person. Packaging was bulletproof.'
    );
    revStmt.run(
      uuidv4(),
      insertedProducts[0].id,
      customerUser.id,
      'Meera Nair',
      5,
      'Warm ambient glow transformed my studio desk',
      'Ordered the Medium PLA in White. Delivered right on schedule with crisp fluting.'
    );
    revStmt.run(
      uuidv4(),
      insertedProducts[1].id,
      customerUser.id,
      'Siddharth Verma',
      5,
      'Magnetic alignment is rock solid',
      'Every caliper and fountain pen finally has a permanent home. The burnt orange accent ring pops subtly.'
    );
    revStmt.run(
      uuidv4(),
      insertedProducts[2].id,
      customerUser.id,
      'Ananya Iyer',
      5,
      'Smooth planetary meshing right out of the box',
      'Zero binding on the carbon-PETG gears. Used it directly in our robotics lab rig.'
    );
    revStmt.run(
      uuidv4(),
      insertedProducts[4].id,
      customerUser.id,
      'Kabir Malhotra',
      4,
      'Mesmerizing geometry',
      'Guests immediately pick it up off the shelf. Would love an even larger XL studio edition.'
    );

    // Seed 2 Orders for demo customer (1 Delivered, 1 Printing in Progress)
    const order1Id = uuidv4();
    db.prepare(`
      INSERT INTO orders (
        id, order_number, user_id, customer_name, customer_email, customer_phone,
        status, subtotal_inr, shipping_inr, discount_inr, total_inr, payment_method, payment_status,
        shipping_address, delivery_preference, tracking_number, tracking_carrier, expected_delivery_date, owner_remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      order1Id,
      'PRT-ORD-2601',
      customerUser.id,
      'Aarav Mehta',
      'aarav@example.com',
      '+91 98450 00112',
      'Delivered',
      2890,
      0,
      0,
      2890,
      'cod',
      'paid',
      JSON.stringify({
        recipient_name: 'Aarav Mehta',
        phone: '+91 98450 00112',
        line1: '42, 12th Main Road, HAL 2nd Stage',
        city: 'Bengaluru',
        state: 'Karnataka',
        postal_code: '560038',
      }),
      'Express Studio Courier',
      'BLR-PRT-992014',
      'BlueDart Air',
      '2026-12-12',
      'Inspected under studio QC lamp. Diffuser base calibrated.'
    );
    db.prepare(`
      INSERT INTO order_items (
        id, order_id, product_id, product_name, product_image, selected_material, selected_color, selected_size, quantity, unit_price_inr, line_total_inr
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      order1Id,
      insertedProducts[0].id,
      insertedProducts[0].name,
      insertedProducts[0].image,
      'PLA',
      'White',
      'Medium',
      1,
      2890,
      2890
    );

    const order2Id = uuidv4();
    db.prepare(`
      INSERT INTO orders (
        id, order_number, user_id, customer_name, customer_email, customer_phone,
        status, subtotal_inr, shipping_inr, discount_inr, total_inr, payment_method, payment_status,
        shipping_address, delivery_preference, expected_delivery_date, owner_remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      order2Id,
      'PRT-ORD-2602',
      customerUser.id,
      'Aarav Mehta',
      'aarav@example.com',
      '+91 98450 00112',
      'Printing in Progress',
      1990,
      149,
      0,
      2139,
      'cod',
      'pending',
      JSON.stringify({
        recipient_name: 'Aarav Mehta',
        phone: '+91 98450 00112',
        line1: '42, 12th Main Road, HAL 2nd Stage',
        city: 'Bengaluru',
        state: 'Karnataka',
        postal_code: '560038',
      }),
      'Standard Courier',
      '2026-12-22',
      'Currently running on Bambu X1E bay #3 at 0.12mm layer height.'
    );
    db.prepare(`
      INSERT INTO order_items (
        id, order_id, product_id, product_name, product_image, selected_material, selected_color, selected_size, quantity, unit_price_inr, line_total_inr
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      order2Id,
      insertedProducts[1].id,
      insertedProducts[1].name,
      insertedProducts[1].image,
      'PETG',
      'Black',
      'Medium',
      1,
      1990,
      1990
    );

    // Seed Custom Print Request + Quotation so customer & admin flows are rich out of the box
    const req1Id = uuidv4();
    db.prepare(`
      INSERT INTO custom_print_requests (
        id, request_code, user_id, customer_name, customer_email, customer_phone,
        delivery_address, preferred_delivery_date, material, preferred_color, quantity,
        height_mm, width_mm, length_mm, wall_thickness_mm, layer_height_mm,
        print_quality, infill_percent, surface_finish, special_requirements,
        selected_conditions, description, additional_notes, status,
        estimated_production_hours, owner_remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      req1Id,
      'PRT-REQ-8841',
      customerUser.id,
      'Aarav Mehta',
      'aarav@example.com',
      '+91 98450 00112',
      '42, 12th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru 560038',
      '2026-12-26',
      'PETG',
      'Black',
      2,
      140,
      110,
      110,
      2.8,
      0.16,
      'Ultra Precision (0.12mm)',
      45,
      'Bead-Blasted Matte',
      'Reinforce mounting flange fillets to 3mm radius.',
      JSON.stringify(['Improve structural strength', 'Modify existing design']),
      'Custom CNC camera gimbal riser bracket requiring stiff carbon-reinforced PETG walls and brass heat-set insert bosses.',
      'Please verify M4 threaded boss tolerances before printing.',
      'Quotation Sent',
      9.5,
      'Reviewed manifold mesh; added 3mm structural ribs around flange and included M4 brass heat-set inserts.'
    );

    db.prepare(`
      INSERT INTO custom_request_files (
        id, request_id, file_kind, original_name, stored_filename, storage_path, mime_type, file_size_bytes, file_extension
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      req1Id,
      'model',
      'gimbal-riser-v3.stl',
      'planetary-gear.stl',
      path.resolve(process.cwd(), 'public', 'models', 'planetary-gear.stl'),
      'application/sla',
      18432,
      'stl'
    );

    db.prepare(`
      INSERT INTO quotations (
        id, quotation_number, request_id, base_printing_inr, material_cost_inr, printing_time_cost_inr,
        design_modification_inr, finishing_cost_inr, shipping_inr, discount_inr, final_quoted_inr,
        estimated_delivery_date, terms_and_conditions, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      'PRT-QT-4021',
      req1Id,
      1200,
      680,
      850,
      400,
      320,
      149,
      150,
      3449,
      '2026-12-25',
      'Includes 2 units in Engineering PETG + brass M4 heat-set inserts and flange rib reinforcement. 50% advance or verified gateway settlement to enter print queue.',
      'sent'
    );

    db.prepare(`
      INSERT INTO order_messages (id, request_id, sender_user_id, sender_name, sender_role, message)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      req1Id,
      adminUser.id,
      'Vikramaditya Rao (Studio Owner)',
      'admin',
      'Hi Aarav, we inspected gimbal-riser-v3.stl and recommend thickening the lower boss collar by 0.8mm. Quotation PRT-QT-4021 is now ready for your review.'
    );
  }
}
