export type MemberRole = "owner" | "manager" | "staff" | "kitchen";
export type DietaryType = "veg" | "non_veg" | "egg" | "vegan";
export type SelectionType = "single" | "multiple";
export type OrderType = "dine_in" | "takeaway" | "delivery";
export type OrderStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "preparing"
  | "ready"
  | "completed"
  | "cancelled";
export type PaymentStatus = "unpaid" | "paid" | "refunded";
export type PaymentMethod =
  | "pay_at_counter"
  | "cash_on_delivery"
  | "cash"
  | "card_counter"
  | "upi_counter";

export interface OpeningHoursDay {
  open: string;
  close: string;
  closed?: boolean;
}

export type OpeningHours = Record<string, OpeningHoursDay>;

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  cover_image_url: string | null;
  phone: string | null;
  email: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string;
  opening_hours: OpeningHours;
  is_open: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface RestaurantMember {
  id: string;
  restaurant_id: string;
  user_id: string;
  role: MemberRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
}

export interface RestaurantSettings {
  id: string;
  restaurant_id: string;
  currency_code: string;
  currency_symbol: string;
  gstin: string | null;
  tax_rate_percent: number;
  service_charge_percent: number;
  delivery_enabled: boolean;
  delivery_charge: number;
  min_delivery_order_amount: number;
  dine_in_enabled: boolean;
  takeaway_enabled: boolean;
  auto_accept_orders: boolean;
  invoice_prefix: string;
  order_prefix: string;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  restaurant_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  restaurant_id: string;
  category_id: string;
  name: string;
  description: string | null;
  base_price: number;
  dietary_type: DietaryType;
  sku: string | null;
  is_available: boolean;
  is_featured: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  id: string;
  restaurant_id: string;
  product_id: string;
  storage_path: string;
  image_url: string;
  alt_text: string | null;
  is_primary: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProductVariant {
  id: string;
  restaurant_id: string;
  product_id: string;
  name: string;
  price_delta: number;
  is_default: boolean;
  is_available: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface ModifierOption {
  id: string;
  restaurant_id: string;
  modifier_group_id: string;
  name: string;
  price_delta: number;
  is_available: boolean;
  is_default: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface ModifierGroup {
  id: string;
  restaurant_id: string;
  name: string;
  description: string | null;
  selection_type: SelectionType;
  is_required: boolean;
  min_selections: number;
  max_selections: number;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  modifier_options?: ModifierOption[];
}

export interface ProductWithDetails extends Product {
  category?: Category;
  product_images: ProductImage[];
  product_variants: ProductVariant[];
  modifier_groups: ModifierGroup[];
}

export interface RestaurantTable {
  id: string;
  restaurant_id: string;
  table_number: string;
  table_code: string;
  capacity: number;
  floor_section: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  restaurant_id: string;
  name: string;
  phone: string;
  email: string | null;
  default_address: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItemModifier {
  id: string;
  restaurant_id: string;
  order_item_id: string;
  modifier_group_id: string | null;
  modifier_option_id: string | null;
  group_name_snapshot: string;
  option_name_snapshot: string;
  price_delta_snapshot: number;
}

export interface OrderItem {
  id: string;
  restaurant_id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name_snapshot: string;
  variant_name_snapshot: string | null;
  base_price_snapshot: number;
  variant_price_snapshot: number;
  modifiers_total_snapshot: number;
  unit_price: number;
  quantity: number;
  line_total: number;
  special_instructions: string | null;
  order_item_modifiers?: OrderItemModifier[];
}

export interface Order {
  id: string;
  restaurant_id: string;
  customer_id: string | null;
  table_id: string | null;
  order_number: string;
  idempotency_key: string | null;
  order_type: OrderType;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  delivery_address: string | null;
  table_number_snapshot: string | null;
  special_instructions: string | null;
  subtotal: number;
  tax_amount: number;
  service_charge_amount: number;
  delivery_charge_amount: number;
  discount_amount: number;
  grand_total: number;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderStatusHistory {
  id: string;
  restaurant_id: string;
  order_id: string;
  from_status: string | null;
  to_status: OrderStatus;
  changed_by: string | null;
  note: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  restaurant_id: string;
  order_id: string;
  amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  provider: string;
  transaction_reference: string | null;
  notes: string | null;
  recorded_by: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  restaurant_id: string;
  order_id: string;
  invoice_number: string;
  gstin_snapshot: string | null;
  restaurant_name_snapshot: string;
  restaurant_address_snapshot: string | null;
  customer_name_snapshot: string;
  customer_phone_snapshot: string | null;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  service_charge_amount: number;
  delivery_charge_amount: number;
  discount_amount: number;
  grand_total: number;
  issued_at: string;
  created_at: string;
}

export interface OrderWithDetails extends Order {
  order_items: OrderItem[];
  order_status_history?: OrderStatusHistory[];
  payments?: Payment[];
  invoices?: Invoice | null;
}

export interface CartModifierSelection {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  priceDelta: number;
}

export interface CartItem {
  cartItemKey: string;
  productId: string;
  productName: string;
  imageUrl: string | null;
  basePrice: number;
  variantId: string | null;
  variantName: string | null;
  variantPriceDelta: number;
  modifiers: CartModifierSelection[];
  quantity: number;
  specialInstructions: string;
  unitPrice: number;
}
