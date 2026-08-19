import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Button, Modal, SmartImage } from '@estore/ui';
import { DELIVERY_FEE_SAR } from '@estore/types';
import { formatCurrency } from '@estore/utils';
import { useCart } from '../../store/CartProvider';
import { primaryImage } from '../../lib/product';

/**
 * Confirmation shown after Add to cart. It deliberately does not navigate
 * anywhere — the visitor stays on the product page unless they choose to leave.
 */
export function CartAddedDialog() {
  const navigate = useNavigate();
  const { cart, lastAdded, clearLastAdded } = useCart();

  const product = lastAdded;
  const image = product ? primaryImage(product) : null;

  return (
    <Modal
      open={Boolean(product)}
      onClose={clearLastAdded}
      title="Added to your cart"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={clearLastAdded}>
            Continue shopping
          </Button>
          <Button
            variant="primary"
            data-autofocus
            onClick={() => {
              clearLastAdded();
              navigate('/checkout');
            }}
          >
            Proceed to checkout
          </Button>
        </>
      }
    >
      {product ? (
        <div className="cart-added">
          <div className="cart-added__row">
            <span className="cart-added__media">
              <SmartImage
                src={image?.url ?? null}
                alt=""
                ratio="1 / 1"
                placeholderLabel="IMAGE"
                placeholderCaption={product.name}
              />
            </span>
            <span>
              <strong>{product.name}</strong>
              <span className="cart-added__price">
                {formatCurrency(product.price, product.currency)}
              </span>
            </span>
            <CheckCircle2 size={20} className="cart-added__check" aria-hidden="true" />
          </div>

          <div className="kv">
            <span className="kv__key">
              Cart ({cart.totals.item_count} item{cart.totals.item_count === 1 ? '' : 's'})
            </span>
            <span className="kv__value">
              {formatCurrency(cart.totals.subtotal, cart.totals.currency)}
            </span>
          </div>
          <div className="kv">
            <span className="kv__key">Delivery</span>
            <span className="kv__value">
              {cart.totals.has_physical
                ? formatCurrency(cart.totals.delivery_fee, cart.totals.currency)
                : 'Free — digital only'}
            </span>
          </div>
          <div className="kv kv--total">
            <span className="kv__key">Total</span>
            <span className="kv__value">
              {formatCurrency(cart.totals.total, cart.totals.currency)}
            </span>
          </div>

          {cart.totals.has_physical ? (
            <p className="checkout__fineprint">
              Delivery is a flat {DELIVERY_FEE_SAR} SAR on this order, however many items you add.
            </p>
          ) : null}

          <Button variant="outline" block onClick={() => { clearLastAdded(); navigate('/cart'); }}>
            View cart
          </Button>
        </div>
      ) : null}
    </Modal>
  );
}
