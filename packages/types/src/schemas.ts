import { z } from 'zod';
import { MAX_CART_QUANTITY } from './constants';

/* ------------------------------------------------------------------ */
/* primitives                                                          */
/* ------------------------------------------------------------------ */

export const uuidSchema = z.uuid({ message: 'Must be a valid identifier' });

export const emailSchema = z
  .string()
  .trim()
  .min(1, { message: 'Email is required' })
  .max(320, { message: 'Email is too long' })
  .pipe(z.email({ message: 'Enter a valid email address' }));

export const passwordSchema = z
  .string()
  .min(8, { message: 'Password must be at least 8 characters' })
  .max(72, { message: 'Password must be 72 characters or fewer' })
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), {
    message: 'Password must contain at least one letter and one number',
  });

export const phoneSchema = z
  .string()
  .trim()
  .min(7, { message: 'Enter a valid phone number' })
  .max(20, { message: 'Enter a valid phone number' })
  .regex(/^[+]?[\d\s()-]{7,20}$/, { message: 'Enter a valid phone number' });

export const slugSchema = z
  .string()
  .trim()
  .min(1, { message: 'Slug is required' })
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Use lowercase letters, numbers and single hyphens',
  });

export const priceSchema = z.coerce
  .number({ message: 'Enter a valid price' })
  .min(0, { message: 'Price cannot be negative' })
  .max(9_999_999, { message: 'Price is too large' })
  .refine((value) => Number.isFinite(value), { message: 'Enter a valid price' });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value === '' ? undefined : value));

/* ------------------------------------------------------------------ */
/* auth + account                                                      */
/* ------------------------------------------------------------------ */

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { message: 'Password is required' }),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const signUpSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, { message: 'Enter your full name' })
    .max(120, { message: 'Name is too long' }),
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema.optional().or(z.literal('')),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2, { message: 'Enter your full name' }).max(120),
  phone: phoneSchema.optional().or(z.literal('')),
  avatar_url: z.string().trim().max(2048).optional().or(z.literal('')),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const userSettingsSchema = z.object({
  notifications: z.boolean(),
  theme: z.enum(['light', 'dark', 'system']),
});
export type UserSettingsInput = z.infer<typeof userSettingsSchema>;

/* ------------------------------------------------------------------ */
/* addresses                                                           */
/* ------------------------------------------------------------------ */

export const addressSchema = z.object({
  full_name: z.string().trim().min(2, { message: 'Recipient name is required' }).max(120),
  phone: phoneSchema,
  country: z.string().trim().min(2, { message: 'Country is required' }).max(80),
  city: z.string().trim().min(1, { message: 'City is required' }).max(80),
  district: optionalText(80),
  street: z.string().trim().min(1, { message: 'Street is required' }).max(160),
  building: optionalText(60),
  postal_code: optionalText(20),
  is_default: z.boolean().optional(),
});
export type AddressInput = z.infer<typeof addressSchema>;

/* ------------------------------------------------------------------ */
/* cart                                                                */
/* ------------------------------------------------------------------ */

export const cartAddSchema = z.object({
  product_id: uuidSchema,
  quantity: z.coerce
    .number()
    .int({ message: 'Quantity must be a whole number' })
    .min(1, { message: 'Quantity must be at least 1' })
    .max(MAX_CART_QUANTITY, { message: `Quantity cannot exceed ${MAX_CART_QUANTITY}` })
    .default(1),
});
export type CartAddInput = z.infer<typeof cartAddSchema>;

export const cartUpdateSchema = z.object({
  quantity: z.coerce
    .number()
    .int({ message: 'Quantity must be a whole number' })
    .min(0, { message: 'Quantity cannot be negative' })
    .max(MAX_CART_QUANTITY, { message: `Quantity cannot exceed ${MAX_CART_QUANTITY}` }),
});
export type CartUpdateInput = z.infer<typeof cartUpdateSchema>;

/* ------------------------------------------------------------------ */
/* checkout                                                            */
/* ------------------------------------------------------------------ */

export const checkoutSchema = z
  .object({
    payment_method: z.enum(['card', 'cash']),
    /** Existing saved address. Mutually exclusive with `shipping_address`. */
    address_id: uuidSchema.optional(),
    shipping_address: addressSchema.omit({ is_default: true }).optional(),
    save_address: z.boolean().optional(),
    /** Buy Now: check out a single product instead of the stored cart. */
    direct: z
      .object({
        product_id: uuidSchema,
        quantity: z.coerce.number().int().min(1).max(MAX_CART_QUANTITY).default(1),
      })
      .optional(),
  })
  .refine((value) => !(value.address_id && value.shipping_address), {
    message: 'Choose either a saved address or a new address, not both',
    path: ['address_id'],
  });
export type CheckoutInput = z.infer<typeof checkoutSchema>;

/* ------------------------------------------------------------------ */
/* catalog queries                                                     */
/* ------------------------------------------------------------------ */

const csv = z
  .string()
  .optional()
  .transform((value) =>
    value
      ? value
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean)
      : undefined,
  );

