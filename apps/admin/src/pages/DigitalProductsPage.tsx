import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingBlock,
  Modal,
  Select,
  Textarea,
  useToast,
  type Column,
} from '@estore/ui';
import type { DigitalKeyInventory } from '@estore/types';
import { getErrorMessage } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { adminApi } from '../services/admin';
import { PageHeading } from '../components/PageHeading';
import { AddKeysDialog } from '../components/AddKeysDialog';

export function DigitalProductsPage() {
  const toast = useToast();
  const inventory = useAsync(() => adminApi.digitalInventory(), []);
  const products = useAsync(() => adminApi.products({ type: 'digital', page_size: 60 }), []);

  const [keysFor, setKeysFor] = useState<{ id: string; name: string } | null>(null);
  const [delivery, setDelivery] = useState<{ id: string; name: string } | null>(null);
  const [deliveryType, setDeliveryType] = useState<'key' | 'code' | 'credit' | 'download'>('key');
  const [instructions, setInstructions] = useState('');
  const [saving, setSaving] = useState(false);

  usePageMeta('Digital products — techPlus Admin');

  const productById = useMemo(
    () => new Map((products.data?.items ?? []).map((product) => [product.id, product])),
    [products.data],
  );

  const openDelivery = (productId: string, name: string) => {
    const product = productById.get(productId);
    setDeliveryType(product?.digital?.delivery_type ?? 'key');
    setInstructions(product?.digital?.instructions ?? '');
    setDelivery({ id: productId, name });
  };

  const saveDelivery = async () => {
    if (!delivery) return;
    setSaving(true);
    try {
      await adminApi.setDigitalDelivery(delivery.id, {
        delivery_type: deliveryType,
        instructions: instructions.trim() || undefined,
      });
      toast.success('Delivery settings saved', delivery.name);
      setDelivery(null);
      products.reload();
    } catch (error) {
      toast.error('Could not save', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<DigitalKeyInventory>> = [
    {
      key: 'product',
      header: 'Digital product',
      render: (row) => (
        <div className="cell-product">
          <strong>{row.product_name}</strong>
          <small className="u-mono">{row.sku}</small>
        </div>
      ),
    },
    {
      key: 'available',
      header: 'Available',
      align: 'right',
      render: (row) => (
        <Badge tone={row.available === 0 ? 'danger' : row.available <= 5 ? 'warning' : 'success'}>
          {row.available}
        </Badge>
      ),
    },
    { key: 'reserved', header: 'Reserved', align: 'right', render: (row) => row.reserved },
    { key: 'sold', header: 'Sold', align: 'right', render: (row) => row.sold },
    { key: 'disabled', header: 'Disabled', align: 'right', render: (row) => row.disabled },
    {
      key: 'delivery',
      header: 'Delivery',
      render: (row) => {
        const product = productById.get(row.product_id);
        return product?.digital ? (
          <Badge tone="info">{product.digital.delivery_type}</Badge>
        ) : (
          <Badge tone="warning">Not configured</Badge>
        );
      },
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => (
        <div className="es-table__actions">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openDelivery(row.product_id, row.product_name)}
          >
            Delivery
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Plus size={13} />}
            onClick={() => setKeysFor({ id: row.product_id, name: row.product_name })}
          >
            Add codes
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeading
        title="Digital products"
        description="Code inventory per product. Available stock on the storefront always matches the number of unsold, enabled codes."
        actions={
          <Link to="/keys">
            <Button variant="outline" leftIcon={<KeyRound size={15} />}>
              Browse all codes
            </Button>
          </Link>
        }
      />

      {inventory.loading && !inventory.data ? (
        <LoadingBlock label="Loading digital inventory…" />
      ) : inventory.error ? (
        <ErrorState message={inventory.error} onRetry={inventory.reload} />
      ) : (
        <DataTable
          columns={columns}
          rows={inventory.data ?? []}
          rowKey={(row) => row.product_id}
          caption="Digital product inventory"
          empty={
            <EmptyState
              title="No digital products yet"
              message="Create a product with type “digital” to start managing codes."
            />
          }
        />
      )}

      <AddKeysDialog
        open={Boolean(keysFor)}
        product={keysFor}
        onClose={() => setKeysFor(null)}
        onSaved={() => {
          inventory.reload();
          products.reload();
        }}
      />

      <Modal
        open={Boolean(delivery)}
        onClose={() => setDelivery(null)}
        title={`Delivery settings — ${delivery?.name ?? ''}`}
        description="How the buyer receives this product, and what they are told once it is released."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDelivery(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={() => void saveDelivery()}>
              Save
            </Button>
          </>
        }
      >
        <div className="u-stack" style={{ gap: 'var(--space-4)' }}>
          <Select
            label="Delivery type"
            options={[
              { value: 'key', label: 'Activation key' },
              { value: 'code', label: 'Redeem code' },
              { value: 'credit', label: 'Store credit' },
              { value: 'download', label: 'Download link' },
            ]}
            value={deliveryType}
            onChange={(event) =>
              setDeliveryType(event.target.value as 'key' | 'code' | 'credit' | 'download')
            }
          />
          <Textarea
            label="Redemption instructions"
            rows={5}
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            hint="Shown to the buyer next to their code once payment is confirmed."
          />
        </div>
      </Modal>
    </>
  );
}
