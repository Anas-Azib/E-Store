import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Sparkles } from 'lucide-react';
import { Badge, IconButton, SmartImage } from '@estore/ui';
import type { ProductWithRelations } from '@estore/types';
import { formatCurrency } from '@estore/utils';
import { primaryImage, productHref, stockLabel, stockState } from '../../lib/product';
import { useCart } from '../../store/CartProvider';

export interface ProductCardProps {
  product: ProductWithRelations;
  /** Index within a grid — used for the entrance stagger. */
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const { add, mutating } = useCart();
  const image = primaryImage(product);
  const state = stockState(product);
  const soldOut = state === 'out_of_stock';

  return (
    <article
      className="pcard"
      ref={cardRef}
      data-product-card
      data-sold-out={soldOut ? 'true' : undefined}
      style={{ ['--card-index' as string]: index }}
    >
      <Link className="pcard__media" to={productHref(product)} tabIndex={-1} aria-hidden="true">
        <SmartImage
          src={image.url}
          alt=""
          ratio="4 / 3"
          placeholderLabel="PRODUCT IMAGE"
          placeholderCaption={product.name}
        />
      </Link>

      <div className="pcard__badges">
        {product.is_featured ? (
          <Badge tone="accent" icon={<Sparkles size={11} aria-hidden="true" />}>
            Featured
          </Badge>
        ) : null}
        <Badge tone={product.product_type === 'digital' ? 'info' : 'neutral'}>
          {product.product_type === 'digital' ? 'Digital' : 'Physical'}
        </Badge>
      </div>

      <div className="pcard__body">
        <p className="pcard__brand">{product.brand ?? product.category?.name ?? 'techPlus'}</p>
        <h3 className="pcard__name">
          <Link to={productHref(product)}>{product.name}</Link>
        </h3>
        <p className="pcard__desc u-clamp-2">{product.short_description ?? ''}</p>

        <div className="pcard__foot">
          <div>
            <p className="pcard__price">{formatCurrency(product.price, product.currency)}</p>
            <p className="pcard__stock" data-state={state}>
              <span className="pcard__stock-dot" aria-hidden="true" />
              {stockLabel(product)}
            </p>
          </div>

          <IconButton
            label={soldOut ? `${product.name} is unavailable` : `Add ${product.name} to cart`}
            bordered
            disabled={soldOut || mutating}
            onClick={() => void add(product, 1)}
          >
            <Plus size={17} aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </article>
  );
}
