import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  KeyRound,
  Receipt,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Badge, Card, ErrorState, LoadingBlock } from '@estore/ui';
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '@estore/types';
import type { OrderStatus, PaymentStatus } from '@estore/types';
import { formatCurrency, formatRelative, shortId } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { adminApi } from '../services/admin';
import { PageHeading } from '../components/PageHeading';
import { StatCard } from '../components/StatCard';
import { orderTone, paymentTone } from '../lib/status';

export function DashboardPage() {
  const stats = useAsync(() => adminApi.stats(), []);
  usePageMeta('Dashboard — techPlus Admin');

  if (stats.loading && !stats.data) return <LoadingBlock label="Loading dashboard…" />;
  if (stats.error) return <ErrorState message={stats.error} onRetry={stats.reload} />;
  if (!stats.data) return null;

  const data = stats.data;

  return (
    <>
      <PageHeading
        title="Dashboard"
        description="A live read of the store: revenue, orders, stock and digital key inventory."
      />

      <div className="stat-grid">
        <StatCard
          label="Revenue (paid)"
          value={formatCurrency(data.revenue_paid, data.currency)}
          hint={`${formatCurrency(data.revenue_total, data.currency)} across all live orders`}
          icon={<TrendingUp size={17} aria-hidden="true" />}
          tone="accent"
        />
        <StatCard
          label="Orders"
          value={data.orders_total}
          hint={`${data.orders_by_status.pending ?? 0} pending · ${data.orders_by_status.completed ?? 0} completed`}
          icon={<Receipt size={17} aria-hidden="true" />}
        />
        <StatCard
          label="Products"
          value={data.products_active}
          hint={`${data.products_total} total · ${data.products_out_of_stock} out of stock`}
          icon={<Boxes size={17} aria-hidden="true" />}
          tone={data.products_out_of_stock > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Customers"
          value={data.customers_total}
          hint="Registered profiles"
          icon={<Users size={17} aria-hidden="true" />}
        />
        <StatCard
          label="Codes available"
          value={data.digital_keys_available}
          hint={`${data.digital_keys_reserved} reserved · ${data.digital_keys_sold} sold`}
          icon={<KeyRound size={17} aria-hidden="true" />}
          tone={data.digital_keys_available === 0 ? 'danger' : 'success'}
        />
      </div>

      <div className="dash-grid">
        <Card>
          <div className="es-card__header">
            <div>
              <h2 className="es-card__title">Recent orders</h2>
              <p className="es-card__subtitle">The last six orders placed.</p>
            </div>
            <Link className="link-inline" to="/orders">
              View all
            </Link>
          </div>
          <div className="es-card__body">
            {data.recent_orders.length === 0 ? (
              <p className="u-muted">No orders yet.</p>
            ) : (
              <ul className="dash-list">
                {data.recent_orders.map((order) => (
                  <li key={order.id}>
                    <Link to={`/orders/${order.id}`}>
                      <span className="dash-list__main">
                        <strong className="u-mono">#{shortId(order.id)}</strong>
                        <small>
                          {order.customer_name ?? order.customer_email ?? 'Unknown customer'} ·{' '}
                          {formatRelative(order.created_at)}
                        </small>
                      </span>
                      <span className="dash-list__badges">
                        <Badge tone={orderTone(order.status as OrderStatus)}>
                          {ORDER_STATUS_LABELS[order.status as OrderStatus]}
                        </Badge>
                        <Badge tone={paymentTone(order.payment_status as PaymentStatus)}>
                          {PAYMENT_STATUS_LABELS[order.payment_status as PaymentStatus]}
                        </Badge>
                      </span>
                      <strong className="dash-list__amount">
                        {formatCurrency(order.total, data.currency)}
                      </strong>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card>
          <div className="es-card__header">
            <div>
              <h2 className="es-card__title">
                <AlertTriangle size={15} aria-hidden="true" /> Low stock
              </h2>
              <p className="es-card__subtitle">Active products with five or fewer units.</p>
            </div>
            <Link className="link-inline" to="/products">
              Manage
            </Link>
          </div>
          <div className="es-card__body">
            {data.low_stock.length === 0 ? (
              <p className="u-muted">Nothing is running low.</p>
            ) : (
              <ul className="dash-list">
                {data.low_stock.map((product) => (
                  <li key={product.id}>
                    <Link to={`/products?q=${encodeURIComponent(product.sku)}`}>
                      <span className="dash-list__main">
                        <strong>{product.name}</strong>
                        <small className="u-mono">{product.sku}</small>
                      </span>
                      <Badge tone={product.stock_quantity === 0 ? 'danger' : 'warning'}>
                        {product.stock_quantity} left
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
