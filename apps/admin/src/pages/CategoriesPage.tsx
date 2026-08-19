import { useEffect, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  LoadingBlock,
  Modal,
  Textarea,
  useToast,
  type Column,
} from '@estore/ui';
import type { Category } from '@estore/types';
import { categoryCreateSchema, formatZodErrors } from '@estore/types';
import { getErrorMessage } from '@estore/utils';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { adminApi, type AdminCategoryRow } from '../services/admin';
import { useAdminAuth } from '../store/AdminAuthProvider';
import { PageHeading } from '../components/PageHeading';

interface Draft {
  name: string;
  description: string;
  image_url: string;
  is_active: boolean;
}

const EMPTY: Draft = { name: '', description: '', image_url: '', is_active: true };

export function CategoriesPage() {
  const toast = useToast();
  const { admin } = useAdminAuth();
  const categories = useAsync(() => adminApi.categories(), []);

  const [dialog, setDialog] = useState<{ open: boolean; category: Category | null }>({
    open: false,
    category: null,
  });
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<AdminCategoryRow | null>(null);

  usePageMeta('Categories — techPlus Admin');

  useEffect(() => {
    if (!dialog.open) return;
    setErrors({});
    setDraft(
      dialog.category
        ? {
            name: dialog.category.name,
            description: dialog.category.description ?? '',
            image_url: dialog.category.image_url ?? '',
            is_active: dialog.category.is_active,
          }
        : EMPTY,
    );
  }, [dialog]);

  const save = async () => {
    setErrors({});
    const parsed = categoryCreateSchema.safeParse({
      name: draft.name.trim(),
      description: draft.description.trim() || undefined,
      image_url: draft.image_url.trim() || undefined,
      is_active: draft.is_active,
    });
    if (!parsed.success) {
      setErrors(formatZodErrors(parsed.error));
      return;
    }

    setSaving(true);
    try {
      if (dialog.category) {
        await adminApi.updateCategory(dialog.category.id, parsed.data);
        toast.success('Category updated', parsed.data.name);
      } else {
        await adminApi.createCategory(parsed.data);
        toast.success('Category created', parsed.data.name);
      }
      setDialog({ open: false, category: null });
      categories.reload();
    } catch (error) {
      toast.error('Could not save category', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (category: AdminCategoryRow) => {
    try {
      await adminApi.updateCategory(category.id, { is_active: !category.is_active });
      categories.reload();
    } catch (error) {
      toast.error('Could not update category', getErrorMessage(error));
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await adminApi.deleteCategory(deleting.id);
      toast.success('Category deleted', deleting.name);
      categories.reload();
    } catch (error) {
      toast.error('Could not delete', getErrorMessage(error));
    } finally {
      setDeleting(null);
    }
  };

  const columns: Array<Column<AdminCategoryRow>> = [
    {
      key: 'name',
      header: 'Category',
      render: (category) => (
        <div className="cell-product">
          <strong>{category.name}</strong>
          <small className="u-mono">{category.slug}</small>
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      render: (category) => (
        <span className="u-muted u-clamp-2">{category.description ?? '—'}</span>
      ),
    },
    {
      key: 'products',
      header: 'Products',
      align: 'right',
      render: (category) => category.product_count,
    },
    {
      key: 'status',
      header: 'Status',
      render: (category) => (
        <Badge tone={category.is_active ? 'success' : 'neutral'} dot>
          {category.is_active ? 'Active' : 'Hidden'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (category) => (
        <div className="es-table__actions">
          <IconButton
            label={category.is_active ? 'Deactivate' : 'Activate'}
            size="sm"
            onClick={() => void toggleActive(category)}
          >
            {category.is_active ? <EyeOff size={15} /> : <Eye size={15} />}
          </IconButton>
          <IconButton
            label="Edit"
            size="sm"
            onClick={() => setDialog({ open: true, category })}
          >
            <Pencil size={15} />
          </IconButton>
          {admin?.role === 'super_admin' ? (
            <IconButton
              label="Delete"
              size="sm"
              disabled={category.product_count > 0}
              title={
                category.product_count > 0
                  ? 'Move or delete its products first'
                  : 'Delete category'
              }
              onClick={() => setDeleting(category)}
            >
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
        title="Categories"
        description="A category can be hidden at any time. Deletion is blocked while products still belong to it."
        actions={
          <Button
            variant="primary"
            leftIcon={<Plus size={15} />}
            onClick={() => setDialog({ open: true, category: null })}
          >
            New category
          </Button>
        }
      />

      {categories.loading && !categories.data ? (
        <LoadingBlock label="Loading categories…" />
      ) : categories.error ? (
        <ErrorState message={categories.error} onRetry={categories.reload} />
      ) : (
        <DataTable
          columns={columns}
          rows={categories.data ?? []}
          rowKey={(category) => category.id}
          caption="Categories"
          empty={<EmptyState title="No categories yet" message="Create the first category to organise the catalogue." />}
        />
      )}

      <Modal
        open={dialog.open}
        onClose={() => setDialog({ open: false, category: null })}
        title={dialog.category ? `Edit ${dialog.category.name}` : 'New category'}
        description="The slug is generated from the name and kept unique automatically."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog({ open: false, category: null })}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={() => void save()}>
              {dialog.category ? 'Save changes' : 'Create category'}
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
              onChange={(event) => setDraft((c) => ({ ...c, name: event.target.value }))}
              error={errors.name}
            />
          </div>
          <div className="form-grid__full">
            <Textarea
              label="Description"
              rows={3}
              value={draft.description}
              onChange={(event) => setDraft((c) => ({ ...c, description: event.target.value }))}
              error={errors.description}
            />
          </div>
          <div className="form-grid__full">
            <Input
              label="Image URL"
              hint="Used on the storefront category rail."
              value={draft.image_url}
              onChange={(event) => setDraft((c) => ({ ...c, image_url: event.target.value }))}
              error={errors.image_url}
            />
          </div>
          <div className="form-grid__full">
            <Checkbox
              checked={draft.is_active}
              onChange={(value) => setDraft((c) => ({ ...c, is_active: value }))}
              label="Active — shown in the storefront"
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="Delete this category?"
        message={`“${deleting?.name ?? ''}” will be removed permanently.`}
        confirmLabel="Delete"
        destructive
      />
    </>
  );
}
