import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  IconButton,
  Input,
  LoadingBlock,
  Select,
  useToast,
} from '@estore/ui';
import type { OrderStatus, PaymentStatus } from '@estore/types';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TRANSITIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@estore/types';
import { formatCurrency, formatDateTime, getErrorMessage, maskCode, shortId } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { adminApi } from '../services/admin';
import { PageHeading } from '../components/PageHeading';
import { orderTone, paymentTone } from '../lib/status';

export function OrderDetailPage() {
  const { orderId = '' } = useParams();
  const toast = useToast();
  const order = useAsync(() => adminApi.order(orderId), [orderId]);

  const [nextStatus, setNextStatus] = useState<string>('');
  const [nextPayment, setNextPayment] = useState<string>('');
  const [transactionId, setTransactionId] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [revealed, setRevealed] = useState(false);

  usePageMeta(`Order ${shortId(orderId)} — techPlus Admin`);

  if (order.loading && !order.data) return <LoadingBlock label="Loading order…" />;
  if (order.error) return <ErrorState message={order.error} onRetry={order.reload} />;
  if (!order.data) return null;

  const data = order.data;
  const allowedStatuses = ORDER_STATUS_TRANSITIONS[data.status as OrderStatus] ?? [];

  const apply = async () => {
    if (!nextStatus && !nextPayment) return;
    setSaving(true);
    try {
      await adminApi.updateOrder(data.id, {
        ...(nextStatus ? { status: nextStatus as OrderStatus } : {}),
        ...(nextPayment ? { payment_status: nextPayment as PaymentStatus } : {}),
        transaction_id: transactionId.trim() || undefined,
        note: note.trim() || undefined,
      });
      toast.success(
        'Order updated',
        nextPayment === 'paid' ? 'Digital codes on this order are now released to the customer.' : undefined,
      );
      setNextStatus('');
      setNextPayment('');
      setTransactionId('');
      setNote('');
      order.reload();
    } catch (error) {
      toast.error('Could not update order', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Link className="back-link" to="/orders">
        <ArrowLeft size={15} aria-hidden="true" /> All orders
      </Link>

      <PageHeading
        title={`Order #${shortId(data.id)}`}
        description={`Placed ${formatDateTime(data.created_at)} · ${PAYMENT_METHOD_LABELS[data.payment_method]}`}
      />

      <div className="order-badges">
        <Badge tone={orderTone(data.status)}>{ORDER_STATUS_LABELS[data.status]}</Badge>
        <Badge tone={paymentTone(data.payment_status)}>{PAYMENT_STATUS_LABELS[data.payment_status]}</Badge>
        <Badge tone="info">{data.product_type}</Badge>
      </div>

      <div className="admin-detail">
        <div className="admin-detail__main">
          <Card>
            <div className="es-card__header">
              <h2 className="es-card__title">Items</h2>
            </div>
            <div className="es-card__body">
              <ul className="order-items">
                {data.items.map((item) => (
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
                <span className="kv__value">{formatCurrency(data.subtotal)}</span>
              </div>
              <div className="kv">
                <span className="kv__key">Delivery</span>
                <span className="kv__value">{formatCurrency(data.delivery_fee)}</span>
              </div>
              <div className="kv kv--total">
                <span className="kv__key">Total</span>
                <span className="kv__value">{formatCurrency(data.total)}</span>
              </div>
            </div>
          </Card>

          {data.digital_keys.length > 0 ? (
            <Card>
              <div className="es-card__header">
                <div>
                  <h2 className="es-card__title">
                    <KeyRound size={15} aria-hidden="true" /> Codes on this order
                  </h2>
                  <p className="es-card__subtitle">
                    {data.payment_status === 'paid'
                      ? 'Released to the customer.'
                      : 'Reserved — released when this order is marked paid.'}
                  </p>
                </div>
                <IconButton
                  label={revealed ? 'Hide codes' : 'Reveal codes'}
                  onClick={() => setRevealed((value) => !value)}
                >
                  {revealed ? <EyeOff size={16} /> : <Eye size={16} />}
                </IconButton>
              </div>
              <div className="es-card__body">
                <ul className="keys">
                  {data.digital_keys.map((key) => (
                    <li className="key" key={key.key_id}>
                      <div className="key__head">
                        <strong>{key.product_name}</strong>
                        {key.sold_at ? (
                          <Badge tone="success">Released {formatDateTime(key.sold_at)}</Badge>
                        ) : (
                          <Badge tone="warning">Reserved</Badge>
                        )}
                      </div>
                      <div className="key__code">
                        <code>{revealed ? key.code : maskCode(key.code)}</code>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          ) : null}
        </div>

        <aside className="admin-detail__aside">
          <Card>
            <div className="es-card__header">
              <h2 className="es-card__title">Update status</h2>
            </div>
            <div className="es-card__body u-stack" style={{ gap: 'var(--space-4)' }}>
              <Select
                label="Order status"
                options={[
                  { value: '', label: 'No change' },
                  ...allowedStatuses.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] })),
                ]}
                value={nextStatus}
                onChange={(event) => setNextStatus(event.target.value)}
                hint={
                  allowedStatuses.length === 0
                    ? 'This order is in a final state and cannot move further.'
                    : undefined
                }
              />
              <Select
                label="Payment status"
                options={[
                  { value: '', label: 'No change' },
                  ...Object.entries(PAYMENT_STATUS_LABELS)
                    .filter(([value]) => value !== data.payment_status)
                    .map(([value, label]) => ({ value, label })),
                ]}
                value={nextPayment}
                onChange={(event) => setNextPayment(event.target.value)}
                hint="Marking an order paid releases its digital codes."
              />
              {nextPayment === 'paid' ? (
                <Input
                  label="Transaction reference"
                  placeholder="Gateway or receipt reference"
                  value={transactionId}
                  onChange={(event) => setTransactionId(event.target.value)}
                  hint="Optional — recorded on the payment row."
                />
              ) : null}
              <Input
                label="Note"
                placeholder="Why this changed"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                hint="Stored in the activity log."
              />
              <Button
                variant="primary"
                block
                loading={saving}
                disabled={!nextStatus && !nextPayment}
                onClick={() => void apply()}
              >
                Apply changes
              </Button>
            </div>
          </Card>

          <Card>
            <div className="es-card__header">
              <h2 className="es-card__title">Customer</h2>
            </div>
            <div className="es-card__body">
              <div className="kv">
                <span className="kv__key">Name</span>
                <span className="kv__value">{data.customer?.full_name ?? '—'}</span>
              </div>
              <div className="kv">
                <span className="kv__key">Email</span>
                <span className="kv__value">{data.customer?.email ?? '—'}</span>
              </div>
              <div className="kv">
                <span className="kv__key">Phone</span>
                <span className="kv__value">{data.customer?.phone ?? '—'}</span>
              </div>
              <p className="checkout__fineprint">
                <Lock size={12} aria-hidden="true" /> No authentication data is ever shown here.
              </p>
            </div>
          </Card>

          {data.shipping_name ? (
            <Card>
              <div className="es-card__header">
                <h2 className="es-card__title">Ship to</h2>
              </div>
              <div className="es-card__body">
                <address className="order-address">
                  <strong>{data.shipping_name}</strong>
                  <span>{data.shipping_phone}</span>
                  <span>
                    {[
                      data.shipping_street,
                      data.shipping_building,
                      data.shipping_district,
                      data.shipping_city,
                      data.shipping_country,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                  {data.shipping_postal_code ? <span>{data.shipping_postal_code}</span> : null}
                </address>
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </>
  );
}
