import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, Info, Lock } from 'lucide-react';
import { Badge, Button, Card, ErrorState, LoadingBlock } from '@estore/ui';
import { formatCurrency, toMinorUnits } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { orderService } from '../services';
import { config, isCardPaymentConfigured, isCardPaymentTestMode } from '../lib/env';
import { MoyasarPaymentForm } from '../features/payment/MoyasarPaymentForm';
import { PageHeader } from '../components/common/PageHeader';
import { shortId } from '@estore/utils';

/**
 * `/checkout/pay/:orderId` — pay for an order that already exists.
 *
 * The order is created first and the amount is read back from the database, so
 * the figure handed to Moyasar comes from server-side data rather than from
 * anything the checkout form held in memory. Even so, the browser is not
 * trusted: the same amount is re-checked against the order during settlement.
 */
export function PaymentPage() {
  const { orderId = '' } = useParams();
  const state = useAsync(() => orderService.get(orderId), [orderId]);
  const order = state.data;

  usePageMeta(`Pay for order ${shortId(orderId)} — techPlus`);

  const callbackUrl = useMemo(
    () => `${window.location.origin}/payment/result?order_id=${encodeURIComponent(orderId)}`,
    [orderId],
  );

  if (state.loading && !order) {
    return (
      <div className="page">
        <LoadingBlock label="Loading your order…" />
      </div>
    );
  }

  if (state.error || !order) {
    return (
      <div className="page">
        <ErrorState
          title="We could not open that order"
          message={state.error ?? 'It may belong to a different account.'}
          onRetry={state.reload}
        />
      </div>
    );
  }

  // Already settled — never show a payment form for a paid order.
  if (order.payment_status === 'paid') {
    return <Navigate to={`/orders/${order.id}`} replace />;
  }

  if (order.status === 'cancelled') {
    return (
      <div className="page page--narrow">
        <PageHeader eyebrow="Payment" title="This order was cancelled" />
        <ErrorState
          title="This order can no longer be paid"
          message="It was cancelled, so its stock and any reserved codes have been released."
          action={
            <Link to="/#explore">
              <Button variant="primary">Back to the store</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (!isCardPaymentConfigured()) {
    return (
      <div className="page page--narrow">
        <PageHeader eyebrow="Payment" title="Card payment is not configured" />
        <p className="notice notice--warning">
          <Info size={16} className="notice__icon" aria-hidden="true" />
          <span>
            <strong>MOYASAR_PUBLISHABLE_KEY is not set</strong>, so the card form cannot be
            shown. Your order <span className="u-mono">#{shortId(order.id)}</span> has been created
            and is awaiting payment — nothing was charged. Add the key to{' '}
            <span className="u-mono">apps/web/.env</span> and restart the dev server, or pay by cash
            on delivery instead.
          </span>
        </p>
        <Link to={`/orders/${order.id}`}>
          <Button variant="secondary">View the order</Button>
        </Link>
      </div>
    );
  }

  const amountMinor = toMinorUnits(order.total);

  return (
    <div className="page page--narrow">
      <Link className="back-link" to={`/orders/${order.id}`}>
        <ArrowLeft size={15} aria-hidden="true" />
        Order details
      </Link>

      <PageHeader
        eyebrow={`Order #${shortId(order.id)}`}
        title="Pay by card"
        lede="Mada, Visa, Mastercard, American Express and UnionPay are accepted."
      />

      {isCardPaymentTestMode() ? (
        <p className="notice notice--info">
          <Info size={16} className="notice__icon" aria-hidden="true" />
          <span>
            <strong>Sandbox mode.</strong> This store is using Moyasar test keys, so no real money
            moves. Use card <span className="u-mono">4111 1111 1111 1111</span>, any future expiry
            and any 3-digit CVC.
          </span>
        </p>
      ) : null}

      <div className="pay-layout">
        <Card padded>
          <h2 className="section-title">
            <CreditCard size={16} aria-hidden="true" /> Card details
          </h2>

          <MoyasarPaymentForm
            amountMinor={amountMinor}
            currency={order.payment?.currency ?? 'SAR'}
            description={`${config.siteName} order ${shortId(order.id)}`}
            orderId={order.id}
            callbackUrl={callbackUrl}
          />
        </Card>

        <Card padded>
          <h2 className="section-title">Paying for</h2>

          <ul className="checkout__lines">
            {order.items.map((item) => (
              <li key={item.id}>
                <span className="checkout__line-name">
                  {item.product_name}
                  <small className="u-mono">
                    {item.product_sku ?? '—'} · ×{item.quantity}
                  </small>
                </span>
                <span className="checkout__line-price">
                  {formatCurrency(item.unit_price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="kv">
            <span className="kv__key">Subtotal</span>
            <span className="kv__value">{formatCurrency(order.subtotal)}</span>
          </div>
          <div className="kv">
            <span className="kv__key">Delivery</span>
            <span className="kv__value">{formatCurrency(order.delivery_fee)}</span>
          </div>
          <div className="kv kv--total">
            <span className="kv__key">Total</span>
            <span className="kv__value">{formatCurrency(order.total)}</span>
          </div>

          <p className="checkout__fineprint">
            <Lock size={12} aria-hidden="true" /> Charged as{' '}
            <span className="u-mono">
              {amountMinor} {order.payment?.currency ?? 'SAR'} halalas
            </span>
            . This figure is read from your order in the database and re-checked against the payment
            before the order is marked paid.
          </p>

          {order.payment_status === 'failed' ? (
            <p className="notice notice--warning" style={{ marginTop: 'var(--space-4)' }}>
              <Info size={16} className="notice__icon" aria-hidden="true" />
              <span>
                A previous attempt on this order did not go through. You can try again — nothing was
                charged.
              </span>
            </p>
          ) : null}

          <div style={{ marginTop: 'var(--space-4)' }}>
            <Badge tone="warning" dot>
              Awaiting payment
            </Badge>
          </div>
        </Card>
      </div>
    </div>
  );
}
