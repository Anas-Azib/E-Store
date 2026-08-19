import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  LoadingBlock,
  Modal,
  useToast,
} from '@estore/ui';
import type { Address, AddressInput } from '@estore/types';
import { addressSchema, formatZodErrors, profileUpdateSchema } from '@estore/types';
import { formatDate, getErrorMessage } from '@estore/utils';
import { usePageMeta } from '../hooks/usePageMeta';
import { useAsync } from '../hooks/useAsync';
import { accountService } from '../services';
import { useAuth } from '../store/AuthProvider';
import { PageHeader } from '../components/common/PageHeader';

const EMPTY_ADDRESS: AddressInput = {
  full_name: '',
  phone: '',
  country: 'Saudi Arabia',
  city: '',
  district: '',
  street: '',
  building: '',
  postal_code: '',
  is_default: false,
};

export function AccountPage() {
  const toast = useToast();
  const { user, profile, adminRole, setProfile, refreshAccount, profileError } = useAuth();

  const [editing, setEditing] = useState(false);
  const [profileDraft, setProfileDraft] = useState({ full_name: '', phone: '', avatar_url: '' });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [addressModal, setAddressModal] = useState<{ open: boolean; editing: Address | null }>({
    open: false,
    editing: null,
  });
  const [addressDraft, setAddressDraft] = useState<AddressInput>(EMPTY_ADDRESS);
  const [addressErrors, setAddressErrors] = useState<Record<string, string>>({});
  const [savingAddress, setSavingAddress] = useState(false);
  const [deleting, setDeleting] = useState<Address | null>(null);

  const addresses = useAsync(() => accountService.addresses(), []);

  usePageMeta('Your account — techPlus', 'Manage your profile and delivery addresses.');

  useEffect(() => {
    if (!profile) return;
    setProfileDraft({
      full_name: profile.full_name ?? '',
      phone: profile.phone ?? '',
      avatar_url: profile.avatar_url ?? '',
    });
  }, [profile]);

  const saveProfile = async () => {
    setProfileErrors({});
    const parsed = profileUpdateSchema.safeParse(profileDraft);
    if (!parsed.success) {
      setProfileErrors(formatZodErrors(parsed.error));
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await accountService.updateProfile(parsed.data);
      setProfile(updated);
      setEditing(false);
      toast.success('Profile updated');
    } catch (error) {
      toast.error('Could not save profile', getErrorMessage(error));
    } finally {
      setSavingProfile(false);
    }
  };

  const openAddressModal = (address: Address | null) => {
    setAddressErrors({});
    setAddressDraft(
      address
        ? {
            full_name: address.full_name,
            phone: address.phone,
            country: address.country,
            city: address.city,
            district: address.district ?? '',
            street: address.street,
            building: address.building ?? '',
            postal_code: address.postal_code ?? '',
            is_default: address.is_default,
          }
        : EMPTY_ADDRESS,
    );
    setAddressModal({ open: true, editing: address });
  };

  const saveAddress = async () => {
    setAddressErrors({});
    const parsed = addressSchema.safeParse(addressDraft);
    if (!parsed.success) {
      setAddressErrors(formatZodErrors(parsed.error));
      return;
    }
    setSavingAddress(true);
    try {
      if (addressModal.editing) {
        await accountService.updateAddress(addressModal.editing.id, parsed.data);
        toast.success('Address updated');
      } else {
        await accountService.createAddress(parsed.data);
        toast.success('Address saved');
      }
      setAddressModal({ open: false, editing: null });
      addresses.reload();
    } catch (error) {
      toast.error('Could not save address', getErrorMessage(error));
    } finally {
      setSavingAddress(false);
    }
  };

  const deleteAddress = async () => {
    if (!deleting) return;
    try {
      await accountService.deleteAddress(deleting.id);
      toast.success('Address removed');
      addresses.reload();
    } catch (error) {
      toast.error('Could not remove address', getErrorMessage(error));
    } finally {
      setDeleting(null);
    }
  };

  if (!profile && !profileError) {
    return (
      <div className="page">
        <LoadingBlock label="Loading your account…" />
      </div>
    );
  }

  if (profileError && !profile) {
    return (
      <div className="page">
        <ErrorState message={profileError} onRetry={() => void refreshAccount()} />
      </div>
    );
  }

  const setAddressField = (key: keyof AddressInput) => (value: string) =>
    setAddressDraft((current) => ({ ...current, [key]: value }));

  return (
    <div className="page">
      <PageHeader
        eyebrow="Account"
        title="Your account"
        lede="Profile details and the addresses we deliver hardware to."
        actions={
          adminRole ? (
            <Badge tone="accent" icon={<LayoutDashboard size={12} />}>
              {adminRole === 'super_admin' ? 'Super admin' : 'Admin'}
            </Badge>
          ) : null
        }
      />

      <div className="account">
        <Card padded>
          <div className="account__identity">
            <Avatar src={profile?.avatar_url} name={profile?.full_name ?? user?.email ?? ''} size="lg" />
            <div>
              <h2 className="account__name">{profile?.full_name ?? 'Add your name'}</h2>
              <p className="u-muted">{profile?.email ?? user?.email}</p>
              {profile?.phone ? <p className="u-muted u-mono">{profile.phone}</p> : null}
              <p className="account__since">
                Member since {formatDate(profile?.created_at ?? user?.created_at ?? null)}
              </p>
            </div>
            <Button variant="outline" leftIcon={<Pencil size={14} />} onClick={() => setEditing(true)}>
              Edit profile
            </Button>
          </div>
        </Card>

        <Card padded>
          <div className="checkout__section-head">
            <h2 className="section-title">
              <MapPin size={16} aria-hidden="true" /> Delivery addresses
            </h2>
            <Button size="sm" variant="secondary" leftIcon={<Plus size={14} />} onClick={() => openAddressModal(null)}>
              Add address
            </Button>
          </div>

          {addresses.loading && !addresses.data ? (
            <LoadingBlock label="Loading addresses…" />
          ) : addresses.error ? (
            <ErrorState message={addresses.error} onRetry={addresses.reload} />
          ) : !addresses.data || addresses.data.length === 0 ? (
            <EmptyState
              title="No saved addresses"
              message="Add one now, or enter it during checkout and choose to save it."
              icon={<MapPin size={22} aria-hidden="true" />}
            />
          ) : (
            <ul className="addr-list">
              {addresses.data.map((address) => (
                <li key={address.id} className="addr-card">
                  <div>
                    <p className="addr-card__name">
                      {address.full_name}
                      {address.is_default ? <Badge tone="accent">Default</Badge> : null}
                    </p>
                    <p className="u-muted">
                      {[address.street, address.building, address.district, address.city, address.country]
                        .filter(Boolean)
                        .join(', ')}
                      {address.postal_code ? ` · ${address.postal_code}` : ''}
                    </p>
                    <p className="u-muted u-mono">{address.phone}</p>
                  </div>
                  <div className="addr-card__actions">
                    <Button size="sm" variant="ghost" leftIcon={<Pencil size={13} />} onClick={() => openAddressModal(address)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" leftIcon={<Trash2 size={13} />} onClick={() => setDeleting(address)}>
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padded>
          <h2 className="section-title">Elsewhere</h2>
          <div className="account__links">
            <Link className="link-inline" to="/orders">
              Your orders
            </Link>
            <Link className="link-inline" to="/settings">
              Settings
            </Link>
            <Link className="link-inline" to="/faq">
              FAQ
            </Link>
            <Link className="link-inline" to="/contact">
              Contact support
            </Link>
          </div>
        </Card>
      </div>

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title="Edit profile"
        description="Your email is managed by your sign-in method and cannot be changed here."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={savingProfile} onClick={() => void saveProfile()}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="form-grid">
          <div className="form-grid__full">
            <Input
              label="Full name"
              required
              data-autofocus
              value={profileDraft.full_name}
              onChange={(event) => setProfileDraft((c) => ({ ...c, full_name: event.target.value }))}
              error={profileErrors.full_name}
            />
          </div>
          <div className="form-grid__full">
            <Input
              label="Phone"
              type="tel"
              value={profileDraft.phone}
              onChange={(event) => setProfileDraft((c) => ({ ...c, phone: event.target.value }))}
              error={profileErrors.phone}
            />
          </div>
          <div className="form-grid__full">
            <Input
              label="Avatar image URL"
              hint="Paste a link to an image, or leave empty to use your initials."
              value={profileDraft.avatar_url}
              onChange={(event) => setProfileDraft((c) => ({ ...c, avatar_url: event.target.value }))}
              error={profileErrors.avatar_url}
            />
          </div>
        </div>
      </Modal>

      <Modal
        open={addressModal.open}
        onClose={() => setAddressModal({ open: false, editing: null })}
        title={addressModal.editing ? 'Edit address' : 'Add address'}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddressModal({ open: false, editing: null })}>
              Cancel
            </Button>
            <Button variant="primary" loading={savingAddress} onClick={() => void saveAddress()}>
              {addressModal.editing ? 'Save address' : 'Add address'}
            </Button>
          </>
        }
      >
        <div className="form-grid">
          <Input
            label="Full name"
            required
            data-autofocus
            value={addressDraft.full_name}
            onChange={(event) => setAddressField('full_name')(event.target.value)}
            error={addressErrors.full_name}
          />
          <Input
            label="Phone"
            required
            value={addressDraft.phone}
            onChange={(event) => setAddressField('phone')(event.target.value)}
            error={addressErrors.phone}
          />
          <Input
            label="Country"
            required
            value={addressDraft.country}
            onChange={(event) => setAddressField('country')(event.target.value)}
            error={addressErrors.country}
          />
          <Input
            label="City"
            required
            value={addressDraft.city}
            onChange={(event) => setAddressField('city')(event.target.value)}
            error={addressErrors.city}
          />
          <Input
            label="District"
            value={addressDraft.district ?? ''}
            onChange={(event) => setAddressField('district')(event.target.value)}
            error={addressErrors.district}
          />
          <Input
            label="Street"
            required
            value={addressDraft.street}
            onChange={(event) => setAddressField('street')(event.target.value)}
            error={addressErrors.street}
          />
          <Input
            label="Building"
            value={addressDraft.building ?? ''}
            onChange={(event) => setAddressField('building')(event.target.value)}
            error={addressErrors.building}
          />
          <Input
            label="Postal code"
            value={addressDraft.postal_code ?? ''}
            onChange={(event) => setAddressField('postal_code')(event.target.value)}
            error={addressErrors.postal_code}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={deleteAddress}
        title="Remove this address?"
        message={`“${deleting?.full_name ?? ''}” will be removed from your saved addresses. Past orders keep the address they were shipped to.`}
        confirmLabel="Remove"
        destructive
      />
    </div>
  );
}
