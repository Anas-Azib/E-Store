import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingBlock,
  Pagination,
  Select,
  useDebouncedValue,
  type Column,
} from '@estore/ui';
import type { AdminOrderRow, OrderStatus, PaymentStatus } from '@estore/types';
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '@estore/types';
import { formatCurrency, formatDateTime, shortId } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { adminApi } from '../services/admin';
import { PageHeading } from '../components/PageHeading';
import { Toolbar } from '../components/Toolbar';
import { orderTone, paymentTone } from '../lib/status';

const PAGE_SIZE = 25;

export function OrdersPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debounced = useDebouncedValue(search.trim(), 320);

  usePageMeta('Orders — techPlus Admin');

  const status = params.get('status');
  const paymentStatus = params.get('payment_status');
  const page = Number(params.get('page')) || 1;

  const query = useMemo(() => {
    const next: Parameters<typeof adminApi.orders>[0] = { page, page_size: PAGE_SIZE };
    if (debounced) next.q = debounced;
    if (status && status in ORDER_STATUS_LABELS) next.status = status as OrderStatus;
    if (paymentStatus && paymentStatus in PAYMENT_STATUS_LABELS) {
      next.payment_status = paymentStatus as PaymentStatus;
    }
    return next;
  }, [debounced, status, paymentStatus, page]);

  const orders = useAsync(() => adminApi.orders(query), [JSON.stringify(query)]);

  const setParam = useCallback(
    (key: string, value: string | undefined) => {
      const next = new URLSearchParams(params);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== 'page') next.delete('page');
      setParams(next, { replace: true });
    },
    [params, setParams],
  );

  const columns: Array<Column<AdminOrderRow>> = [
    {
      key: 'id',
      header: 'Order',
      render: (order) => (
        <div className="cell-product">
          <strong className="u-mono">#{shortId(order.id)}</strong>
          <small>{formatDateTime(order.created_at)}</small>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (order) => (
        <div className="cell-product">
          <strong>{order.customer_name ?? order.shipping_name ?? 'Unknown'}</strong>
          <small className="u-muted">{order.customer_email ?? '—'}</small>
        </div>
      ),
    },
    { key: 'items', header: 'Items', align: 'right', render: (order) => order.item_count },
    { key: 'type', header: 'Type', render: (order) => <Badge tone="info">{order.product_type}</Badge> },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (order) => (
        <div className="cell-amount">
          <strong>{formatCurrency(order.total)}</strong>
          <small className="u-muted">incl. {formatCurrency(order.delivery_fee)} delivery</small>
        </div>
      ),
    },
    {
      key: 'payment',
      header: 'Payment',
      render: (order) => (
        <div className="cell-stack">
          <Badge tone={paymentTone(order.payment_status)}>
            {PAYMENT_STATUS_LABELS[order.payment_status]}
          </Badge>
          <small className="u-muted">{order.payment_method}</small>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (order) => <Badge tone={orderTone(order.status)}>{ORDER_STATUS_LABELS[order.status]}</Badge>,
    },
  ];

  return (
    <>
      <PageHeading
        title="Orders"
        description="Marking an order paid is what releases its digital codes to the customer. Cancelling returns stock and frees reserved codes."
      />

      <Toolbar
        search={{ value: search, onChange: setSearch, placeholder: 'Search recipient name…' }}
        filters={
          <>
            <Select
              aria-label="Order status"
              options={[
                { value: '', label: 'All statuses' },
                ...Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label })),
              ]}
              value={status ?? ''}
              onChange={(event) => setParam('status', event.target.value || undefined)}
            />
            <Select
              aria-label="Payment status"
              options={[
                { value: '', label: 'All payments' },
                ...Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => ({ value, label })),
              ]}
              value={paymentStatus ?? ''}
              onChange={(event) => setParam('payment_status', event.target.value || undefined)}
            />
          </>
        }
      />

      {orders.loading && !orders.data ? (
        <LoadingBlock label="Loading orders…" />
      ) : orders.error ? (
        <ErrorState message={orders.error} onRetry={orders.reload} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={orders.data?.items ?? []}
            rowKey={(order) => order.id}
            onRowClick={(order) => navigate(`/orders/${order.id}`)}
            caption="Orders"
            empty={<EmptyState title="No orders match" message="Clear the filters, or wait for the first order." />}
          />
          {orders.data ? (
            <Pagination
              page={orders.data.page}
              totalPages={orders.data.total_pages}
              total={orders.data.total}
              pageSize={orders.data.page_size}
              onPageChange={(next) => setParam('page', String(next))}
              label="orders"
            />
          ) : null}
        </>
      )}
    </>
  );
}
