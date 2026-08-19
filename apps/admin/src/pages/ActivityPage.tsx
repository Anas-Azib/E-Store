import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Activity } from 'lucide-react';
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingBlock,
  Pagination,
  Select,
  type Column,
} from '@estore/ui';
import type { AdminActionRow } from '@estore/types';
import { ADMIN_ACTIONS } from '@estore/types';
import { formatDateTime, shortId } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { adminApi } from '../services/admin';
import { PageHeading } from '../components/PageHeading';
import { Toolbar } from '../components/Toolbar';

const PAGE_SIZE = 40;

function actionTone(action: string): 'danger' | 'success' | 'warning' | 'neutral' {
  if (action.includes('DELETED') || action.includes('DISABLED')) return 'danger';
  if (action.includes('CREATED') || action.includes('ACTIVATED') || action.includes('ADDED'))
    return 'success';
  if (action.includes('STATUS_CHANGED') || action.includes('DEACTIVATED')) return 'warning';
  return 'neutral';
}

export function ActivityPage() {
  const [params, setParams] = useSearchParams();
  const action = params.get('action');
  const page = Number(params.get('page')) || 1;

  usePageMeta('Activity — techPlus Admin');

  const query = useMemo(
    () => ({ ...(action ? { action } : {}), page, page_size: PAGE_SIZE }),
    [action, page],
  );
  const actions = useAsync(() => adminApi.actions(query), [JSON.stringify(query)]);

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

  const columns: Array<Column<AdminActionRow>> = [
    {
      key: 'action',
      header: 'Action',
      render: (row) => <Badge tone={actionTone(row.action)}>{row.action.replaceAll('_', ' ')}</Badge>,
    },
    {
      key: 'target',
      header: 'Target',
      render: (row) => (
        <div className="cell-product">
          <strong>{row.target_type ?? '—'}</strong>
          {row.target_id ? <small className="u-mono">#{shortId(row.target_id)}</small> : null}
        </div>
      ),
    },
    {
      key: 'admin',
      header: 'By',
      render: (row) => (
        <div className="cell-product">
          <strong>{row.admin_name ?? 'Administrator'}</strong>
          <small className="u-muted">{row.admin_email ?? shortId(row.admin_user_id)}</small>
        </div>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      render: (row) =>
        row.details ? (
          <code className="cell-json u-truncate">{JSON.stringify(row.details)}</code>
        ) : (
          <span className="u-muted">—</span>
        ),
    },
    { key: 'when', header: 'When', render: (row) => formatDateTime(row.created_at) },
  ];

  return (
    <>
      <PageHeading
        title="Activity"
        description="An append-only record of administrative changes: what changed, who changed it, and when."
      />

      <Toolbar
        filters={
          <Select
            aria-label="Action"
            options={[
              { value: '', label: 'All actions' },
              ...Object.values(ADMIN_ACTIONS).map((value) => ({
                value,
                label: value.replaceAll('_', ' '),
              })),
            ]}
            value={action ?? ''}
            onChange={(event) => setParam('action', event.target.value || undefined)}
          />
        }
      />

      {actions.loading && !actions.data ? (
        <LoadingBlock label="Loading activity…" />
      ) : actions.error ? (
        <ErrorState message={actions.error} onRetry={actions.reload} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={actions.data?.items ?? []}
            rowKey={(row) => row.id}
            caption="Administrative activity"
            empty={
              <EmptyState
                title="Nothing recorded yet"
                message="Product, category, key and order changes will appear here."
                icon={<Activity size={22} aria-hidden="true" />}
              />
            }
          />
          {actions.data ? (
            <Pagination
              page={actions.data.page}
              totalPages={actions.data.total_pages}
              total={actions.data.total}
              pageSize={actions.data.page_size}
              onPageChange={(next) => setParam('page', String(next))}
              label="entries"
            />
          ) : null}
        </>
      )}
    </>
  );
}
