import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ShieldCheck, ShoppingBag, Zap } from 'lucide-react';
import {
  Badge,
  Button,
  ErrorState,
  LoadingBlock,
  SmartImage,
  useGsapContext,
} from '@estore/ui';
import { DIGITAL_DELIVERY_LABELS, MAX_CART_QUANTITY } from '@estore/types';
import { formatCurrency } from '@estore/utils';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { catalogService } from '../services';
import { useCart } from '../store/CartProvider';
import { useAuth } from '../store/AuthProvider';
import { stockLabel, stockState } from '../lib/product';
import { ProductGrid } from '../components/product/ProductGrid';
import { SiteFooter } from '../components/common/SiteFooter';

export function ProductPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const { add, mutating } = useCart();
  const { user } = useAuth();

  const state = useAsync((signal) => catalogService.product(slug, signal), [slug]);
  const product = state.data?.product ?? null;

  usePageMeta(
    product ? `${product.name} — techPlus` : 'Product — techPlus',
    product?.short_description ?? undefined,
  );

  useGsapContext(
    () => {
      if (!product || prefersReducedMotion()) return;
      gsap.from('[data-pdp-reveal]', {
        opacity: 0,
        y: 22,
        duration: 0.6,
        stagger: 0.06,
        ease: 'power3.out',
        clearProps: 'transform',
      });
    },
    rootRef,
    [product?.id],
  );

  if (state.loading && !product) {
    return (
      <div className="page">
        <LoadingBlock label="Loading product…" />
      </div>
    );
  }

  if (state.error || !product) {
    return (
      <div className="page">
        <ErrorState
          title="We could not open that product"
          message={state.error ?? 'It may have been removed from the store.'}
          onRetry={state.reload}
          action={
            <Button variant="secondary" onClick={() => navigate('/explore')}>
              Back to the store
            </Button>
          }
        />
      </div>
    );
  }

  const soldOut = stockState(product) === 'out_of_stock';
  const maxQuantity = Math.min(MAX_CART_QUANTITY, Math.max(product.stock_quantity, 1));
  const images = product.images.length > 0 ? product.images : null;
  const current = images?.[Math.min(activeImage, images.length - 1)] ?? null;

  const buyNow = async () => {
    if (!user) {
      navigate('/auth', { state: { from: `/product/${product.slug}` } });
      return;
    }
    navigate('/checkout', { state: { direct: { product_id: product.id, quantity } } });
  };

  return (
    <div ref={rootRef}>
      <div className="page page--wide">
        <Link className="back-link" to="/explore" data-pdp-reveal>
          <ArrowLeft size={15} aria-hidden="true" />
          All products
        </Link>

        <div className="pdp">
          <div className="pdp__gallery" data-pdp-reveal>
            <div className="pdp__stage">
              <SmartImage
                src={current?.image_url ?? null}
                alt={current?.alt_text ?? product.name}
                ratio="4 / 3"
                loading="eager"
                placeholderLabel="PRODUCT IMAGE"
                placeholderCaption={product.name}
              />
            </div>

            {images && images.length > 1 ? (
              <div className="pdp__thumbs">
                {images.map((image, index) => (
                  <button
                    key={image.id}
                    type="button"
                    className="pdp__thumb"
                    data-active={index === activeImage ? 'true' : undefined}
                    onClick={() => setActiveImage(index)}
                    aria-label={`View image ${index + 1}`}
                  >
                    <SmartImage src={image.image_url} alt="" ratio="1 / 1" cover />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="pdp__aside">
            <div className="pdp__badges" data-pdp-reveal>
              <Badge tone={product.product_type === 'digital' ? 'info' : 'neutral'}>
                {product.product_type === 'digital' ? 'Digital' : 'Physical'}
              </Badge>
              {product.is_featured ? <Badge tone="accent">Featured</Badge> : null}
              <Badge
                tone={soldOut ? 'danger' : stockState(product) === 'low_stock' ? 'warning' : 'success'}
                dot
              >
                {stockLabel(product)}
              </Badge>
              {product.category ? (
                <Link to={`/explore?category=${product.category.slug}`}>
                  <Badge>{product.category.name}</Badge>
                </Link>
              ) : null}
            </div>

            <h1 className="pdp__title" data-pdp-reveal>
              {product.name}
            </h1>

            {product.short_description ? (
              <p className="pdp__short" data-pdp-reveal>
                {product.short_description}
              </p>
            ) : null}

            <div className="pdp__price-row" data-pdp-reveal>
              <div>
                <p className="pdp__price">{formatCurrency(product.price, product.currency)}</p>
                <p className="pdp__price-note">
                  {product.product_type === 'digital'
                    ? 'No delivery fee on digital orders'
                    : 'Plus a flat 10 SAR delivery fee'}
                </p>
              </div>
            </div>

            <div className="pdp__actions" data-pdp-reveal>
              <div className="pdp__qty">
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                  disabled={quantity <= 1 || soldOut}
                  aria-label="Decrease quantity"
                >
                  <Minus size={15} aria-hidden="true" />
                </button>
                <span aria-live="polite">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
                  disabled={quantity >= maxQuantity || soldOut}
                  aria-label="Increase quantity"
                >
                  <Plus size={15} aria-hidden="true" />
                </button>
              </div>

              <Button
                size="lg"
                variant="primary"
                disabled={soldOut}
                loading={mutating}
                leftIcon={<ShoppingBag size={17} />}
                onClick={() => void add(product, quantity)}
              >
                Add to cart
              </Button>

              <Button
                size="lg"
                variant="outline"
                disabled={soldOut}
                leftIcon={<Zap size={17} />}
                onClick={() => void buyNow()}
              >
                Buy now
              </Button>
            </div>

            {soldOut ? (
              <p className="notice notice--warning" data-pdp-reveal>
                <ShieldCheck size={16} className="notice__icon" aria-hidden="true" />
                <span>
                  This product is currently unavailable.{' '}
                  {product.product_type === 'digital'
                    ? 'New codes are added as stock arrives.'
                    : 'Check back soon or browse the category for alternatives.'}
                </span>
              </p>
            ) : null}

            <dl className="pdp__specs" data-pdp-reveal>
              <div className="pdp__spec">
                <dt>Brand</dt>
                <dd>{product.brand ?? '—'}</dd>
              </div>
              <div className="pdp__spec">
                <dt>SKU</dt>
                <dd className="u-mono">{product.sku}</dd>
              </div>
              <div className="pdp__spec">
                <dt>Type</dt>
                <dd>{product.product_type === 'digital' ? 'Digital delivery' : 'Physical goods'}</dd>
              </div>
              <div className="pdp__spec">
                <dt>Availability</dt>
                <dd>{stockLabel(product)}</dd>
              </div>
              {product.digital ? (
                <div className="pdp__spec">
                  <dt>Delivered as</dt>
                  <dd>{DIGITAL_DELIVERY_LABELS[product.digital.delivery_type] ?? 'Digital code'}</dd>
                </div>
              ) : null}
            </dl>

            {product.description ? (
              <section data-pdp-reveal>
                <h2 className="section-title">About this product</h2>
                <p className="pdp__description">{product.description}</p>
              </section>
            ) : null}

            {product.digital?.instructions ? (
              <section data-pdp-reveal>
                <h2 className="section-title">How redemption works</h2>
                <p className="pdp__description">{product.digital.instructions}</p>
              </section>
            ) : null}
          </div>
        </div>

        {state.data && state.data.related.length > 0 ? (
          <section className="pdp__related">
            <header className="section-heading">
              <h2>More from {product.category?.name ?? 'this category'}</h2>
            </header>
            <ProductGrid products={state.data.related} skeletonCount={4} />
          </section>
        ) : null}
      </div>

      <SiteFooter />
    </div>
  );
}
