import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, CreditCard, Info, KeyRound, Lock } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  LoadingBlock,
  useToast,
} from '@estore/ui';
import {
  DIGITAL_DELIVERY_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@estore/types';
import type { DigitalDeliveryType } from '@estore/types';
import { formatCurrency, formatDateTime, getErrorMessage, shortId } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { orderService } from '../services';
import { PageHeader } from '../components/common/PageHeader';
import { orderTone, paymentTone } from '../lib/status';
import { isCardPaymentConfigured } from '../lib/env';

export function OrderPage() {
  const { orderId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const state = useAsync(() => orderService.get(orderId), [orderId]);
  const order = state.data;

  const routeState = location.state as
    | { paymentNotice?: string; justPlaced?: boolean }
    | null;

  usePageMeta(`Order ${shortId(orderId)} — techPlus`);

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      toast.error('Could not copy', 'Select the code and copy it manually.');
    }
  };

  const cancelOrder = async () => {
    try {
      await orderService.cancel(orderId);
      toast.success('Order cancelled', 'Stock and any reserved codes have been released.');
      state.reload();
    } catch (error) {
      toast.error('Could not cancel', getErrorMessage(error));
    } finally {
      setConfirmCancel(false);
    }
  };

  if (state.loading && !order) {
    return (
      <div className="page">
        <LoadingBlock label="Loading order…" />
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
          action={
            <Button variant="secondary" onClick={() => navigate('/orders')}>
              Back to orders
            </Button>
          }
        />
      </div>
    );
  }

  const canCancel =
    order.payment_status !== 'paid' && (order.status === 'pending' || order.status === 'confirmed');

  // An unpaid card order can be resumed: the payment form quotes the amount
  // from this order, so a failed or abandoned attempt is simply retried.
  const canPayByCard =
    isCardPaymentConfigured() &&
    order.payment_status !== 'paid' &&
    order.status !== 'cancelled';

  return (
    <div className="page">
      <Link className="back-link" to="/orders">
        <ArrowLeft size={15} aria-hidden="true" />
        All orders
      </Link>

      <PageHeader
        eyebrow={`Placed ${formatDateTime(order.created_at)}`}
        title={`Order #${shortId(order.id)}`}
        actions={
          <>
            {canPayByCard ? (
              <Button
                variant="primary"
                leftIcon={<CreditCard size={15} />}
                onClick={() => navigate(`/checkout/pay/${order.id}`)}
              >
                {order.payment_status === 'failed' ? 'Try payment again' : 'Pay now'}
              </Button>
            ) : null}
            {canCancel ? (
              <Button variant="ghost" onClick={() => setConfirmCancel(true)}>
                Cancel order
              </Button>
            ) : null}
          </>
        }
      />

      <div className="order-badges">
        <Badge tone={orderTone(order.status)}>{ORDER_STATUS_LABELS[order.status]}</Badge>
        <Badge tone={paymentTone(order.payment_status)}>
          {PAYMENT_STATUS_LABELS[order.payment_status]}
        </Badge>
        <Badge>{PAYMENT_METHOD_LABELS[order.payment_method]}</Badge>
        <Badge tone="info">{order.product_type}</Badge>
      </div>

      {routeState?.justPlaced && routeState.paymentNotice ? (
        <p className="notice notice--info" role="status">
          <Info size={16} className="notice__icon" aria-hidden="true" />
          <span>{routeState.paymentNotice}</span>
        </p>
      ) : null}

      <div className="order-detail">
        <div className="order-detail__main">
          <Card padded>
            <h2 className="section-title">Items</h2>
            <ul className="order-items">
              {order.items.map((item) => (
                <li key={item.id}>
                  <span>
                    <strong>{item.product_name}</strong>
                    <small className="u-mono">
                      {item.product_sku ?? '—'} · ×{item.quantity}
                    </small>
                  </span>
                  <span className="order-items__price">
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
          </Card>

          {order.digital_keys_status !== 'not_applicable' ? (
            <Card padded>
              <h2 className="section-title">
                <KeyRound size={16} aria-hidden="true" /> Digital delivery
              </h2>

              {order.digital_keys_status === 'released' ? (
                <ul className="keys">
                  {order.digital_keys.map((key) => (
                    <li className="key" key={key.key_id}>
                      <div className="key__head">
                        <strong>{key.product_name}</strong>
                        {key.delivery_type ? (
                          <Badge tone="info">
                            {DIGITAL_DELIVERY_LABELS[key.delivery_type as DigitalDeliveryType] ??
                              key.delivery_type}
                          </Badge>
                        ) : null}
                      </div>
                      <div className="key__code">
                        <code>{key.code}</code>
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={copied === key.code ? <Check size={13} /> : <Copy size={13} />}
                          onClick={() => void copyCode(key.code)}
                        >
                          {copied === key.code ? 'Copied' : 'Copy'}
                        </Button>
                      </div>
                      {key.instructions ? <p className="key__hint">{key.instructions}</p> : null}
                    </li>
                  ))}
                </ul>
              ) : order.digital_keys_status === 'awaiting_payment' ? (
                <p className="notice notice--warning">
                  <Lock size={16} className="notice__icon" aria-hidden="true" />
                  <span>
                    Your codes are <strong>reserved and held for you</strong> — nobody else can
                    receive them. They are revealed here as soon as the payment on this order is
                    confirmed.
                  </span>
                </p>
              ) : (
                <p className="notice notice--danger">
                  <Info size={16} className="notice__icon" aria-hidden="true" />
                  <span>
                    This order is paid but no codes are attached to it. Please contact support with
                    reference #{shortId(order.id)}.
                  </span>
                </p>
              )}
            </Card>
          ) : null}
        </div>

        <aside className="order-detail__aside">
          {order.shipping_name ? (
            <Card padded>
              <h2 className="section-title">Delivery address</h2>
              <address className="order-address">
                <strong>{order.shipping_name}</strong>
                <span>{order.shipping_phone}</span>
                <span>
                  {[
                    order.shipping_street,
                    order.shipping_building,
                    order.shipping_district,
                    order.shipping_city,
                    order.shipping_country,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </span>
                {order.shipping_postal_code ? <span>{order.shipping_postal_code}</span> : null}
              </address>
            </Card>
          ) : null}

          <Card padded>
            <h2 className="section-title">Payment</h2>
            <div className="kv">
              <span className="kv__key">Method</span>
              <span className="kv__value">{PAYMENT_METHOD_LABELS[order.payment_method]}</span>
            </div>
            <div className="kv">
              <span className="kv__key">Status</span>
              <span className="kv__value">{PAYMENT_STATUS_LABELS[order.payment_status]}</span>
            </div>
            {order.payment?.transaction_id ? (
              <div className="kv">
                <span className="kv__key">Transaction</span>
                <span className="kv__value u-mono">{order.payment.transaction_id}</span>
              </div>
            ) : null}
            <p className="checkout__fineprint">
              {order.payment_status === 'paid'
                ? 'Payment verified with the provider and confirmed.'
                : order.payment_status === 'failed'
                  ? 'The last payment attempt did not complete. Nothing was charged — you can try again.'
                  : 'No payment has been captured for this order yet.'}
            </p>
          </Card>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={cancelOrder}
        title="Cancel this order?"
        message="Stock goes back on the shelf and any reserved digital codes are released. This cannot be undone."
        confirmLabel="Cancel order"
        cancelLabel="Keep it"
        destructive
      />
    </div>
  );
}
