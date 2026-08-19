import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck, Users } from 'lucide-react';
import {
  Avatar,
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingBlock,
  Pagination,
  useDebouncedValue,
  type Column,
} from '@estore/ui';
import type { AdminCustomer } from '@estore/types';
import { formatCurrency, formatDate } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { adminApi } from '../services/admin';
import { PageHeading } from '../components/PageHeading';
import { Toolbar } from '../components/Toolbar';

const PAGE_SIZE = 25;

export function CustomersPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debounced = useDebouncedValue(search.trim(), 320);
  const page = Number(params.get('page')) || 1;

  usePageMeta('Customers — techPlus Admin');

  const query = useMemo(
    () => ({ ...(debounced ? { q: debounced } : {}), page, page_size: PAGE_SIZE }),
    [debounced, page],
  );
  const customers = useAsync(() => adminApi.customers(query), [JSON.stringify(query)]);

  const setPage = useCallback(
    (next: number) => {
      const merged = new URLSearchParams(params);
      merged.set('page', String(next));
      setParams(merged, { replace: true });
    },
    [params, setParams],
  );

  const columns: Array<Column<AdminCustomer>> = [
    {
      key: 'name',
      header: 'Customer',
      render: (customer) => (
        <div className="cell-user">
          <Avatar name={customer.full_name ?? customer.email ?? ''} size="sm" />
          <div className="cell-product">
            <strong>{customer.full_name ?? 'Unnamed'}</strong>
            <small className="u-muted">{customer.email ?? '—'}</small>
          </div>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', render: (customer) => customer.phone ?? '—' },
    { key: 'joined', header: 'Registered', render: (customer) => formatDate(customer.created_at) },
    { key: 'orders', header: 'Orders', align: 'right', render: (customer) => customer.order_count },
    {
      key: 'spent',
      header: 'Paid to date',
      align: 'right',
      render: (customer) => formatCurrency(customer.total_spent),
    },
    {
      key: 'role',
      header: '',
      align: 'right',
      render: (customer) =>
        customer.is_admin ? (
          <Badge tone="accent" icon={<ShieldCheck size={11} aria-hidden="true" />}>
            Admin
          </Badge>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeading
        title="Customers"
        description="Profile details and order totals only. Passwords and session data are never exposed to this dashboard."
      />

      <Toolbar search={{ value: search, onChange: setSearch, placeholder: 'Search name or email…' }} />

      {customers.loading && !customers.data ? (
        <LoadingBlock label="Loading customers…" />
      ) : customers.error ? (
        <ErrorState message={customers.error} onRetry={customers.reload} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={customers.data?.items ?? []}
            rowKey={(customer) => customer.id}
            caption="Customers"
            empty={
              <EmptyState
                title="No customers yet"
                message="Profiles appear here as soon as people sign up."
                icon={<Users size={22} aria-hidden="true" />}
              />
            }
          />
          {customers.data ? (
            <Pagination
              page={customers.data.page}
              totalPages={customers.data.total_pages}
              total={customers.data.total}
              pageSize={customers.data.page_size}
              onPageChange={setPage}
              label="customers"
            />
          ) : null}
        </>
      )}
    </>
  );
}
