import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { CartSummary, ProductWithRelations } from '@estore/types';
import { DEFAULT_CURRENCY } from '@estore/types';
import { getErrorMessage } from '@estore/utils';
import { useToast } from '@estore/ui';
import { cartService } from '../services';
import { useAuth } from './AuthProvider';

const EMPTY_CART: CartSummary = {
  items: [],
  totals: {
    subtotal: 0,
    delivery_fee: 0,
    total: 0,
    currency: DEFAULT_CURRENCY,
    item_count: 0,
    product_type: null,
    has_physical: false,
    has_digital: false,
  },
  has_blocking_issues: false,
};

interface CartContextValue {
  cart: CartSummary;
  loading: boolean;
  error: string | null;
  mutating: boolean;
  /** The product that was just added — drives the confirmation dialog. */
  lastAdded: ProductWithRelations | null;
  clearLastAdded: () => void;
  refresh: () => Promise<void>;
  add: (product: ProductWithRelations, quantity?: number) => Promise<boolean>;
  update: (itemId: string, quantity: number) => Promise<void>;
  remove: (itemId: string) => Promise<void>;
  clear: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

/**
 * Cart state is a thin cache over the server's cart. Every mutation returns the
 * authoritative cart, so the UI can never drift from what the database holds.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  const toast = useToast();
  const [cart, setCart] = useState<CartSummary>(EMPTY_CART);
  const [loading, setLoading] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAdded, setLastAdded] = useState<ProductWithRelations | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setCart(EMPTY_CART);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setCart(await cartService.get());
    } catch (caught) {
      setError(getErrorMessage(caught, 'We could not load your cart.'));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (initializing) return;
    void refresh();
  }, [initializing, refresh]);

  const add = useCallback(
    async (product: ProductWithRelations, quantity = 1) => {
      if (!user) {
        toast.info('Sign in to add items', 'Your cart is saved to your account.');
        return false;
      }
      setMutating(true);
      try {
        setCart(await cartService.add(product.id, quantity));
        setLastAdded(product);
        return true;
      } catch (caught) {
        toast.error('Could not add to cart', getErrorMessage(caught));
        return false;
      } finally {
        setMutating(false);
      }
    },
    [user, toast],
  );

  const update = useCallback(
    async (itemId: string, quantity: number) => {
      setMutating(true);
      try {
        setCart(await cartService.update(itemId, quantity));
      } catch (caught) {
        toast.error('Could not update quantity', getErrorMessage(caught));
        await refresh();
      } finally {
        setMutating(false);
      }
    },
    [toast, refresh],
  );

  const remove = useCallback(
    async (itemId: string) => {
      setMutating(true);
      try {
        setCart(await cartService.remove(itemId));
      } catch (caught) {
        toast.error('Could not remove that item', getErrorMessage(caught));
      } finally {
        setMutating(false);
      }
    },
    [toast],
  );

  const clear = useCallback(async () => {
    setMutating(true);
    try {
      setCart(await cartService.clear());
    } catch (caught) {
      toast.error('Could not empty your cart', getErrorMessage(caught));
    } finally {
      setMutating(false);
    }
  }, [toast]);

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      loading,
      error,
      mutating,
      lastAdded,
      clearLastAdded: () => setLastAdded(null),
      refresh,
      add,
      update,
      remove,
      clear,
    }),
    [cart, loading, error, mutating, lastAdded, refresh, add, update, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside a <CartProvider>');
  return context;
}
