import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, Package, Pencil, Settings } from 'lucide-react';
import { Avatar, Badge, Button, Modal, useToast } from '@estore/ui';
import { formatDate, getErrorMessage } from '@estore/utils';
import { useAuth } from '../../store/AuthProvider';
import { useUI } from '../../store/UIProvider';

/**
 * The account panel reached from the navigation. It shows only what the
 * profile row holds — never tokens, passwords or anything from the auth
 * provider beyond the email the user already knows.
 */
export function AccountPopup() {
  const navigate = useNavigate();
  const toast = useToast();
  const { accountOpen, closeAccount, openSettings } = useUI();
  const { user, profile, adminRole, signOut } = useAuth();

  const go = (path: string) => {
    closeAccount();
    navigate(path);
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      closeAccount();
      toast.success('Signed out');
      navigate('/');
    } catch (error) {
      toast.error('Could not sign out', getErrorMessage(error));
    }
  };

  return (
    <Modal open={accountOpen} onClose={closeAccount} size="sm" title="" hideCloseButton={false}>
      <div className="account-pop">
        <Avatar
          src={profile?.avatar_url}
          name={profile?.full_name ?? user?.email ?? ''}
          size="lg"
          className="account-pop__avatar"
        />

        <h2 className="account-pop__name">{profile?.full_name ?? 'Your account'}</h2>

        <dl className="account-pop__details">
          <div>
            <dt>Email</dt>
            <dd>{profile?.email ?? user?.email ?? '—'}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>{profile?.phone ?? 'Not added yet'}</dd>
          </div>
          <div>
            <dt>Member since</dt>
            <dd>{formatDate(profile?.created_at ?? user?.created_at ?? null)}</dd>
          </div>
        </dl>

        {adminRole ? (
          <Badge tone="accent" icon={<LayoutDashboard size={12} />}>
            {adminRole === 'super_admin' ? 'Super administrator' : 'Administrator'}
          </Badge>
        ) : null}

        <div className="account-pop__actions">
          <Button variant="primary" block leftIcon={<Pencil size={15} />} onClick={() => go('/account')}>
            Edit profile
          </Button>
          <Button variant="secondary" block leftIcon={<Package size={15} />} onClick={() => go('/orders')}>
            Your orders
          </Button>
          <Button
            variant="ghost"
            block
            leftIcon={<Settings size={15} />}
            onClick={() => {
              closeAccount();
              openSettings();
            }}
          >
            Settings
          </Button>
          <Button variant="ghost" block leftIcon={<LogOut size={15} />} onClick={() => void handleSignOut()}>
            Sign out
          </Button>
        </div>
      </div>
    </Modal>
  );
}
