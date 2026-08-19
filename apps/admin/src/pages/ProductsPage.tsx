import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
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
import type { ProductWithRelations } from '@estore/types';
import { formatCurrency, getErrorMessage } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { adminApi, type AdminProductQuery } from '../services/admin';
import { useAdminAuth } from '../store/AdminAuthProvider';
import { PageHeading } from '../components/PageHeading';
import { Toolbar } from '../components/Toolbar';
import { ProductDialog } from '../components/ProductDialog';

const PAGE_SIZE = 20;

export function ProductsPage() {
  const toast = useToast();
  const { admin } = useAdminAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debounced = useDebouncedValue(search.trim(), 320);

  const [dialog, setDialog] = useState<{ open: boolean; product: ProductWithRelations | null }>({
    open: false,
    product: null,
  });
  const [deleting, setDeleting] = useState<ProductWithRelations | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  usePageMeta('Products — techPlus Admin');

  const status = params.get('status');
  const type = params.get('type');
  const page = Number(params.get('page')) || 1;

  const query = useMemo<AdminProductQuery>(() => {
    const next: AdminProductQuery = { page, page_size: PAGE_SIZE };
    if (debounced) next.q = debounced;
    if (status === 'active' || status === 'inactive') next.status = status;
    if (type === 'physical' || type === 'digital') next.type = type;
    return next;
  }, [debounced, status, type, page]);

  const products = useAsync(() => adminApi.products(query), [JSON.stringify(query)]);
  const categories = useAsync(() => adminApi.categories(), []);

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

  const toggleActive = async (product: ProductWithRelations) => {
    setBusyId(product.id);
    try {
      await adminApi.updateProduct(product.id, { is_active: !product.is_active });
      toast.success(product.is_active ? 'Product deactivated' : 'Product activated', product.name);
      products.reload();
    } catch (error) {
      toast.error('Could not update product', getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const toggleFeatured = async (product: ProductWithRelations) => {
    setBusyId(product.id);
    try {
      await adminApi.updateProduct(product.id, { is_featured: !product.is_featured });
      products.reload();
    } catch (error) {
      toast.error('Could not update product', getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await adminApi.deleteProduct(deleting.id);
      toast.success('Product deleted', deleting.name);
      products.reload();
    } catch (error) {
      toast.error('Could not delete', getErrorMessage(error));
    } finally {
      setDeleting(null);
    }
  };

  const columns: Array<Column<ProductWithRelations>> = [
    {
      key: 'name',
      header: 'Product',
      render: (product) => (
        <div className="cell-product">
          <strong>{product.name}</strong>
          <small className="u-mono">{product.sku}</small>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (product) => product.category?.name ?? '—',
    },
    {
      key: 'type',
      header: 'Type',
      render: (product) => (
        <Badge tone={product.product_type === 'digital' ? 'info' : 'neutral'}>
          {product.product_type}
        </Badge>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      align: 'right',
      render: (product) => formatCurrency(product.price, product.currency),
    },
    {
      key: 'stock',
      header: 'Stock',
      align: 'right',
      render: (product) => (
        <Badge tone={product.stock_quantity === 0 ? 'danger' : product.stock_quantity <= 5 ? 'warning' : 'neutral'}>
          {product.stock_quantity}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (product) => (
        <Badge tone={product.is_active ? 'success' : 'neutral'} dot>
          {product.is_active ? 'Active' : 'Hidden'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (product) => (
        <div className="es-table__actions">
          <IconButton
            label={product.is_featured ? 'Unfeature' : 'Feature'}
            size="sm"
            disabled={busyId === product.id}
            onClick={() => void toggleFeatured(product)}
          >
            <Star
              size={15}
              aria-hidden="true"
              fill={product.is_featured ? 'currentColor' : 'none'}
              color={product.is_featured ? 'var(--accent)' : undefined}
            />
          </IconButton>
          <IconButton
            label={product.is_active ? 'Deactivate' : 'Activate'}
            size="sm"
            disabled={busyId === product.id}
            onClick={() => void toggleActive(product)}
          >
            {product.is_active ? <EyeOff size={15} /> : <Eye size={15} />}
          </IconButton>
          <IconButton label="Edit" size="sm" onClick={() => setDialog({ open: true, product })}>
            <Pencil size={15} />
          </IconButton>
          {admin?.role === 'super_admin' ? (
            <IconButton label="Delete" size="sm" onClick={() => setDeleting(product)}>
              <Trash2 size={15} />
            </IconButton>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeading
        title="Products"
        description="Deactivating hides a product from the storefront without touching order history. Deleting is only possible when nothing references it."
        actions={
          <Button
            variant="primary"
            leftIcon={<Plus size={15} />}
            onClick={() => setDialog({ open: true, product: null })}
            disabled={!categories.data || categories.data.length === 0}
          >
            New product
          </Button>
        }
      />

      <Toolbar
        search={{ value: search, onChange: setSearch, placeholder: 'Search name, SKU or brand…' }}
        filters={
          <>
            <Select
              aria-label="Status"
              options={[
                { value: '', label: 'All statuses' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Hidden' },
              ]}
              value={status ?? ''}
              onChange={(event) => setParam('status', event.target.value || undefined)}
            />
            <Select
              aria-label="Type"
              options={[
                { value: '', label: 'All types' },
                { value: 'physical', label: 'Physical' },
                { value: 'digital', label: 'Digital' },
              ]}
              value={type ?? ''}
              onChange={(event) => setParam('type', event.target.value || undefined)}
            />
          </>
        }
      />

      {products.loading && !products.data ? (
        <LoadingBlock label="Loading products…" />
      ) : products.error ? (
        <ErrorState message={products.error} onRetry={products.reload} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={products.data?.items ?? []}
            rowKey={(product) => product.id}
            caption="Products"
            empty={
              <EmptyState
                title="No products match"
                message="Adjust the filters, or create the first product for this store."
                action={
                  <Button variant="primary" onClick={() => setDialog({ open: true, product: null })}>
                    New product
                  </Button>
                }
              />
            }
          />
          {products.data ? (
            <Pagination
              page={products.data.page}
              totalPages={products.data.total_pages}
              total={products.data.total}
              pageSize={products.data.page_size}
              onPageChange={(next) => setParam('page', String(next))}
              label="products"
            />
          ) : null}
        </>
      )}

      <ProductDialog
        open={dialog.open}
        onClose={() => setDialog({ open: false, product: null })}
        onSaved={products.reload}
        categories={categories.data ?? []}
        product={dialog.product}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="Delete this product?"
        message={`“${deleting?.name ?? ''}” will be removed permanently. If it appears in any order this will be refused — deactivate it instead.`}
        confirmLabel="Delete"
        destructive
      />
    </>
  );
}