export const productQuerySchema = z.object({
  q: z.string().trim().max(160).optional(),
  category: z.string().trim().max(120).optional(),
  categories: csv,
  brand: z.string().trim().max(120).optional(),
  brands: csv,
  type: z.enum(['physical', 'digital']).optional(),
  min_price: z.coerce.number().min(0).optional(),
  max_price: z.coerce.number().min(0).optional(),
  in_stock: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  featured: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'name_asc', 'name_desc']).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  page_size: z.coerce.number().int().min(1).max(60).optional().default(24),
});
export type ProductQueryInput = z.infer<typeof productQuerySchema>;

/* ------------------------------------------------------------------ */
/* admin: products                                                     */
/* ------------------------------------------------------------------ */

export const productCreateSchema = z.object({
  category_id: uuidSchema,
  name: z.string().trim().min(2, { message: 'Product name is required' }).max(160),
  slug: slugSchema.optional(),
  short_description: optionalText(200),
  description: optionalText(8000),
  price: priceSchema,
  currency: z.string().trim().length(3).optional(),
  product_type: z.enum(['physical', 'digital']),
  stock_quantity: z.coerce.number().int().min(0, { message: 'Stock cannot be negative' }).max(1_000_000),
  brand: optionalText(120),
  sku: z
    .string()
    .trim()
    .min(2, { message: 'SKU is required' })
    .max(64)
    .regex(/^[A-Za-z0-9._-]+$/, { message: 'SKU may contain letters, numbers, dot, dash, underscore' }),
  is_active: z.boolean().optional(),
  is_featured: z.boolean().optional(),
  digital: z
    .object({
      delivery_type: z.enum(['key', 'code', 'credit', 'download']),
      instructions: optionalText(4000),
    })
    .optional(),
});
export type ProductCreateInput = z.infer<typeof productCreateSchema>;

export const productUpdateSchema = productCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Nothing to update' },
);
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;

export const productImageSchema = z.object({
  image_url: z.string().trim().min(1, { message: 'Image URL is required' }).max(2048),
  alt_text: optionalText(200),
  display_order: z.coerce.number().int().min(0).max(100).optional(),
  is_primary: z.boolean().optional(),
});
export type ProductImageInput = z.infer<typeof productImageSchema>;

/* ------------------------------------------------------------------ */
/* admin: categories                                                   */
/* ------------------------------------------------------------------ */

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2, { message: 'Category name is required' }).max(80),
  slug: slugSchema.optional(),
  description: optionalText(1000),
  image_url: optionalText(2048),
  is_active: z.boolean().optional(),
});
export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;

export const categoryUpdateSchema = categoryCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Nothing to update' },
);
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;

/* ------------------------------------------------------------------ */
/* admin: digital products + keys                                      */
/* ------------------------------------------------------------------ */

export const digitalProductSchema = z.object({
  delivery_type: z.enum(['key', 'code', 'credit', 'download']),
  instructions: optionalText(4000),
});
export type DigitalProductInput = z.infer<typeof digitalProductSchema>;

export const digitalKeysCreateSchema = z.object({
  product_id: uuidSchema,
  codes: z
    .array(z.string().trim().min(4, { message: 'Codes must be at least 4 characters' }).max(200))
    .min(1, { message: 'Add at least one code' })
    .max(500, { message: 'Add at most 500 codes at a time' }),
});
export type DigitalKeysCreateInput = z.infer<typeof digitalKeysCreateSchema>;

export const digitalKeyStatusSchema = z.object({
  status: z.enum(['available', 'disabled'] as const),
});
export type DigitalKeyStatusInput = z.infer<typeof digitalKeyStatusSchema>;

/* ------------------------------------------------------------------ */
/* admin: orders                                                       */
/* ------------------------------------------------------------------ */

export const orderStatusUpdateSchema = z
  .object({
    status: z.enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'completed']).optional(),
    payment_status: z.enum(['pending', 'paid', 'failed', 'refunded']).optional(),
    transaction_id: optionalText(120),
    note: optionalText(500),
  })
  .refine((value) => Boolean(value.status || value.payment_status), {
    message: 'Provide a new order status or payment status',
    path: ['status'],
  });
export type OrderStatusUpdateInput = z.infer<typeof orderStatusUpdateSchema>;

export const adminUserSchema = z.object({
  user_id: uuidSchema,
  role: z.enum(['admin', 'super_admin']),
});
export type AdminUserInput = z.infer<typeof adminUserSchema>;

/* ------------------------------------------------------------------ */
/* support                                                             */
/* ------------------------------------------------------------------ */

export const contactSchema = z.object({
  name: z.string().trim().min(2, { message: 'Your name is required' }).max(120),
  email: emailSchema,
  subject: z.string().trim().min(3, { message: 'Add a short subject' }).max(160),
  message: z.string().trim().min(10, { message: 'Tell us a bit more (10+ characters)' }).max(4000),
});
export type ContactInput = z.infer<typeof contactSchema>;

export const chatMessageSchema = z.object({
  message: z.string().trim().min(1, { message: 'Type a message' }).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant'] as const),
        content: z.string().max(4000),
      }),
    )
    .max(20)
    .optional(),
});
export type ChatMessageInput = z.infer<typeof chatMessageSchema>;

/**
 * Flattens a ZodError into `{ field: message }` for form rendering.
 * Works with both nested and top-level issues.
 */
export function formatZodErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join('.') : '_';
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
