import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingBlock,
  SmartImage,
} from '@estore/ui';
import { DELIVERY_FEE_SAR } from '@estore/types';
import { formatCurrency } from '@estore/utils';
import { usePageMeta } from '../hooks/usePageMeta';
import { useCart } from '../store/CartProvider';
import { useAuth } from '../store/AuthProvider';
import { PageHeader } from '../components/common/PageHeader';
import { primaryImage, productHref } from '../lib/product';

export function CartPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cart, loading, error, mutating, update, remove, clear, refresh } = useCart();

  usePageMeta('Your cart — techPlus', 'Review your items, delivery fee and total before checkout.');

  if (!user) {
    return (
      <div className="page page--narrow">
        <PageHeader eyebrow="Cart" title="Your cart" />
        <EmptyState
          title="Sign in to see your cart"
          message="Your cart is stored with your account, so it follows you between devices."
          icon={<ShoppingBag size={22} aria-hidden="true" />}
          action={
            <Button variant="primary" onClick={() => navigate('/auth', { state: { from: '/cart' } })}>
              Sign in
            </Button>
          }
        />
      </div>
    );
  }

  if (loading && cart.items.length === 0) {
    return (
      <div className="page">
        <LoadingBlock label="Loading your cart…" />
      </div>
    );
  }

  if (error && cart.items.length === 0) {
    return (
      <div className="page">
        <ErrorState message={error} onRetry={() => void refresh()} />
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="page page--narrow">
        <PageHeader eyebrow="Cart" title="Your cart" />
        <EmptyState
          title="Nothing in your cart yet"
          message="Browse the catalogue and add hardware or digital codes — they will appear here."
          icon={<ShoppingBag size={22} aria-hidden="true" />}
          action={
            <Button variant="primary" onClick={() => navigate('/explore')}>
              Explore the store
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="page page--wide">
      <PageHeader
        eyebrow="Cart"
        title="Your cart"
        lede={`${cart.totals.item_count} item${cart.totals.item_count === 1 ? '' : 's'} ready to check out.`}
        actions={
          <Button variant="ghost" onClick={() => void clear()} disabled={mutating} leftIcon={<Trash2 size={15} />}>
            Empty cart
          </Button>
        }
      />

      {cart.has_blocking_issues ? (
        <p className="notice notice--warning" role="alert">
          <AlertTriangle size={16} className="notice__icon" aria-hidden="true" />
          <span>
            Some items need attention before you can check out. Adjust the quantities highlighted
            below, or remove those lines.
          </span>
        </p>
      ) : null}

      <div className="cart-layout">
        <ul className="cart-lines">
          {cart.items.map((line) => {
            const image = primaryImage(line.product);
            const max = Math.max(line.product.stock_quantity, 0);
            return (
              <li className="cart-line" key={line.id} data-issue={line.issue ? 'true' : undefined}>
                <Link className="cart-line__media" to={productHref(line.product)}>
                  <SmartImage
                    src={image.url}
                    alt=""
                    ratio="1 / 1"
                    placeholderLabel="IMAGE"
                    placeholderCaption={line.product.name}
                  />
                </Link>

                <div className="cart-line__info">
                  <div className="cart-line__top">
                    <div>
                      <Link className="cart-line__name" to={productHref(line.product)}>
                        {line.product.name}
                      </Link>
                      <p className="cart-line__meta">
                        <Badge tone={line.product.product_type === 'digital' ? 'info' : 'neutral'}>
                          {line.product.product_type === 'digital' ? 'Digital' : 'Physical'}
                        </Badge>
                        <span className="u-mono">{line.product.sku}</span>
                      </p>
                    </div>
                    <IconButton
                      label={`Remove ${line.product.name}`}
                      size="sm"
                      onClick={() => void remove(line.id)}
                      disabled={mutating}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </IconButton>
                  </div>

                  {line.issue ? (
                    <p className="cart-line__issue" role="alert">
                      <AlertTriangle size={13} aria-hidden="true" />
                      {line.issue.message}
                    </p>
                  ) : null}

                  <div className="cart-line__bottom">
                    <div className="pdp__qty">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => void update(line.id, line.quantity - 1)}
                        disabled={mutating}
                      >
                        <Minus size={14} aria-hidden="true" />
                      </button>
                      <span>{line.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => void update(line.id, line.quantity + 1)}
                        disabled={mutating || line.quantity >= max}
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="cart-line__price">
                      <span className="cart-line__unit">
                        {formatCurrency(line.product.price, line.product.currency)} each
                      </span>
                      <strong>{formatCurrency(line.line_total, line.product.currency)}</strong>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <Card className="cart-summary" padded>
          <h2 className="section-title">Order summary</h2>

          <div className="kv">
            <span className="kv__key">Subtotal</span>
            <span className="kv__value">
              {formatCurrency(cart.totals.subtotal, cart.totals.currency)}
            </span>
          </div>
          <div className="kv">
            <span className="kv__key">
              Delivery
              <br />
              <small className="u-muted">
                {cart.totals.has_physical
                  ? `Flat ${DELIVERY_FEE_SAR} SAR on physical orders`
                  : 'Digital only — nothing to ship'}
              </small>
            </span>
            <span className="kv__value">
              {formatCurrency(cart.totals.delivery_fee, cart.totals.currency)}
            </span>
          </div>
          <div className="kv kv--total">
            <span className="kv__key">Total</span>
            <span className="kv__value">{formatCurrency(cart.totals.total, cart.totals.currency)}</span>
          </div>

          <Button
            variant="primary"
            size="lg"
            block
            className="cart-summary__cta"
            disabled={cart.has_blocking_issues || mutating}
            onClick={() => navigate('/checkout')}
          >
            Proceed to checkout
          </Button>

          <Button variant="ghost" block onClick={() => navigate('/explore')}>
            Continue shopping
          </Button>

          <p className="cart-summary__note">
            Your total is recalculated on our server when the order is created, so the amount here
            is always the amount you pay.
          </p>
        </Card>
      </div>
    </div>
  );
}
