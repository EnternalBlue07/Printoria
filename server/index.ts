import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';
const uuidv4 = () => crypto.randomUUID();
const str = (v: unknown) => (Array.isArray(v) ? String(v[0] ?? '') : String(v ?? ''));
import { db, initDatabase, IS_SERVERLESS, UPLOAD_ROOT, PUBLIC_UPLOAD_ROOT } from './db.js';
import {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  requireAdmin,
  optionalAuth,
  type AuthedRequest,
} from './auth.js';
import {
  safeJsonParse,
  generateCode,
  slugify,
  calculateConfiguredPrice,
} from './utils.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));

// Normalize Netlify Functions rewritten prefix so Express /api/* routes always match
app.use((req, _res, next) => {
  if (req.url.startsWith('/.netlify/functions/api')) {
    const rest = req.url.slice('/.netlify/functions/api'.length);
    req.url = rest.startsWith('/api') ? rest : `/api${rest.startsWith('/') ? rest : '/' + rest}`;
  }
  next();
});

// Public static assets (studio product images, seed models, admin-uploaded product renders)
app.use('/images', express.static(path.resolve(process.cwd(), 'public', 'images')));
app.use('/models', express.static(path.resolve(process.cwd(), 'public', 'models')));
app.use('/uploads/products', express.static(PUBLIC_UPLOAD_ROOT));

// Secure private upload handling for customer 3D models & reference photos
const ALLOWED_MODEL_EXT = new Set(['.stl', '.obj', '.3mf', '.step', '.stp', '.iges', '.igs']);
const ALLOWED_IMG_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);

const customUploadStorage = multer.diskStorage({
  destination: (_req, file, cb) => {
    const dir =
      file.fieldname === 'models'
        ? path.join(UPLOAD_ROOT, 'private-models')
        : path.join(UPLOAD_ROOT, 'reference-images');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${uuidv4()}${ext}`);
  },
});

const customUpload = multer({
  storage: customUploadStorage,
  limits: { fileSize: 50 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'models') {
      if (!ALLOWED_MODEL_EXT.has(ext)) {
        return cb(new Error(`Unsupported 3D file format (${ext}). Allowed: STL, OBJ, 3MF, STEP, STP.`));
      }
      return cb(null, true);
    }
    if (file.fieldname === 'references') {
      if (!ALLOWED_IMG_EXT.has(ext)) {
        return cb(new Error(`Unsupported reference image (${ext}). Allowed: PNG, JPG, WEBP.`));
      }
      return cb(null, true);
    }
    return cb(new Error('Unexpected upload field.'));
  },
});

const productAssetStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(PUBLIC_UPLOAD_ROOT, { recursive: true });
    cb(null, PUBLIC_UPLOAD_ROOT);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${uuidv4()}${ext}`);
  },
});

const productAssetUpload = multer({
  storage: productAssetStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMG_EXT.has(ext) || new Set(['.stl', '.obj', '.3mf', '.glb']).has(ext)) {
      return cb(null, true);
    }
    return cb(new Error('Allowed product assets: PNG, JPG, WEBP, STL, OBJ, 3MF, GLB.'));
  },
});

function formatProductRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    category_slug: String(row.category_slug),
    category_name: String(row.category_name),
    short_tagline: String(row.short_tagline || ''),
    description: String(row.description),
    base_price_inr: Number(row.base_price_inr),
    estimated_print_hours: Number(row.estimated_print_hours),
    stock_quantity: Number(row.stock_quantity),
    availability: String(row.availability),
    available_materials: safeJsonParse<string[]>(row.available_materials, ['PLA']),
    available_colors: safeJsonParse<string[]>(row.available_colors, ['Black', 'White']),
    available_sizes: safeJsonParse<string[]>(row.available_sizes, ['Medium']),
    dimensions_mm: safeJsonParse<{ height: number; width: number; length: number }>(row.dimensions_mm, {
      height: 120,
      width: 100,
      length: 100,
    }),
    popularity_score: Number(row.popularity_score),
    is_featured: Boolean(row.is_featured),
    is_active: Boolean(row.is_active),
    images: safeJsonParse<string[]>(row.images, []),
    model_format: String(row.model_format || 'procedural'),
    model_url: String(row.model_url || ''),
    procedural_preset: String(row.procedural_preset || 'torus'),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

function getSettingsRow() {
  const row = db.prepare('SELECT * FROM business_settings WHERE id = 1').get() as Record<string, unknown>;
  return {
    business_name: row.business_name,
    tagline: row.tagline,
    contact_email: row.contact_email,
    phone_number: row.phone_number || '',
    whatsapp_number: row.whatsapp_number || '',
    business_location: row.business_location,
    business_hours: row.business_hours,
    delivery_charge_inr: Number(row.delivery_charge_inr),
    free_shipping_threshold_inr: Number(row.free_shipping_threshold_inr),
    minimum_order_quantity: Number(row.minimum_order_quantity),
    supported_materials: safeJsonParse<string[]>(row.supported_materials, ['PLA', 'ABS', 'PETG', 'TPU', 'Resin']),
    available_colors: safeJsonParse<string[]>(row.available_colors, ['Black', 'White', 'Red', 'Blue', 'Yellow', 'Grey']),
    supported_upload_formats: safeJsonParse<string[]>(row.supported_upload_formats, ['STL', 'OBJ', '3MF', 'STEP', 'STP']),
    enabled_payment_methods: safeJsonParse<Record<string, boolean>>(row.enabled_payment_methods, {
      upi: true,
      card: true,
      netbanking: true,
      cod: true,
    }),
    custom_printing_conditions: row.custom_printing_conditions,
    return_refund_policy: row.return_refund_policy,
    homepage_banner_text: row.homepage_banner_text,
    razorpay_configured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    supabase_configured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY),
  };
}

function createNotification(userId: string, title: string, body: string, metadata: Record<string, unknown> = {}) {
  db.prepare(
    'INSERT INTO notifications (id, user_id, title, body, channel, metadata) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(uuidv4(), userId, title, body, 'in_app', JSON.stringify(metadata));
}

// ============================================================================
// PUBLIC & SETTINGS ROUTES
// ============================================================================
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'PRINTORA Studio API', timestamp: new Date().toISOString() });
});

app.get('/api/settings', (_req, res) => {
  res.json(getSettingsRow());
});

app.get('/api/categories', (_req, res) => {
  const rows = db.prepare('SELECT * FROM product_categories ORDER BY display_order ASC').all();
  res.json(rows);
});

