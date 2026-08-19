import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Link2, Lock, Unlock } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingBlock,
  Pagination,
  Select,
  useDebouncedValue,
  useToast,
  type Column,
} from '@estore/ui';
import type { DigitalKeyStatus } from '@estore/types';
import { formatDateTime, getErrorMessage, maskCode, shortId } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { adminApi, type AdminDigitalKeyRow } from '../services/admin';
import { PageHeading } from '../components/PageHeading';
import { Toolbar } from '../components/Toolbar';

const PAGE_SIZE = 25;

const STATUS_TONE: Record<DigitalKeyStatus, 'success' | 'warning' | 'info' | 'neutral'> = {
  available: 'success',
  reserved: 'warning',
  sold: 'info',
  disabled: 'neutral',
};

export function DigitalKeysPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debounced = useDebouncedValue(search.trim(), 320);
  // Codes are masked by default even inside the dashboard.
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);

  usePageMeta('Digital keys — techPlus Admin');

  const status = params.get('status') as DigitalKeyStatus | null;
  const productId = params.get('product_id');
  const page = Number(params.get('page')) || 1;

  const query = useMemo(
    () => ({
      ...(debounced ? { q: debounced } : {}),
      ...(status ? { status } : {}),
      ...(productId ? { product_id: productId } : {}),
      page,
      page_size: PAGE_SIZE,
    }),
    [debounced, status, productId, page],
  );

  const keys = useAsync(() => adminApi.keys(query), [JSON.stringify(query)]);
  const inventory = useAsync(() => adminApi.digitalInventory(), []);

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

  const toggleReveal = (id: string) =>
    setRevealed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const setStatus = async (key: AdminDigitalKeyRow, next: 'available' | 'disabled') => {
    setBusyId(key.id);
    try {
      await adminApi.setKeyStatus(key.id, next);
      toast.success(next === 'disabled' ? 'Code disabled' : 'Code re-enabled');
      keys.reload();
      inventory.reload();
    } catch (error) {
      toast.error('Could not change code', getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const columns: Array<Column<AdminDigitalKeyRow>> = [
    {
      key: 'code',
      header: 'Code',
      render: (key) => (
        <div className="cell-code">
          <code>{revealed.has(key.id) ? key.code : maskCode(key.code)}</code>
          <IconButton
            label={revealed.has(key.id) ? 'Hide code' : 'Reveal code'}
            size="sm"
            onClick={() => toggleReveal(key.id)}
          >
            {revealed.has(key.id) ? <EyeOff size={14} /> : <Eye size={14} />}
          </IconButton>
        </div>
      ),
    },
    { key: 'product', header: 'Product', render: (key) => key.product_name },
    {
      key: 'status',
      header: 'Status',
      render: (key) => <Badge tone={STATUS_TONE[key.status]} dot>{key.status}</Badge>,
    },
    {
      key: 'order',
      header: 'Order',
      render: (key) =>
        key.order_id ? (
          <a className="link-inline u-mono" href={`/orders/${key.order_id}`}>
            <Link2 size={12} aria-hidden="true" /> #{shortId(key.order_id)}
          </a>
        ) : (
          <span className="u-muted">—</span>
        ),
    },
    {
      key: 'sold_at',
      header: 'Released',
      render: (key) => (key.sold_at ? formatDateTime(key.sold_at) : '—'),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (key) => (
        <div className="es-table__actions">
          {key.status === 'available' ? (
            <IconButton
              label="Disable code"
              size="sm"
              disabled={busyId === key.id}
              onClick={() => void setStatus(key, 'disabled')}
            >
              <Lock size={15} />
            </IconButton>
          ) : key.status === 'disabled' ? (
            <IconButton
              label="Re-enable code"
              size="sm"
              disabled={busyId === key.id}
              onClick={() => void setStatus(key, 'available')}
            >
              <Unlock size={15} />
            </IconButton>
          ) : (
            <span className="u-muted" style={{ fontSize: 'var(--text-xs)' }}>
              Attached to an order
            </span>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeading
        title="Digital keys"
        description="Every code in inventory. Codes attached to an order cannot be edited — cancel the order first if something is wrong."
      />

      <p className="notice notice--warning">
        <Lock size={16} className="notice__icon" aria-hidden="true" />
        <span>
          Codes are masked by default and are never sent to the storefront. A customer only ever sees
          the specific code attached to their own paid order.
        </span>
      </p>

      <Toolbar
        search={{ value: search, onChange: setSearch, placeholder: 'Search a code…' }}
        filters={
          <>
            <Select
              aria-label="Status"
              options={[
                { value: '', label: 'All statuses' },
                { value: 'available', label: 'Available' },
                { value: 'reserved', label: 'Reserved' },
                { value: 'sold', label: 'Sold' },
                { value: 'disabled', label: 'Disabled' },
              ]}
              value={status ?? ''}
              onChange={(event) => setParam('status', event.target.value || undefined)}
            />
            <Select
              aria-label="Product"
              options={[
                { value: '', label: 'All products' },
                ...(inventory.data ?? []).map((row) => ({
                  value: row.product_id,
                  label: row.product_name,
                })),
              ]}
              value={productId ?? ''}
              onChange={(event) => setParam('product_id', event.target.value || undefined)}
            />
          </>
        }
        actions={
          revealed.size > 0 ? (
            <Button size="sm" variant="ghost" onClick={() => setRevealed(new Set())}>
              Hide all codes
            </Button>
          ) : null
        }
      />

      {keys.loading && !keys.data ? (
        <LoadingBlock label="Loading codes…" />
      ) : keys.error ? (
        <ErrorState message={keys.error} onRetry={keys.reload} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={keys.data?.items ?? []}
            rowKey={(key) => key.id}
            caption="Digital keys"
            empty={
              <EmptyState
                title="No codes match"
                message="Add codes from the Digital products screen, or clear the filters."
              />
            }
          />
          {keys.data ? (
            <Pagination
              page={keys.data.page}
              totalPages={keys.data.total_pages}
              total={keys.data.total}
              pageSize={keys.data.page_size}
              onPageChange={(next) => setParam('page', String(next))}
              label="codes"
            />
          ) : null}
        </>
      )}
    </>
  );
}
