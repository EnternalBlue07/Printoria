export interface User {
  id: string;
  email: string;
  role: 'customer' | 'admin';
  full_name: string;
  phone?: string;
  created_at?: string;
}

export interface Address {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  is_read: number;
  created_at: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  display_order: number;
}

export interface MaterialSpec {
  id: string;
  code: string;
  name: string;
  description: string;
  price_multiplier: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category_slug: string;
  category_name: string;
  short_tagline: string;
  description: string;
  base_price_inr: number;
  estimated_print_hours: number;
  stock_quantity: number;
  availability: 'in_stock' | 'made_to_order' | 'out_of_stock';
  available_materials: string[];
  available_colors: string[];
  available_sizes: string[];
  dimensions_mm: { height: number; width: number; length: number };
  popularity_score: number;
  is_featured: boolean;
  is_active: boolean;
  images: string[];
  model_format: string;
  model_url: string;
  procedural_preset: string;
  review_count?: number;
  avg_rating?: number;
  created_at?: string;
}

export interface Review {
  id: string;
  product_id?: string;
  product_name?: string;
  author_name: string;
  rating: number;
  title?: string;
  comment: string;
  photo_urls: string[];
  status?: 'pending' | 'approved' | 'hidden';
  created_at: string;
}

export interface CartItem {
  key: string;
  product: Product;
  selected_material: string;
  selected_color: string;
  selected_size: string;
  custom_dimensions: string;
  quantity: number;
  unit_price_inr: number;
}

export interface OrderItem {
  id: string;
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
}

export interface OrderMessage {
  id: string;
  sender_name: string;
  sender_role: 'customer' | 'admin' | 'system';
  message: string;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: string;
  subtotal_inr: number;
  shipping_inr: number;
  discount_inr: number;
  total_inr: number;
  payment_method: string;
  payment_status: string;
  shipping_address: Record<string, string>;
  delivery_preference: string;
  order_notes: string;
  tracking_number: string;
  tracking_carrier: string;
  expected_delivery_date: string;
  owner_remarks: string;
  created_at: string;
  items: OrderItem[];
  messages: OrderMessage[];
}

export interface CustomRequestFile {
  id: string;
  file_kind: 'model' | 'reference_image';
  original_name: string;
  file_size_bytes: number;
  file_extension: string;
}

export interface Quotation {
  id: string;
  quotation_number: string;
  request_id: string;
  base_printing_inr: number;
  material_cost_inr: number;
  printing_time_cost_inr: number;
  design_modification_inr: number;
  finishing_cost_inr: number;
  shipping_inr: number;
  discount_inr: number;
  final_quoted_inr: number;
  estimated_delivery_date: string;
  terms_and_conditions: string;
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired';
  customer_decision_note?: string;
  created_at: string;
}

export interface CustomPrintRequest {
  id: string;
  request_code: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  delivery_address: string;
  preferred_delivery_date: string;
  material: string;
  preferred_color: string;
  quantity: number;
  height_mm: number;
  width_mm: number;
  length_mm: number;
  wall_thickness_mm: number;
  layer_height_mm: number;
  print_quality: string;
  infill_percent: number;
  surface_finish: string;
  special_requirements: string;
  selected_conditions: string[];
  description: string;
  additional_notes: string;
  status: string;
  estimated_production_hours: number;
  internal_notes?: string;
  owner_remarks: string;
  created_at: string;
  files: CustomRequestFile[];
  quotation: Quotation | null;
  messages: OrderMessage[];
}

export interface BusinessSettings {
  business_name: string;
  tagline: string;
  contact_email: string;
  phone_number: string;
  whatsapp_number: string;
  business_location: string;
  business_hours: string;
  delivery_charge_inr: number;
  free_shipping_threshold_inr: number;
  minimum_order_quantity: number;
  supported_materials: string[];
  available_colors: string[];
  supported_upload_formats: string[];
  enabled_payment_methods: Record<string, boolean>;
  custom_printing_conditions: string;
  return_refund_policy: string;
  homepage_banner_text: string;
  razorpay_configured: boolean;
  supabase_configured: boolean;
}
