import { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  Button,
  Checkbox,
  Input,
  Modal,
  Select,
  SmartImage,
  Textarea,
  useToast,
} from '@estore/ui';
import type {
  Category,
  DigitalDeliveryType,
  ProductCreateInput,
  ProductWithRelations,
} from '@estore/types';
import { DIGITAL_DELIVERY_TYPES, formatZodErrors, productCreateSchema } from '@estore/types';
import { getErrorMessage } from '@estore/utils';
import { adminApi } from '../services/admin';

export interface ProductDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  categories: Category[];
  /** Null means "create a new product". */
  product: ProductWithRelations | null;
}

interface Draft {
  category_id: string;
  name: string;
  sku: string;
  brand: string;
  price: string;
  stock_quantity: string;
  product_type: 'physical' | 'digital';
  short_description: string;
  description: string;
  is_active: boolean;
  is_featured: boolean;
  delivery_type: DigitalDeliveryType;
  instructions: string;
}

const EMPTY: Draft = {
  category_id: '',
  name: '',
  sku: '',
  brand: '',
  price: '',
  stock_quantity: '0',
  product_type: 'physical',
  short_description: '',
  description: '',
  is_active: true,
  is_featured: false,
  delivery_type: 'key',
  instructions: '',
};

export function ProductDialog({ open, onClose, onSaved, categories, product }: ProductDialogProps) {
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [addingImage, setAddingImage] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setImageUrl('');
    if (product) {
      setDraft({
        category_id: product.category_id,
        name: product.name,
        sku: product.sku,
        brand: product.brand ?? '',
        price: String(product.price),
        stock_quantity: String(product.stock_quantity),
        product_type: product.product_type,
        short_description: product.short_description ?? '',
        description: product.description ?? '',
        is_active: product.is_active,
        is_featured: product.is_featured,
        delivery_type: product.digital?.delivery_type ?? 'key',
        instructions: product.digital?.instructions ?? '',
      });
    } else {
      setDraft({ ...EMPTY, category_id: categories[0]?.id ?? '' });
    }
  }, [open, product, categories]);

  const categoryOptions = useMemo(
    () => categories.map((category) => ({ value: category.id, label: category.name })),
    [categories],
  );

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setErrors({});

    const candidate = {
      category_id: draft.category_id,
      name: draft.name.trim(),
      sku: draft.sku.trim(),
      brand: draft.brand.trim() || undefined,
      price: draft.price,
      stock_quantity: draft.stock_quantity,
      product_type: draft.product_type,
      short_description: draft.short_description.trim() || undefined,
      description: draft.description.trim() || undefined,
      is_active: draft.is_active,
      is_featured: draft.is_featured,
      ...(draft.product_type === 'digital'
        ? {
            digital: {
              delivery_type: draft.delivery_type,
              instructions: draft.instructions.trim() || undefined,
            },
          }
        : {}),
    };

    const parsed = productCreateSchema.safeParse(candidate);
    if (!parsed.success) {
      setErrors(formatZodErrors(parsed.error));
      return;
    }

    setSaving(true);
    try {
      if (product) {
        await adminApi.updateProduct(product.id, parsed.data as Partial<ProductCreateInput>);
        toast.success('Product updated', parsed.data.name);
      } else {
        await adminApi.createProduct(parsed.data);
        toast.success('Product created', parsed.data.name);
      }
      onSaved();
      onClose();
    } catch (error) {
      toast.error('Could not save product', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const addImage = async () => {
    if (!product || !imageUrl.trim()) return;
    setAddingImage(true);
    try {
      await adminApi.addImage(product.id, {
        image_url: imageUrl.trim(),
        alt_text: product.name,
        is_primary: product.images.length === 0,
        display_order: product.images.length,
      });
      setImageUrl('');
      toast.success('Image added');
      onSaved();
    } catch (error) {
      toast.error('Could not add image', getErrorMessage(error));
    } finally {
      setAddingImage(false);
    }
  };

  const removeImage = async (imageId: string) => {
    if (!product) return;
    try {
      await adminApi.deleteImage(product.id, imageId);
      toast.success('Image removed');
      onSaved();
    } catch (error) {
      toast.error('Could not remove image', getErrorMessage(error));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={product ? `Edit ${product.name}` : 'New product'}
      description={
        product
          ? 'Changes apply to the storefront immediately. Past orders keep their own price and name snapshots.'
          : 'A slug is generated from the name. SKUs must be unique across the catalogue.'
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" loading={saving} onClick={() => void save()}>
            {product ? 'Save changes' : 'Create product'}
          </Button>
        </>
      }
    >
      <div className="form-grid">
        <div className="form-grid__full">
          <Input
            label="Name"
            required
            data-autofocus
            value={draft.name}
            onChange={(event) => set('name', event.target.value)}
            error={errors.name}
          />
        </div>

        <Select
          label="Category"
          required
          options={categoryOptions}
          value={draft.category_id}
          onChange={(event) => set('category_id', event.target.value)}
          error={errors.category_id}
        />
        <Select
          label="Product type"
          required
          options={[
            { value: 'physical', label: 'Physical' },
            { value: 'digital', label: 'Digital' },
          ]}
          value={draft.product_type}
          onChange={(event) => set('product_type', event.target.value as 'physical' | 'digital')}
          error={errors.product_type}
        />

        <Input
          label="SKU"
          required
          value={draft.sku}
          onChange={(event) => set('sku', event.target.value.toUpperCase())}
          error={errors.sku}
          className="u-mono"
        />
        <Input
          label="Brand"
          value={draft.brand}
          onChange={(event) => set('brand', event.target.value)}
          error={errors.brand}
        />

        <Input
          label="Price (SAR)"
          required
          type="number"
          min={0}
          step="0.01"
          inputMode="decimal"
          value={draft.price}
          onChange={(event) => set('price', event.target.value)}
          error={errors.price}
        />
        <Input
          label="Stock quantity"
          required
          type="number"
          min={0}
          step="1"
          inputMode="numeric"
          value={draft.stock_quantity}
          onChange={(event) => set('stock_quantity', event.target.value)}
          error={errors.stock_quantity}
          hint={
            draft.product_type === 'digital'
              ? 'Recalculated automatically from available codes.'
              : undefined
          }
        />

        <div className="form-grid__full">
          <Input
            label="Short description"
            hint="One line, shown on product cards."
            value={draft.short_description}
            onChange={(event) => set('short_description', event.target.value)}
            error={errors.short_description}
          />
        </div>

        <div className="form-grid__full">
          <Textarea
            label="Full description"
            rows={6}
            value={draft.description}
            onChange={(event) => set('description', event.target.value)}
            error={errors.description}
          />
        </div>

        {draft.product_type === 'digital' ? (
          <>
            <Select
              label="Delivery type"
              options={DIGITAL_DELIVERY_TYPES.map((type) => ({ value: type, label: type }))}
              value={draft.delivery_type}
              onChange={(event) => set('delivery_type', event.target.value as DigitalDeliveryType)}
              error={errors['digital.delivery_type']}
            />
            <div className="form-grid__full">
              <Textarea
                label="Redemption instructions"
                rows={3}
                hint="Shown to the buyer alongside their code."
                value={draft.instructions}
                onChange={(event) => set('instructions', event.target.value)}
                error={errors['digital.instructions']}
              />
            </div>
          </>
        ) : null}

        <div className="form-grid__full form-inline">
          <Checkbox
            checked={draft.is_active}
            onChange={(value) => set('is_active', value)}
            label="Active — visible in the storefront"
          />
          <Checkbox
            checked={draft.is_featured}
            onChange={(value) => set('is_featured', value)}
            label="Featured"
          />
        </div>

        {product ? (
          <div className="form-grid__full">
            <p className="es-field__label" style={{ marginBottom: 'var(--space-3)' }}>
              Images
            </p>

            {product.images.length > 0 ? (
              <ul className="img-list">
                {product.images.map((image) => (
                  <li key={image.id}>
                    <SmartImage src={image.image_url} alt={image.alt_text ?? ''} ratio="1 / 1" cover />
                    <button
                      type="button"
                      onClick={() => void removeImage(image.id)}
                      aria-label="Remove image"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="u-muted" style={{ fontSize: 'var(--text-xs)' }}>
                No images yet — the storefront shows a labelled placeholder.
              </p>
            )}

            <div className="img-add">
              <Input
                placeholder="/placeholders/gpu.svg or a Supabase Storage URL"
                aria-label="Image URL"
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
              />
              <Button
                variant="secondary"
                loading={addingImage}
                disabled={!imageUrl.trim()}
                onClick={() => void addImage()}
              >
                Add image
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
