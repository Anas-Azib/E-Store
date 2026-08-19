import { useEffect, useState } from 'react';
import { Button, Modal, Textarea, useToast } from '@estore/ui';
import { getErrorMessage } from '@estore/utils';
import { adminApi } from '../services/admin';

export interface AddKeysDialogProps {
  open: boolean;
  product: { id: string; name: string } | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Bulk code entry — one code per line, duplicates skipped by the API. */
export function AddKeysDialog({ open, product, onClose, onSaved }: AddKeysDialogProps) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setText('');
      setError(null);
    }
  }, [open]);

  const codes = text
    .split(/[\n,]/)
    .map((line) => line.trim())
    .filter(Boolean);

  const submit = async () => {
    if (!product) return;
    setError(null);

    if (codes.length === 0) {
      setError('Add at least one code.');
      return;
    }

    setSaving(true);
    try {
      const result = await adminApi.addKeys({ product_id: product.id, codes });
      toast.success(
        `${result.added} code${result.added === 1 ? '' : 's'} added`,
        result.skipped > 0 ? `${result.skipped} duplicate${result.skipped === 1 ? '' : 's'} skipped` : undefined,
      );
      onSaved();
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Add codes — ${product?.name ?? ''}`}
      description="One code per line. Codes already in the database are skipped rather than duplicated."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" loading={saving} onClick={() => void submit()}>
            Add {codes.length > 0 ? `${codes.length} code${codes.length === 1 ? '' : 's'}` : 'codes'}
          </Button>
        </>
      }
    >
      <Textarea
        label="Codes"
        rows={10}
        data-autofocus
        className="u-mono"
        placeholder={'DEMO-WIN11P-0009-TEST\nDEMO-WIN11P-0010-TEST'}
        value={text}
        onChange={(event) => setText(event.target.value)}
        error={error ?? undefined}
        hint="Stock on the storefront updates automatically to match the available count."
      />
    </Modal>
  );
}
