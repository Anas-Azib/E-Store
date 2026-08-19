import { Link, useNavigate } from 'react-router-dom';
import { Package, ReceiptText } from 'lucide-react';
import { Badge, Button, EmptyState, ErrorState, LoadingBlock } from '@estore/ui';
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '@estore/types';
import { formatCurrency, formatDateTime, shortId } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { orderService } from '../services';
import { PageHeader } from '../components/common/PageHeader';
import { orderTone, paymentTone } from '../lib/status';

export function OrdersPage() {
  const navigate = useNavigate();
  const orders = useAsync(() => orderService.list(), []);

  usePageMeta('Your orders — techPlus', 'Track your hardware deliveries and digital codes.');

  return (
    <div className="page">
      <PageHeader
        eyebrow="Account"
        title="Your orders"
        lede="Every purchase, its payment state, and — once paid — the digital codes that belong to it."
      />

      {orders.loading && !orders.data ? (
        <LoadingBlock label="Loading your orders…" />
      ) : orders.error ? (
        <ErrorState message={orders.error} onRetry={orders.reload} />
      ) : !orders.data || orders.data.length === 0 ? (
        <EmptyState
          title="No orders yet"
          message="When you buy something it will appear here, with its status and any digital codes."
          icon={<Package size={22} aria-hidden="true" />}
          action={
            <Button variant="primary" onClick={() => navigate('/explore')}>
              Explore the store
            </Button>
          }
        />
      ) : (
        <ul className="order-list">
          {orders.data.map((order) => (
            <li key={order.id}>
              <Link className="order-row" to={`/orders/${order.id}`}>
                <span className="order-row__icon">
                  <ReceiptText size={18} aria-hidden="true" />
                </span>

                <span className="order-row__main">
                  <span className="order-row__id u-mono">#{shortId(order.id)}</span>
                  <span className="order-row__date">{formatDateTime(order.created_at)}</span>
                  <span className="order-row__items">
                    {order.items.length} item{order.items.length === 1 ? '' : 's'} ·{' '}
                    {order.product_type}
                  </span>
                </span>

                <span className="order-row__badges">
                  <Badge tone={orderTone(order.status)}>{ORDER_STATUS_LABELS[order.status]}</Badge>
                  <Badge tone={paymentTone(order.payment_status)}>
                    {PAYMENT_STATUS_LABELS[order.payment_status]}
                  </Badge>
                </span>

                <span className="order-row__total">{formatCurrency(order.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