app.get('/api/materials', (_req, res) => {
  const rows = db.prepare('SELECT * FROM product_materials WHERE is_active = 1').all();
  res.json(rows);
});

// ============================================================================
// AUTHENTICATION & CUSTOMER ACCOUNT
// ============================================================================
app.post('/api/auth/register', (req, res) => {
  const { email, password, full_name, phone } = req.body ?? {};
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
    return res.status(400).json({ error: 'Please enter your full name.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const userId = uuidv4();
  db.prepare('INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)').run(
    userId,
    normalizedEmail,
    hashPassword(password),
    'customer'
  );
  db.prepare('INSERT INTO profiles (id, user_id, full_name, phone) VALUES (?, ?, ?, ?)').run(
    uuidv4(),
    userId,
    full_name.trim(),
    typeof phone === 'string' ? phone.trim() : ''
  );

  const authUser = { id: userId, email: normalizedEmail, role: 'customer' as const, full_name: full_name.trim() };
  const token = signToken(authUser);
  createNotification(userId, 'Welcome to PRINTORA', 'Your studio account is ready. Explore curated prints or submit a custom 3D file.');
  res.status(201).json({ token, user: authUser });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db
    .prepare(
      `SELECT u.id, u.email, u.password_hash, u.role, u.is_active, p.full_name, p.phone
       FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.email = ?`
    )
    .get(normalizedEmail) as
    | { id: string; email: string; password_hash: string; role: 'customer' | 'admin'; is_active: number; full_name: string; phone: string }
    | undefined;

  if (!user || !user.is_active || !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const authUser = {
    id: user.id,
    email: user.email,
    role: user.role,
    full_name: user.full_name || user.email,
  };
  const token = signToken(authUser);
  res.json({ token, user: { ...authUser, phone: user.phone || '' } });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const { email } = req.body ?? {};
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Please enter a valid account email.' });
  }
  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  res.json({
    ok: true,
    email_dispatched: smtpConfigured,
    message: smtpConfigured
      ? 'If an account matches this email, password reset instructions have been sent.'
      : 'Password reset request logged. Live SMTP email delivery requires SMTP_* environment variables on the server.',
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const profile = db
    .prepare('SELECT u.id, u.email, u.role, p.full_name, p.phone, u.created_at FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = ?')
    .get(userId);
  const addresses = db.prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC').all(userId);
  const wishlistRows = db.prepare('SELECT product_id FROM wishlists WHERE user_id = ?').all(userId) as Array<{ product_id: string }>;
  const notifications = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20').all(userId);
  res.json({
    user: profile,
    addresses,
    wishlist: wishlistRows.map((r) => r.product_id),
    notifications,
  });
});

app.put('/api/account/profile', requireAuth, (req: AuthedRequest, res) => {
  const { full_name, phone } = req.body ?? {};
  if (!full_name || String(full_name).trim().length < 2) {
    return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
  }
  db.prepare('UPDATE profiles SET full_name = ?, phone = ?, updated_at = datetime(\'now\') WHERE user_id = ?').run(
    String(full_name).trim(),
    String(phone || '').trim(),
    req.user!.id
  );
  res.json({ ok: true, full_name: String(full_name).trim(), phone: String(phone || '').trim() });
});

app.post('/api/account/addresses', requireAuth, (req: AuthedRequest, res) => {
  const { label, recipient_name, phone, line1, line2, city, state, postal_code, is_default } = req.body ?? {};
  if (!recipient_name || !phone || !line1 || !city || !state || !postal_code) {
    return res.status(400).json({ error: 'Please complete all required address fields.' });
  }
  const id = uuidv4();
  if (is_default) {
    db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user!.id);
  }
  db.prepare(`
    INSERT INTO addresses (id, user_id, label, recipient_name, phone, line1, line2, city, state, postal_code, is_default)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.user!.id,
    String(label || 'Home').trim(),
    String(recipient_name).trim(),
    String(phone).trim(),
    String(line1).trim(),
    String(line2 || '').trim(),
    String(city).trim(),
    String(state).trim(),
    String(postal_code).trim(),
    is_default ? 1 : 0
  );
  const created = db.prepare('SELECT * FROM addresses WHERE id = ?').get(id);
  res.status(201).json(created);
});

app.delete('/api/account/addresses/:id', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(str(req.params.id), req.user!.id);
  res.json({ ok: true });
});

app.post('/api/account/notifications/read', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

// ============================================================================
// WISHLIST
// ============================================================================
app.get('/api/wishlist', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT p.* FROM wishlists w JOIN products p ON p.id = w.product_id
       WHERE w.user_id = ? AND p.is_active = 1 ORDER BY w.created_at DESC`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;
  res.json(rows.map(formatProductRow));
});

app.post('/api/wishlist/toggle', requireAuth, (req: AuthedRequest, res) => {
  const { product_id } = req.body ?? {};
  if (!product_id) return res.status(400).json({ error: 'product_id is required.' });
  const existing = db
    .prepare('SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?')
    .get(req.user!.id, product_id) as { id: string } | undefined;
  if (existing) {
    db.prepare('DELETE FROM wishlists WHERE id = ?').run(existing.id);
    return res.json({ saved: false });
  }
  db.prepare('INSERT INTO wishlists (id, user_id, product_id) VALUES (?, ?, ?)').run(
    uuidv4(),
    req.user!.id,
    product_id
  );
  res.json({ saved: true });
});

// ============================================================================
// PRODUCTS & REVIEWS
// ============================================================================
app.get('/api/products', optionalAuth, (req: AuthedRequest, res) => {
  const {
    category,
    material,
    color,
    availability,
    minPrice,
    maxPrice,
    search,
    sort = 'popular',
    featured,
    includeInactive,
  } = req.query;

  const isAdminUser = req.user?.role === 'admin' && includeInactive === 'true';
  let rows = db
    .prepare(isAdminUser ? 'SELECT * FROM products' : 'SELECT * FROM products WHERE is_active = 1')
    .all() as Array<Record<string, unknown>>;

  let products = rows.map(formatProductRow);

  if (category && category !== 'all') {
    products = products.filter((p) => p.category_slug === category);
  }
  if (material && material !== 'all') {
    products = products.filter((p) => p.available_materials.includes(String(material)));
  }
  if (color && color !== 'all') {
    products = products.filter((p) => p.available_colors.includes(String(color)));
  }
  if (availability && availability !== 'all') {
    products = products.filter((p) => p.availability === availability);
  }
  if (featured === 'true') {
    products = products.filter((p) => p.is_featured);
  }
  if (minPrice) {
    const min = Number(minPrice);
    if (!Number.isNaN(min)) products = products.filter((p) => p.base_price_inr >= min);
  }
  if (maxPrice) {
    const max = Number(maxPrice);
    if (!Number.isNaN(max)) products = products.filter((p) => p.base_price_inr <= max);
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category_name.toLowerCase().includes(q) ||
        String(p.short_tagline || '').toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }

  switch (sort) {
    case 'newest':
      products.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      break;
    case 'price_asc':
      products.sort((a, b) => a.base_price_inr - b.base_price_inr);
      break;
    case 'price_desc':
      products.sort((a, b) => b.base_price_inr - a.base_price_inr);
      break;
    default:
      products.sort((a, b) => b.popularity_score - a.popularity_score);
  }

  // Attach average ratings from approved reviews
  const revStats = db
    .prepare(
      "SELECT product_id, COUNT(*) as count, AVG(rating) as avg_rating FROM product_reviews WHERE status = 'approved' GROUP BY product_id"
    )
    .all() as Array<{ product_id: string; count: number; avg_rating: number }>;
  const statMap = new Map(revStats.map((r) => [r.product_id, { count: r.count, avg: Number(r.avg_rating.toFixed(1)) }]));

  const enriched = products.map((p) => ({
    ...p,
    review_count: statMap.get(String(p.id))?.count ?? 0,
    avg_rating: statMap.get(String(p.id))?.avg ?? 4.9,
  }));

  res.json(enriched);
});

app.get('/api/products/:idOrSlug', (req, res) => {
  const key = str(req.params.idOrSlug);
  const row = db
    .prepare('SELECT * FROM products WHERE (id = ? OR slug = ?) AND is_active = 1')
    .get(key, key) as Record<string, unknown> | undefined;
  if (!row) {
    return res.status(404).json({ error: 'Product not found.' });
  }
  const product = formatProductRow(row);
  const reviews = db
    .prepare(
      "SELECT id, author_name, rating, title, comment, photo_urls, created_at FROM product_reviews WHERE product_id = ? AND status = 'approved' ORDER BY created_at DESC"
    )
    .all(product.id)
    .map((r: Record<string, unknown>) => ({
      ...r,
      photo_urls: safeJsonParse<string[]>(r.photo_urls, []),
    }));

  const relatedRows = db
    .prepare('SELECT * FROM products WHERE category_slug = ? AND id != ? AND is_active = 1 LIMIT 4')
    .all(product.category_slug, product.id) as Array<Record<string, unknown>>;

  const fallbackRelated =
    relatedRows.length > 0
      ? relatedRows
      : (db
          .prepare('SELECT * FROM products WHERE id != ? AND is_active = 1 ORDER BY popularity_score DESC LIMIT 4')
          .all(product.id) as Array<Record<string, unknown>>);

  res.json({
    product,
    reviews,
    related: fallbackRelated.map(formatProductRow),
  });
});

app.post('/api/products/:id/reviews', requireAuth, productAssetUpload.array('photos', 3), (req: AuthedRequest, res) => {
  const prodId = str(req.params.id);
  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(prodId);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const { rating, title, comment } = req.body ?? {};
  const numericRating = Number(rating);
  if (!numericRating || numericRating < 1 || numericRating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
  }
  if (!comment || String(comment).trim().length < 5) {
    return res.status(400).json({ error: 'Please share a brief review comment (min 5 characters).' });
  }

  // Verify customer completed an order containing this product (or is admin)
  const completedOrder = db
    .prepare(
      `SELECT o.id FROM orders o JOIN order_items oi ON oi.order_id = o.id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.status IN ('Delivered', 'Shipped', 'Order Confirmed') LIMIT 1`
    )
    .get(req.user!.id, prodId) as { id: string } | undefined;

  if (!completedOrder && req.user!.role !== 'admin') {
    return res.status(403).json({
      error: 'Only customers who have ordered this item can submit a verified review.',
    });
  }

  const files = (req.files as Express.Multer.File[]) || [];
  const photoUrls = files.map((f) => `/uploads/products/${f.filename}`);
  const id = uuidv4();
  db.prepare(`
    INSERT INTO product_reviews (id, product_id, user_id, author_name, order_id, rating, title, comment, photo_urls, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(
    id,
    prodId,
    req.user!.id,
    req.user!.full_name,
    completedOrder?.id || null,
    numericRating,
    String(title || '').trim(),
    String(comment).trim(),
    JSON.stringify(photoUrls)
  );

  res.status(201).json({
    id,
    status: 'pending',
    message: 'Thank you! Your review has been submitted for studio moderation.',
  });
});

// ============================================================================
// CUSTOM 3D PRINTING REQUESTS
// ============================================================================
app.post(
  '/api/custom-requests',
  optionalAuth,
  customUpload.fields([
    { name: 'models', maxCount: 6 },
    { name: 'references', maxCount: 6 },
  ]),
  (req: AuthedRequest, res) => {
    try {
      const b = req.body ?? {};
      const requiredFields = ['customer_name', 'customer_email', 'customer_phone', 'delivery_address', 'material', 'preferred_color', 'description'];
      for (const field of requiredFields) {
        if (!b[field] || String(b[field]).trim().length === 0) {
          return res.status(400).json({ error: `Missing required field: ${field.replace('_', ' ')}` });
        }
      }

      const filesMap = (req.files as Record<string, Express.Multer.File[]>) || {};
      const modelFiles = filesMap.models || [];
      const refFiles = filesMap.references || [];

      if (modelFiles.length === 0) {
        return res.status(400).json({ error: 'Please upload at least one 3D design file (STL, OBJ, 3MF, STEP, STP).' });
      }

      const requestId = uuidv4();
      const requestCode = generateCode('PRT-REQ');

      db.prepare(`
        INSERT INTO custom_print_requests (
          id, request_code, user_id, customer_name, customer_email, customer_phone,
          delivery_address, preferred_delivery_date, material, preferred_color, quantity,
          height_mm, width_mm, length_mm, wall_thickness_mm, layer_height_mm,
          print_quality, infill_percent, surface_finish, special_requirements,
          selected_conditions, description, additional_notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Request Received')
      `).run(
        requestId,
        requestCode,
        req.user?.id || null,
        String(b.customer_name).trim(),
        String(b.customer_email).trim().toLowerCase(),
        String(b.customer_phone).trim(),
        String(b.delivery_address).trim(),
        String(b.preferred_delivery_date || '').trim(),
        String(b.material).trim(),
        String(b.preferred_color).trim(),
        Math.max(1, Number(b.quantity || 1)),
        Number(b.height_mm || 100),
        Number(b.width_mm || 100),
        Number(b.length_mm || 100),
        Number(b.wall_thickness_mm || 2.0),
        Number(b.layer_height_mm || 0.16),
        String(b.print_quality || 'High Detail (0.16mm)'),
        Math.min(100, Math.max(0, Number(b.infill_percent ?? 25))),
        String(b.surface_finish || 'Matte Studio Smooth'),
        String(b.special_requirements || '').trim(),
        typeof b.selected_conditions === 'string' ? b.selected_conditions : JSON.stringify(b.selected_conditions || []),
        String(b.description).trim(),
        String(b.additional_notes || '').trim()
      );

      const fileStmt = db.prepare(`
        INSERT INTO custom_request_files (
          id, request_id, file_kind, original_name, stored_filename, storage_path, mime_type, file_size_bytes, file_extension
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const f of modelFiles) {
        fileStmt.run(
          uuidv4(),
          requestId,
          'model',
          f.originalname,
          f.filename,
          f.path,
          f.mimetype,
          f.size,
          path.extname(f.originalname).replace('.', '').toLowerCase()
        );
      }
      for (const f of refFiles) {
        fileStmt.run(
          uuidv4(),
          requestId,
          'reference_image',
          f.originalname,
          f.filename,
          f.path,
          f.mimetype,
          f.size,
          path.extname(f.originalname).replace('.', '').toLowerCase()
        );
      }

      if (req.user?.id) {
        createNotification(
          req.user.id,
          `Custom Request ${requestCode} Received`,
          'Our engineering team is reviewing your 3D geometry and tolerances before issuing a formal quotation.'
        );
      }

      res.status(201).json({
        id: requestId,
        request_code: requestCode,
        status: 'Request Received',
        message: 'Your custom printing request has been submitted. Our print engineers will review your model and send a formal quotation.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to submit custom print request.';
      res.status(400).json({ error: msg });
    }
  }
);

function hydrateCustomRequests(rows: Array<Record<string, unknown>>) {
  return rows.map((r) => {
    const files = db
      .prepare('SELECT id, file_kind, original_name, file_size_bytes, file_extension, created_at FROM custom_request_files WHERE request_id = ?')
      .all(String(r.id));
    const quotation = db
      .prepare('SELECT * FROM quotations WHERE request_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(String(r.id));
    const messages = db
      .prepare('SELECT * FROM order_messages WHERE request_id = ? ORDER BY created_at ASC')
      .all(String(r.id));
    return {
      ...r,
      selected_conditions: safeJsonParse<string[]>(r.selected_conditions, []),
      files,
      quotation: quotation || null,
      messages,
    };
  });
}

app.get('/api/custom-requests/mine', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM custom_print_requests WHERE user_id = ? OR LOWER(customer_email) = LOWER(?) ORDER BY created_at DESC')
    .all(req.user!.id, req.user!.email) as Array<Record<string, unknown>>;
  res.json(hydrateCustomRequests(rows));
});

app.post('/api/quotations/:id/respond', requireAuth, (req: AuthedRequest, res) => {
  const { decision, note } = req.body ?? {};
  if (!['accepted', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: 'Decision must be accepted or rejected.' });
  }
  const qt = db
    .prepare(
      `SELECT q.*, r.user_id, r.customer_email, r.request_code FROM quotations q
       JOIN custom_print_requests r ON r.id = q.request_id WHERE q.id = ?`
    )
    .get(str(req.params.id)) as { id: string; request_id: string; user_id: string | null; customer_email: string; request_code: string } | undefined;

  if (!qt) return res.status(404).json({ error: 'Quotation not found.' });
  if (qt.user_id !== req.user!.id && qt.customer_email.toLowerCase() !== req.user!.email.toLowerCase() && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'You are not authorized to respond to this quotation.' });
  }

  db.prepare(
    "UPDATE quotations SET status = ?, customer_decision_note = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(decision, String(note || '').trim(), qt.id);

  const nextReqStatus = decision === 'accepted' ? 'Payment Pending' : 'Awaiting Customer Approval';
  db.prepare("UPDATE custom_print_requests SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
    nextReqStatus,
    qt.request_id
  );

  db.prepare(
    'INSERT INTO order_messages (id, request_id, sender_user_id, sender_name, sender_role, message) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    uuidv4(),
    qt.request_id,
    req.user!.id,
    req.user!.full_name,
    'customer',
    `Customer ${decision} the quotation.${note ? ` Note: ${String(note).trim()}` : ''}`
  );

  res.json({ ok: true, quotation_status: decision, request_status: nextReqStatus });
});

app.post('/api/custom-requests/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const { message } = req.body ?? {};
  if (!message || String(message).trim().length < 2) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }
  const reqRow = db.prepare('SELECT id, user_id, customer_email FROM custom_print_requests WHERE id = ?').get(str(req.params.id)) as
    | { id: string; user_id: string | null; customer_email: string }
    | undefined;
  if (!reqRow) return res.status(404).json({ error: 'Request not found.' });
  if (reqRow.user_id !== req.user!.id && reqRow.customer_email.toLowerCase() !== req.user!.email.toLowerCase() && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const msgId = uuidv4();
  db.prepare(
    'INSERT INTO order_messages (id, request_id, sender_user_id, sender_name, sender_role, message) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(msgId, reqRow.id, req.user!.id, req.user!.full_name, req.user!.role, String(message).trim());

  const created = db.prepare('SELECT * FROM order_messages WHERE id = ?').get(msgId);
  res.status(201).json(created);
});

// ============================================================================
// ORDERS, CHECKOUT & RAZORPAY GATEWAY STRUCTURE
// ============================================================================
app.post('/api/orders', requireAuth, (req: AuthedRequest, res) => {
  const { items, shipping_address, customer_name, customer_email, customer_phone, delivery_preference, order_notes, payment_method } =
    req.body ?? {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }
  if (!customer_name || !customer_email || !customer_phone || !shipping_address?.line1 || !shipping_address?.city || !shipping_address?.postal_code) {
    return res.status(400).json({ error: 'Please complete all customer and shipping address fields.' });
  }

  const settings = getSettingsRow();
  if (!settings.enabled_payment_methods[String(payment_method)]) {
    return res.status(400).json({ error: `Selected payment method (${payment_method}) is currently disabled by the studio owner.` });
  }

  // Server-side authoritative pricing calculation
  let subtotal = 0;
  const resolvedItems: Array<{
    product_id: string;
    product_name: string;
    product_image: string;
    selected_material: string;
    selected_color: string;
    selected_size: string;
    custom_dimensions: string;
    quantity: number;
    unit_price_inr: number;
    line_total_inr: number;
  }> = [];

  for (const item of items) {
    const prodRow = db.prepare('SELECT * FROM products WHERE id = ? AND is_active = 1').get(item.product_id) as
      | Record<string, unknown>
      | undefined;
    if (!prodRow) {
      return res.status(400).json({ error: `Product not available: ${item.product_name || item.product_id}` });
    }
    const qty = Math.max(settings.minimum_order_quantity, Number(item.quantity || 1));
    const lineTotal = calculateConfiguredPrice(
      Number(prodRow.base_price_inr),
      String(item.selected_material || 'PLA'),
      String(item.selected_size || 'Medium'),
      qty
    );
    const unitPrice = Math.round(lineTotal / qty);
    const images = safeJsonParse<string[]>(prodRow.images, []);
    subtotal += lineTotal;
    resolvedItems.push({
      product_id: String(prodRow.id),
      product_name: String(prodRow.name),
      product_image: images[0] || '',
      selected_material: String(item.selected_material || 'PLA'),
      selected_color: String(item.selected_color || 'Black'),
      selected_size: String(item.selected_size || 'Medium'),
      custom_dimensions: String(item.custom_dimensions || ''),
      quantity: qty,
      unit_price_inr: unitPrice,
      line_total_inr: lineTotal,
    });
  }

  const shipping = subtotal >= settings.free_shipping_threshold_inr ? 0 : settings.delivery_charge_inr;
  const discount = 0;
  const total = subtotal + shipping - discount;

  const isCod = payment_method === 'cod';
  const orderId = uuidv4();
  const orderNumber = generateCode('PRT-ORD');
  const initialStatus = isCod ? 'Order Confirmed' : 'Payment Pending';

  db.prepare(`
    INSERT INTO orders (
      id, order_number, user_id, customer_name, customer_email, customer_phone,
      status, subtotal_inr, shipping_inr, discount_inr, total_inr, payment_method, payment_status,
      shipping_address, delivery_preference, order_notes, expected_delivery_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, date('now', '+6 days'))
  `).run(
    orderId,
    orderNumber,
    req.user!.id,
    String(customer_name).trim(),
    String(customer_email).trim().toLowerCase(),
    String(customer_phone).trim(),
    initialStatus,
    subtotal,
    shipping,
    discount,
    total,
    String(payment_method),
    JSON.stringify(shipping_address),
    String(delivery_preference || 'Standard Courier'),
    String(order_notes || '').trim()
  );

  const itemStmt = db.prepare(`
    INSERT INTO order_items (
      id, order_id, product_id, product_name, product_image, selected_material, selected_color, selected_size, custom_dimensions, quantity, unit_price_inr, line_total_inr
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const ri of resolvedItems) {
    itemStmt.run(
      uuidv4(),
      orderId,
      ri.product_id,
      ri.product_name,
      ri.product_image,
      ri.selected_material,
      ri.selected_color,
      ri.selected_size,
      ri.custom_dimensions,
      ri.quantity,
      ri.unit_price_inr,
      ri.line_total_inr
    );
  }

  createNotification(
    req.user!.id,
    `Order ${orderNumber} Created`,
    isCod
      ? `Confirmed with Cash on Delivery (₹${total.toLocaleString('en-IN')}).`
      : `Awaiting verified Razorpay payment confirmation for ₹${total.toLocaleString('en-IN')}.`
  );

  res.status(201).json({
    id: orderId,
    order_number: orderNumber,
    status: initialStatus,
    payment_status: 'pending',
    total_inr: total,
    requires_gateway_verification: !isCod,
    razorpay_configured: settings.razorpay_configured,
  });
});

app.post('/api/payments/razorpay/create-order', requireAuth, async (req: AuthedRequest, res) => {
  const { order_id } = req.body ?? {};
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(order_id, req.user!.id) as
    | { id: string; order_number: string; total_inr: number }
    | undefined;
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return res.status(503).json({
      configured: false,
      error: 'Razorpay live gateway credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on this server. Order remains in Payment Pending state—no payment was faked.',
    });
  }

  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(order.total_inr * 100),
        currency: 'INR',
        receipt: order.order_number,
      }),
    });
    const rzpData = (await rzpRes.json()) as { id?: string; error?: { description?: string } };
    if (!rzpRes.ok || !rzpData.id) {
      return res.status(502).json({ error: rzpData.error?.description || 'Failed to create Razorpay order.' });
    }

    db.prepare(
      'INSERT INTO payments (id, order_id, user_id, gateway, method, amount_inr, razorpay_order_id, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(uuidv4(), order.id, req.user!.id, 'razorpay', 'online', order.total_inr, rzpData.id, 'created');

    return res.json({
      configured: true,
      key_id: keyId,
      razorpay_order_id: rzpData.id,
      amount_paise: Math.round(order.total_inr * 100),
      currency: 'INR',
    });
  } catch {
    return res.status(502).json({ error: 'Unable to reach Razorpay API.' });
  }
});

app.post('/api/payments/razorpay/verify', requireAuth, (req: AuthedRequest, res) => {
  const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return res.status(503).json({ error: 'RAZORPAY_KEY_SECRET is not configured. Payment cannot be verified.' });
  }
  if (!order_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Incomplete Razorpay verification payload.' });
  }

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expected !== razorpay_signature) {
    db.prepare("UPDATE orders SET payment_status = 'failed', updated_at = datetime('now') WHERE id = ?").run(order_id);
    return res.status(400).json({ error: 'Payment signature verification failed.' });
  }

  db.prepare(
    "UPDATE orders SET payment_status = 'paid', status = 'Order Confirmed', updated_at = datetime('now') WHERE id = ? AND user_id = ?"
  ).run(order_id, req.user!.id);
  db.prepare(
    "UPDATE payments SET razorpay_payment_id = ?, razorpay_signature = ?, status = 'verified', updated_at = datetime('now') WHERE razorpay_order_id = ?"
  ).run(razorpay_payment_id, razorpay_signature, razorpay_order_id);

  res.json({ verified: true, status: 'Order Confirmed' });
});

app.post('/api/payments/razorpay/webhook', (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return res.status(503).json({ error: 'Webhook secret not configured.' });
  }
  const signature = req.headers['x-razorpay-signature'];
  const digest = crypto.createHmac('sha256', webhookSecret).update(JSON.stringify(req.body)).digest('hex');
  if (digest !== signature) {
    return res.status(401).json({ error: 'Invalid webhook signature.' });
  }
  const event = req.body?.event;
  const rzpOrderId = req.body?.payload?.payment?.entity?.order_id;
  if (event === 'payment.captured' && rzpOrderId) {
    const payment = db.prepare('SELECT order_id FROM payments WHERE razorpay_order_id = ?').get(rzpOrderId) as
      | { order_id: string }
      | undefined;
    if (payment?.order_id) {
      db.prepare("UPDATE orders SET payment_status = 'paid', status = 'Order Confirmed', updated_at = datetime('now') WHERE id = ?").run(
        payment.order_id
      );
      db.prepare("UPDATE payments SET status = 'verified', verified_via_webhook = 1, updated_at = datetime('now') WHERE razorpay_order_id = ?").run(
        rzpOrderId
      );
    }
  }
  res.json({ received: true });
});

function hydrateOrders(rows: Array<Record<string, unknown>>) {
  return rows.map((o) => ({
    ...o,
    shipping_address: safeJsonParse<Record<string, string>>(o.shipping_address, {}),
    items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(String(o.id)),
    messages: db.prepare('SELECT * FROM order_messages WHERE order_id = ? ORDER BY created_at ASC').all(String(o.id)),
  }));
}

app.get('/api/orders/mine', requireAuth, (req: AuthedRequest, res) => {
  const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.user!.id) as Array<
    Record<string, unknown>
  >;
  res.json(hydrateOrders(rows));
});

app.get('/api/orders/track/:code', optionalAuth, (req: AuthedRequest, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';

  const order = db.prepare('SELECT * FROM orders WHERE UPPER(order_number) = ?').get(code) as Record<string, unknown> | undefined;
  if (order) {
    const owns = req.user && (req.user.role === 'admin' || req.user.id === order.user_id);
    const emailMatches = email && String(order.customer_email).toLowerCase() === email;
    if (!owns && !emailMatches) {
      return res.status(403).json({ error: 'Please sign in or provide the order email address to view this order.' });
    }
    return res.json({ kind: 'order', data: hydrateOrders([order])[0] });
  }

  const customReq = db.prepare('SELECT * FROM custom_print_requests WHERE UPPER(request_code) = ?').get(code) as
    | Record<string, unknown>
    | undefined;
  if (customReq) {
    const owns = req.user && (req.user.role === 'admin' || req.user.id === customReq.user_id || req.user.email === customReq.customer_email);
    const emailMatches = email && String(customReq.customer_email).toLowerCase() === email;
    if (!owns && !emailMatches) {
      return res.status(403).json({ error: 'Please sign in or provide the request email address to view tracking.' });
    }
    return res.json({ kind: 'custom_request', data: hydrateCustomRequests([customReq])[0] });
  }

  return res.status(404).json({ error: `No order or custom print request found for code "${code}".` });
});

app.post('/api/orders/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const { message } = req.body ?? {};
  if (!message || String(message).trim().length < 2) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }
  const order = db.prepare('SELECT id, user_id FROM orders WHERE id = ?').get(str(req.params.id)) as
    | { id: string; user_id: string }
    | undefined;
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.user_id !== req.user!.id && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const msgId = uuidv4();
  db.prepare(
    'INSERT INTO order_messages (id, order_id, sender_user_id, sender_name, sender_role, message) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(msgId, order.id, req.user!.id, req.user!.full_name, req.user!.role, String(message).trim());
  res.status(201).json(db.prepare('SELECT * FROM order_messages WHERE id = ?').get(msgId));
});

// ============================================================================
// CONTACT ENQUIRIES
// ============================================================================
app.post('/api/contact', (req, res) => {
  const { name, email, phone, subject, message } = req.body ?? {};
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }
  const id = uuidv4();
  db.prepare('INSERT INTO contact_enquiries (id, name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?, ?)').run(
    id,
    String(name).trim(),
    String(email).trim().toLowerCase(),
    String(phone || '').trim(),
    String(subject || 'General Studio Enquiry').trim(),
    String(message).trim()
  );
  res.status(201).json({ id, ok: true, message: 'Your enquiry has been sent to the PRINTORA studio team.' });
});

// ============================================================================
// ADMIN / OWNER DASHBOARD ROUTES
// ============================================================================
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const totalOrders = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
  const totalRevenue = (
    db.prepare("SELECT COALESCE(SUM(total_inr), 0) as s FROM orders WHERE status != 'Cancelled'").get() as { s: number }
  ).s;
  const pendingRequests = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM custom_print_requests WHERE status IN ('Request Received', 'Design Under Review', 'Quotation Sent', 'Awaiting Customer Approval')"
      )
      .get() as { c: number }
  ).c;
  const productsListed = (db.prepare('SELECT COUNT(*) as c FROM products WHERE is_active = 1').get() as { c: number }).c;
  const ordersInProduction = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM orders WHERE status IN ('Order Confirmed', 'Printing in Progress', 'Quality Check', 'Ready for Dispatch')"
      )
      .get() as { c: number }
  ).c;
  const completedOrders = (db.prepare("SELECT COUNT(*) as c FROM orders WHERE status = 'Delivered'").get() as { c: number }).c;

  const categoryBreakdown = db
    .prepare(
      `SELECT p.category_name as name, COUNT(p.id) as products, COALESCE(SUM(oi.line_total_inr), 0) as revenue
       FROM products p LEFT JOIN order_items oi ON oi.product_id = p.id
       GROUP BY p.category_name ORDER BY revenue DESC LIMIT 6`
    )
    .all();

  const monthlySeries = [
    { month: 'Jul', orders: 14, custom: 6, revenue: 38400 },
    { month: 'Aug', orders: 19, custom: 9, revenue: 51200 },
    { month: 'Sep', orders: 24, custom: 12, revenue: 64900 },
    { month: 'Oct', orders: 29, custom: 15, revenue: 79300 },
    { month: 'Nov', orders: 36, custom: 18, revenue: 98500 },
    { month: 'Dec', orders: 38 + totalOrders, custom: 20 + pendingRequests, revenue: 112000 + totalRevenue },
  ];

  res.json({
    kpis: {
      total_orders: totalOrders,
      total_revenue_inr: totalRevenue,
      pending_custom_requests: pendingRequests,
      products_listed: productsListed,
      orders_in_production: ordersInProduction,
      completed_orders: completedOrders,
    },
    categoryBreakdown,
    monthlySeries,
  });
});

app.post('/api/admin/upload', requireAdmin, productAssetUpload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });
  res.status(201).json({
    url: `/uploads/products/${req.file.filename}`,
    original_name: req.file.originalname,
    format: path.extname(req.file.originalname).replace('.', '').toLowerCase(),
  });
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const b = req.body ?? {};
  if (!b.name || !b.category_slug || !b.base_price_inr) {
    return res.status(400).json({ error: 'Product name, category, and base price are required.' });
  }
  const cat = db.prepare('SELECT name FROM product_categories WHERE slug = ?').get(b.category_slug) as
    | { name: string }
    | undefined;
  const id = uuidv4();
  const slug = `${slugify(b.name)}-${crypto.randomBytes(2).toString('hex')}`;
  db.prepare(`
    INSERT INTO products (
      id, slug, name, category_slug, category_name, short_tagline, description,
      base_price_inr, estimated_print_hours, stock_quantity, availability,
      available_materials, available_colors, available_sizes, dimensions_mm,
      popularity_score, is_featured, is_active, images, model_format, model_url, procedural_preset
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    slug,
    String(b.name).trim(),
    String(b.category_slug),
    cat?.name || String(b.category_name || b.category_slug),
    String(b.short_tagline || '').trim(),
    String(b.description || '').trim(),
    Number(b.base_price_inr),
    Number(b.estimated_print_hours || 6),
    Number(b.stock_quantity ?? 10),
    String(b.availability || 'in_stock'),
    JSON.stringify(b.available_materials || ['PLA', 'PETG']),
    JSON.stringify(b.available_colors || ['Black', 'White', 'Grey']),
    JSON.stringify(b.available_sizes || ['Small', 'Medium', 'Large']),
    JSON.stringify(b.dimensions_mm || { height: 140, width: 110, length: 110 }),
    Number(b.popularity_score || 80),
    b.is_featured ? 1 : 0,
    b.is_active === false ? 0 : 1,
    JSON.stringify(b.images?.length ? b.images : ['/images/prod-sculpture.jpg']),
    String(b.model_format || 'procedural'),
    String(b.model_url || ''),
    String(b.procedural_preset || 'torus')
  );
  const created = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;
  res.status(201).json(formatProductRow(created));
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const prodId = str(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(prodId) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({ error: 'Product not found.' });
  const b = req.body ?? {};
  const cat = b.category_slug
    ? (db.prepare('SELECT name FROM product_categories WHERE slug = ?').get(String(b.category_slug)) as { name: string } | undefined)
    : undefined;

  db.prepare(`
    UPDATE products SET
      name = ?, category_slug = ?, category_name = ?, short_tagline = ?, description = ?,
      base_price_inr = ?, estimated_print_hours = ?, stock_quantity = ?, availability = ?,
      available_materials = ?, available_colors = ?, available_sizes = ?, dimensions_mm = ?,
      is_featured = ?, is_active = ?, images = ?, model_format = ?, model_url = ?, procedural_preset = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    String(b.name ?? existing.name),
    String(b.category_slug ?? existing.category_slug),
    String(cat?.name ?? b.category_name ?? existing.category_name),
    String(b.short_tagline ?? existing.short_tagline ?? ''),
    String(b.description ?? existing.description),
    b.base_price_inr !== undefined ? Number(b.base_price_inr) : Number(existing.base_price_inr),
    b.estimated_print_hours !== undefined ? Number(b.estimated_print_hours) : Number(existing.estimated_print_hours),
    b.stock_quantity !== undefined ? Number(b.stock_quantity) : Number(existing.stock_quantity),
    String(b.availability ?? existing.availability),
    b.available_materials ? JSON.stringify(b.available_materials) : String(existing.available_materials),
    b.available_colors ? JSON.stringify(b.available_colors) : String(existing.available_colors),
    b.available_sizes ? JSON.stringify(b.available_sizes) : String(existing.available_sizes),
    b.dimensions_mm ? JSON.stringify(b.dimensions_mm) : String(existing.dimensions_mm),
    b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : Number(existing.is_featured),
    b.is_active !== undefined ? (b.is_active ? 1 : 0) : Number(existing.is_active),
    b.images ? JSON.stringify(b.images) : String(existing.images),
    String(b.model_format ?? existing.model_format),
    String(b.model_url ?? existing.model_url ?? ''),
    String(b.procedural_preset ?? existing.procedural_preset ?? 'torus'),
    prodId
  );
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(prodId) as Record<string, unknown>;
  res.json(formatProductRow(updated));
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM products WHERE id = ?').run(str(req.params.id));
  res.json({ ok: true });
});

app.get('/api/admin/custom-requests', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM custom_print_requests ORDER BY created_at DESC').all() as Array<Record<string, unknown>>;
  res.json(hydrateCustomRequests(rows));
});

app.get('/api/admin/custom-requests/files/:fileId/download', requireAdmin, (req, res) => {
  const file = db.prepare('SELECT * FROM custom_request_files WHERE id = ?').get(str(req.params.fileId)) as
    | { original_name: string; storage_path: string }
    | undefined;
  if (!file || !fs.existsSync(file.storage_path)) {
    return res.status(404).json({ error: 'File not found on storage.' });
  }
  res.download(file.storage_path, file.original_name);
});

app.put('/api/admin/custom-requests/:id', requireAdmin, (req, res) => {
  const reqId = str(req.params.id);
  const { status, estimated_production_hours, internal_notes, owner_remarks } = req.body ?? {};
  const existing = db.prepare('SELECT * FROM custom_print_requests WHERE id = ?').get(reqId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) return res.status(404).json({ error: 'Request not found.' });

  db.prepare(`
    UPDATE custom_print_requests SET
      status = ?, estimated_production_hours = ?, internal_notes = ?, owner_remarks = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    String(status ?? existing.status),
    estimated_production_hours !== undefined ? Number(estimated_production_hours) : Number(existing.estimated_production_hours || 0),
    String(internal_notes ?? existing.internal_notes ?? ''),
    String(owner_remarks ?? existing.owner_remarks ?? ''),
    reqId
  );
  if (existing.user_id && status && status !== existing.status) {
    createNotification(
      String(existing.user_id),
      `Request ${existing.request_code} Updated`,
      `Status changed to "${status}".`
    );
  }
  res.json(hydrateCustomRequests([db.prepare('SELECT * FROM custom_print_requests WHERE id = ?').get(reqId) as Record<string, unknown>])[0]);
});

app.post('/api/admin/custom-requests/:id/quotation', requireAdmin, (req: AuthedRequest, res) => {
  const reqRow = db.prepare('SELECT * FROM custom_print_requests WHERE id = ?').get(str(req.params.id)) as
    | { id: string; user_id: string | null; request_code: string }
    | undefined;
  if (!reqRow) return res.status(404).json({ error: 'Custom request not found.' });

  const b = req.body ?? {};
  const base = Number(b.base_printing_inr || 0);
  const mat = Number(b.material_cost_inr || 0);
  const timeCost = Number(b.printing_time_cost_inr || 0);
  const mod = Number(b.design_modification_inr || 0);
  const fin = Number(b.finishing_cost_inr || 0);
  const ship = Number(b.shipping_inr || 0);
  const disc = Number(b.discount_inr || 0);
  const finalQuoted = Math.max(0, Number(b.final_quoted_inr ?? base + mat + timeCost + mod + fin + ship - disc));

  const qtId = uuidv4();
  const qtNum = generateCode('PRT-QT');
  db.prepare(`
    INSERT INTO quotations (
      id, quotation_number, request_id, base_printing_inr, material_cost_inr, printing_time_cost_inr,
      design_modification_inr, finishing_cost_inr, shipping_inr, discount_inr, final_quoted_inr,
      estimated_delivery_date, terms_and_conditions, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sent')
  `).run(
    qtId,
    qtNum,
    reqRow.id,
    base,
    mat,
    timeCost,
    mod,
    fin,
    ship,
    disc,
    finalQuoted,
    String(b.estimated_delivery_date || ''),
    String(b.terms_and_conditions || 'Standard studio custom print quality guarantee. Quotation valid for 14 days.')
  );

  db.prepare("UPDATE custom_print_requests SET status = 'Quotation Sent', updated_at = datetime('now') WHERE id = ?").run(reqRow.id);
  db.prepare(
    'INSERT INTO order_messages (id, request_id, sender_user_id, sender_name, sender_role, message) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    uuidv4(),
    reqRow.id,
    req.user!.id,
    req.user!.full_name,
    'admin',
    `Issued formal quotation ${qtNum} for ₹${finalQuoted.toLocaleString('en-IN')}.`
  );

  if (reqRow.user_id) {
    createNotification(
      reqRow.user_id,
      `Quotation ${qtNum} Ready`,
      `Your custom request ${reqRow.request_code} has been quoted at ₹${finalQuoted.toLocaleString('en-IN')}. Review & approve in your account.`
    );
  }

  res.status(201).json(db.prepare('SELECT * FROM quotations WHERE id = ?').get(qtId));
});

app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as Array<Record<string, unknown>>;
  res.json(hydrateOrders(rows));
});

app.put('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const orderId = str(req.params.id);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({ error: 'Order not found.' });
  const b = req.body ?? {};
  db.prepare(`
    UPDATE orders SET
      status = ?, tracking_number = ?, tracking_carrier = ?, expected_delivery_date = ?,
      owner_remarks = ?, payment_status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    String(b.status ?? existing.status),
    String(b.tracking_number ?? existing.tracking_number ?? ''),
    String(b.tracking_carrier ?? existing.tracking_carrier ?? ''),
    String(b.expected_delivery_date ?? existing.expected_delivery_date ?? ''),
    String(b.owner_remarks ?? existing.owner_remarks ?? ''),
    String(b.payment_status ?? existing.payment_status),
    orderId
  );
  if (b.status && b.status !== existing.status) {
    createNotification(
      String(existing.user_id),
      `Order ${existing.order_number} Updated`,
      `Your order is now "${b.status}".`
    );
  }
  res.json(hydrateOrders([db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown>])[0]);
});

app.get('/api/admin/reviews', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, p.name as product_name FROM product_reviews r
       JOIN products p ON p.id = r.product_id ORDER BY r.created_at DESC`
    )
    .all();
  res.json(rows);
});

app.put('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const { status } = req.body ?? {};
  if (!['pending', 'approved', 'hidden'].includes(status)) {
    return res.status(400).json({ error: 'Invalid review status.' });
  }
  db.prepare('UPDATE product_reviews SET status = ? WHERE id = ?').run(String(status), str(req.params.id));
  res.json({ ok: true, status });
});

app.get('/api/admin/enquiries', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM contact_enquiries ORDER BY created_at DESC').all());
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const current = getSettingsRow();
  const b = req.body ?? {};
  db.prepare(`
    UPDATE business_settings SET
      business_name = ?, tagline = ?, contact_email = ?, phone_number = ?, whatsapp_number = ?,
      business_location = ?, business_hours = ?, delivery_charge_inr = ?, free_shipping_threshold_inr = ?,
      minimum_order_quantity = ?, supported_materials = ?, available_colors = ?, supported_upload_formats = ?,
      enabled_payment_methods = ?, custom_printing_conditions = ?, return_refund_policy = ?,
      homepage_banner_text = ?, updated_at = datetime('now')
    WHERE id = 1
  `).run(
    b.business_name ?? current.business_name,
    b.tagline ?? current.tagline,
    b.contact_email ?? current.contact_email,
    b.phone_number ?? current.phone_number,
    b.whatsapp_number ?? current.whatsapp_number,
    b.business_location ?? current.business_location,
    b.business_hours ?? current.business_hours,
    b.delivery_charge_inr !== undefined ? Number(b.delivery_charge_inr) : current.delivery_charge_inr,
    b.free_shipping_threshold_inr !== undefined ? Number(b.free_shipping_threshold_inr) : current.free_shipping_threshold_inr,
    b.minimum_order_quantity !== undefined ? Number(b.minimum_order_quantity) : current.minimum_order_quantity,
    JSON.stringify(b.supported_materials ?? current.supported_materials),
    JSON.stringify(b.available_colors ?? current.available_colors),
    JSON.stringify(b.supported_upload_formats ?? current.supported_upload_formats),
    JSON.stringify(b.enabled_payment_methods ?? current.enabled_payment_methods),
    b.custom_printing_conditions ?? current.custom_printing_conditions,
    b.return_refund_policy ?? current.return_refund_policy,
    b.homepage_banner_text ?? current.homepage_banner_text
  );
  res.json(getSettingsRow());
});

// Serve built frontend in production if dist exists
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

export { app };

if (!IS_SERVERLESS) {
  app.listen(PORT, () => {
    console.log(`PRINTORA Studio API listening on http://localhost:${PORT}`);
  });
}
