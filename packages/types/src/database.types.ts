/**
 * Supabase schema types for the techPlus E-Store database.
 *
 * This file mirrors the SQL schema that already exists in Supabase and is the
 * single source of truth for database shapes across the web app, the admin app
 * and the Express server. Regenerate it with:
 *
 *   npx supabase gen types typescript --project-id <ref> --schema public
 *
 * Keep the hand-written enums below in sync with the CHECK constraints in
 * `supabase/schema.sql`.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type ProductType = 'physical' | 'digital';
export type OrderProductType = 'physical' | 'digital' | 'mixed';
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'completed';
export type PaymentMethod = 'card' | 'cash';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type DigitalDeliveryType = 'key' | 'code' | 'credit' | 'download';
export type DigitalKeyStatus = 'available' | 'reserved' | 'sold' | 'disabled';
export type ThemePreference = 'light' | 'dark' | 'system';
export type AdminRole = 'admin' | 'super_admin';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          email: string | null;
          phone: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          email?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          email?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          image_url: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          image_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          image_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          category_id: string;
          name: string;
          slug: string;
          short_description: string | null;
          description: string | null;
          price: number;
          currency: string;
          product_type: ProductType;
          stock_quantity: number;
          brand: string | null;
          sku: string;
          is_active: boolean;
          is_featured: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          category_id: string;
          name: string;
          slug: string;
          short_description?: string | null;
          description?: string | null;
          price: number;
          currency?: string;
          product_type: ProductType;
          stock_quantity?: number;
          brand?: string | null;
          sku: string;
          is_active?: boolean;
          is_featured?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string;
          name?: string;
          slug?: string;
          short_description?: string | null;
          description?: string | null;
          price?: number;
          currency?: string;
          product_type?: ProductType;
          stock_quantity?: number;
          brand?: string | null;
          sku?: string;
          is_active?: boolean;
          is_featured?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'products_category_id_fkey';
            columns: ['category_id'];
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          image_url: string;
          alt_text: string | null;
          display_order: number;
          is_primary: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          image_url: string;
          alt_text?: string | null;
          display_order?: number;
          is_primary?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          image_url?: string;
          alt_text?: string | null;
          display_order?: number;
          is_primary?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'product_images_product_id_fkey';
            columns: ['product_id'];
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      digital_products: {
        Row: {
          product_id: string;
          delivery_type: DigitalDeliveryType;
          instructions: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          product_id: string;
          delivery_type: DigitalDeliveryType;
          instructions?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          product_id?: string;
          delivery_type?: DigitalDeliveryType;
          instructions?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'digital_products_product_id_fkey';
            columns: ['product_id'];
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      digital_product_keys: {
        Row: {
          id: string;
          product_id: string;
          code: string;
          status: DigitalKeyStatus;
          order_id: string | null;
          sold_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          code: string;
          status?: DigitalKeyStatus;
          order_id?: string | null;
          sold_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          code?: string;
          status?: DigitalKeyStatus;
          order_id?: string | null;
          sold_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'digital_product_keys_product_id_fkey';
            columns: ['product_id'];
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'digital_product_keys_order_id_fkey';
            columns: ['order_id'];
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
        ];
      };
      addresses: {
        Row: {
          id: string;
          user_id: string;
          full_name: string;
          phone: string;
          country: string;
          city: string;
          district: string | null;
          street: string;
          building: string | null;
          postal_code: string | null;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          full_name: string;
          phone: string;
          country: string;
          city: string;
          district?: string | null;
          street: string;
          building?: string | null;
          postal_code?: string | null;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          full_name?: string;
          phone?: string;
          country?: string;
          city?: string;
          district?: string | null;
          street?: string;
          building?: string | null;
          postal_code?: string | null;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'addresses_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      cart_items: {
        Row: {
          id: string;
          user_id: string;
          product_id: string;
          quantity: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          quantity?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          quantity?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'cart_items_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'cart_items_product_id_fkey';
            columns: ['product_id'];
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      orders: {
        Row: {
          id: string;
          user_id: string;
          status: OrderStatus;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          subtotal: number;
          delivery_fee: number;
          total: number;
          product_type: OrderProductType;
          shipping_name: string | null;
          shipping_phone: string | null;
          shipping_country: string | null;
          shipping_city: string | null;
          shipping_district: string | null;
          shipping_street: string | null;
          shipping_building: string | null;
          shipping_postal_code: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: OrderStatus;
          payment_method: PaymentMethod;
          payment_status?: PaymentStatus;
          subtotal: number;
          delivery_fee: number;
          total: number;
          product_type: OrderProductType;
          shipping_name?: string | null;
          shipping_phone?: string | null;
          shipping_country?: string | null;
          shipping_city?: string | null;
          shipping_district?: string | null;
          shipping_street?: string | null;
          shipping_building?: string | null;
          shipping_postal_code?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: OrderStatus;
          payment_method?: PaymentMethod;
          payment_status?: PaymentStatus;
          subtotal?: number;
          delivery_fee?: number;
          total?: number;
          product_type?: OrderProductType;
          shipping_name?: string | null;
          shipping_phone?: string | null;
          shipping_country?: string | null;
          shipping_city?: string | null;
          shipping_district?: string | null;
          shipping_street?: string | null;
          shipping_building?: string | null;
          shipping_postal_code?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'orders_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string | null;
          product_name: string;
          product_sku: string | null;
          unit_price: number;
          quantity: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          product_id?: string | null;
          product_name: string;
          product_sku?: string | null;
          unit_price: number;
          quantity: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          product_id?: string | null;
          product_name?: string;
          product_sku?: string | null;
          unit_price?: number;
          quantity?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'order_items_order_id_fkey';
            columns: ['order_id'];
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'order_items_product_id_fkey';
            columns: ['product_id'];
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          order_id: string;
          payment_method: PaymentMethod;
          transaction_id: string | null;
          amount: number;
          currency: string;
          status: PaymentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          payment_method: PaymentMethod;
          transaction_id?: string | null;
          amount: number;
          currency?: string;
          status?: PaymentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          payment_method?: PaymentMethod;
          transaction_id?: string | null;
          amount?: number;
          currency?: string;
          status?: PaymentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payments_order_id_fkey';
            columns: ['order_id'];
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
        ];
      };
      user_settings: {
        Row: {
          user_id: string;
          notifications: boolean;
          theme: ThemePreference;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          notifications?: boolean;
          theme?: ThemePreference;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          notifications?: boolean;
          theme?: ThemePreference;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_settings_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      admin_users: {
        Row: {
          user_id: string;
          role: AdminRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          role?: AdminRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          role?: AdminRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'admin_users_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      admin_actions: {
        Row: {
          id: string;
          admin_user_id: string;
          action: string;
          target_type: string | null;
          target_id: string | null;
          details: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id: string;
          action: string;
          target_type?: string | null;
          target_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_user_id?: string;
          action?: string;
          target_type?: string | null;
          target_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'admin_actions_admin_user_id_fkey';
            columns: ['admin_user_id'];
            referencedRelation: 'admin_users';
            referencedColumns: ['user_id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    /**
     * SECURITY DEFINER routines defined in `supabase/migrations/0002_functions.sql`.
     * These are the only way a client can write an order, move stock or touch a
     * digital key — the underlying tables are closed to direct writes.
     */
    Functions: {
      create_order: {
        Args: {
          p_payment_method: string;
          p_address_id?: string | null;
          p_shipping?: Json | null;
          p_save_address?: boolean | null;
          p_direct?: Json | null;
        };
        Returns: string;
      };
      cancel_order: {
        Args: { p_order_id: string };
        Returns: undefined;
      };
      admin_update_order: {
        Args: {
          p_order_id: string;
          p_status?: string | null;
          p_payment_status?: string | null;
          p_transaction_id?: string | null;
          p_note?: string | null;
        };
        Returns: undefined;
      };
      admin_add_digital_keys: {
        Args: { p_product_id: string; p_codes: string[] };
        Returns: { added: number; skipped: number };
      };
      admin_set_key_status: {
        Args: { p_key_id: string; p_status: string };
        Returns: undefined;
      };
      admin_delete_product: {
        Args: { p_product_id: string };
        Returns: undefined;
      };
      admin_delete_category: {
        Args: { p_category_id: string };
        Returns: undefined;
      };
      sync_digital_stock: {
        Args: { p_product_id: string };
        Returns: number;
      };
      catalog_facets: {
        Args: Record<string, never>;
        Returns: { brands: string[]; price_range: { min: number; max: number } };
      };
      is_admin: {
        Args: { uid?: string | null };
        Returns: boolean;
      };
      is_super_admin: {
        Args: { uid?: string | null };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

type PublicSchema = Database['public'];

export type TableName = keyof PublicSchema['Tables'];
export type Tables<T extends TableName> = PublicSchema['Tables'][T]['Row'];
export type TablesInsert<T extends TableName> = PublicSchema['Tables'][T]['Insert'];
export type TablesUpdate<T extends TableName> = PublicSchema['Tables'][T]['Update'];
