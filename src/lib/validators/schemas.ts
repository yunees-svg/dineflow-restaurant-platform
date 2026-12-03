import { z } from "zod";

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(100),
  description: z.string().trim().max(500).optional().nullable(),
  image_url: z.string().url().optional().nullable().or(z.literal("")),
  display_order: z.coerce.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
});

export const productSchema = z.object({
  category_id: z.string().uuid("Select a valid category"),
  name: z.string().trim().min(1, "Product name is required").max(150),
  description: z.string().trim().max(1000).optional().nullable(),
  base_price: z.coerce.number().min(0, "Price cannot be negative"),
  dietary_type: z.enum(["veg", "non_veg", "egg", "vegan"]).default("veg"),
  sku: z.string().trim().max(64).optional().nullable(),
  is_available: z.boolean().default(true),
  is_featured: z.boolean().default(false),
  display_order: z.coerce.number().int().min(0).default(0),
});

export const variantSchema = z.object({
  product_id: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  price_delta: z.coerce.number().default(0),
  is_default: z.boolean().default(false),
  is_available: z.boolean().default(true),
  display_order: z.coerce.number().int().min(0).default(0),
});

export const modifierGroupSchema = z
  .object({
    name: z.string().trim().min(1, "Group name is required").max(100),
    description: z.string().trim().max(300).optional().nullable(),
    selection_type: z.enum(["single", "multiple"]),
    is_required: z.boolean().default(false),
    min_selections: z.coerce.number().int().min(0).default(0),
    max_selections: z.coerce.number().int().min(1).default(1),
    display_order: z.coerce.number().int().min(0).default(0),
    is_active: z.boolean().default(true),
  })
  .refine((data) => data.min_selections <= data.max_selections, {
    message: "Minimum selections cannot exceed maximum selections",
    path: ["min_selections"],
  });

export const modifierOptionSchema = z.object({
  modifier_group_id: z.string().uuid(),
  name: z.string().trim().min(1, "Option name is required").max(100),
  price_delta: z.coerce.number().min(0).default(0),
  is_available: z.boolean().default(true),
  is_default: z.boolean().default(false),
  display_order: z.coerce.number().int().min(0).default(0),
});

export const tableSchema = z.object({
  table_number: z.string().trim().min(1, "Table number is required").max(30),
  capacity: z.coerce.number().int().min(1).max(50).default(4),
  floor_section: z.string().trim().max(60).optional().nullable(),
  is_active: z.boolean().default(true),
});

export const createOrderSchema = z
  .object({
    restaurant_id: z.string().uuid(),
    idempotency_key: z.string().min(8).max(128).optional(),
    order_type: z.enum(["dine_in", "takeaway", "delivery"]),
    payment_method: z.enum(["pay_at_counter", "cash_on_delivery"]),
    table_id: z.string().uuid().optional().nullable(),
    table_code: z.string().optional().nullable(),
    customer_name: z.string().trim().min(2, "Name is required").max(100),
    customer_phone: z
      .string()
      .trim()
      .min(7, "Valid phone number is required")
      .max(20),
    customer_email: z
      .string()
      .trim()
      .email("Invalid email")
      .optional()
      .nullable()
      .or(z.literal("")),
    delivery_address: z.string().trim().max(500).optional().nullable(),
    special_instructions: z.string().trim().max(500).optional().nullable(),
    items: z
      .array(
        z.object({
          product_id: z.string().uuid(),
          variant_id: z.string().uuid().optional().nullable(),
          modifier_option_ids: z.array(z.string().uuid()).default([]),
          quantity: z.coerce.number().int().min(1).max(100),
          special_instructions: z.string().trim().max(300).optional().nullable(),
        })
      )
      .min(1, "Cart cannot be empty"),
  })
  .superRefine((data, ctx) => {
    if (data.order_type === "dine_in" && !data.table_id && !data.table_code) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Table is required for dine-in orders",
        path: ["table_id"],
      });
    }
    if (
      data.order_type === "delivery" &&
      (!data.delivery_address || data.delivery_address.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Delivery address is required for delivery orders",
        path: ["delivery_address"],
      });
    }
    if (
      data.payment_method === "cash_on_delivery" &&
      data.order_type !== "delivery"
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cash on Delivery is only valid for delivery orders",
        path: ["payment_method"],
      });
    }
  });

export const orderStatusUpdateSchema = z.object({
  status: z.enum([
    "pending",
    "accepted",
    "rejected",
    "preparing",
    "ready",
    "completed",
    "cancelled",
  ]),
  note: z.string().trim().max(300).optional().nullable(),
  rejection_reason: z.string().trim().max(300).optional().nullable(),
});

export const paymentRecordSchema = z.object({
  order_id: z.string().uuid(),
  amount: z.coerce.number().min(0),
  payment_method: z.enum([
    "pay_at_counter",
    "cash_on_delivery",
    "cash",
    "card_counter",
    "upi_counter",
  ]),
  payment_status: z.enum(["unpaid", "paid", "refunded"]),
  transaction_reference: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const restaurantSettingsUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional().nullable(),
  logo_url: z.string().url().optional().nullable().or(z.literal("")),
  cover_image_url: z.string().url().optional().nullable().or(z.literal("")),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().optional().nullable().or(z.literal("")),
  address_line1: z.string().trim().max(200).optional().nullable(),
  address_line2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  postal_code: z.string().trim().max(20).optional().nullable(),
  country: z.string().trim().max(80).default("India"),
  is_open: z.boolean().default(true),
  opening_hours: z.record(
    z.string(),
    z.object({
      open: z.string(),
      close: z.string(),
      closed: z.boolean().optional(),
    })
  ),
  currency_code: z.string().trim().min(3).max(5).default("INR"),
  currency_symbol: z.string().trim().min(1).max(5).default("₹"),
  gstin: z.string().trim().max(30).optional().nullable(),
  tax_rate_percent: z.coerce.number().min(0).max(100).default(5),
  service_charge_percent: z.coerce.number().min(0).max(100).default(0),
  delivery_enabled: z.boolean().default(true),
  delivery_charge: z.coerce.number().min(0).default(0),
  min_delivery_order_amount: z.coerce.number().min(0).default(0),
  dine_in_enabled: z.boolean().default(true),
  takeaway_enabled: z.boolean().default(true),
  auto_accept_orders: z.boolean().default(false),
  invoice_prefix: z.string().trim().min(1).max(10).default("INV"),
  order_prefix: z.string().trim().min(1).max(10).default("ORD"),
});
