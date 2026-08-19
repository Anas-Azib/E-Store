import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Monitor, Moon, Palette, ShieldCheck, Sun } from 'lucide-react';
import { Button, Card, Segmented, Switch, useToast } from '@estore/ui';
import type { ThemePreference } from '@estore/types';
import { getErrorMessage } from '@estore/utils';
import { usePageMeta } from '../hooks/usePageMeta';
import { useAuth } from '../store/AuthProvider';
import { useTheme } from '../store/ThemeProvider';
import { accountService } from '../services';
import { PageHeader } from '../components/common/PageHeader';

export function SettingsPage() {
  const toast = useToast();
  const { user, settings, setSettings } = useAuth();
  const { preference, resolved, setPreference } = useTheme();
  const [notifications, setNotifications] = useState(settings?.notifications ?? true);
  const [saving, setSaving] = useState(false);

  usePageMeta('Settings — techPlus', 'Theme, notifications and account preferences.');

  useEffect(() => {
    if (settings) setNotifications(settings.notifications);
  }, [settings]);

  const save = async (nextTheme: ThemePreference, nextNotifications: boolean) => {
    setPreference(nextTheme);
    setNotifications(nextNotifications);
    if (!user) return;

    setSaving(true);
    try {
      const saved = await accountService.updateSettings({
        theme: nextTheme,
        notifications: nextNotifications,
      });
      setSettings(saved);
    } catch (error) {
      toast.error('Could not save settings', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page page--narrow">
      <PageHeader
        eyebrow="Settings"
        title="Settings"
        lede="Preferences apply immediately and, when you are signed in, follow you to every device."
      />

      <div className="u-stack" style={{ gap: 'var(--space-5)' }}>
        <Card padded>
          <h2 className="section-title">
            <Palette size={16} aria-hidden="true" /> Appearance
          </h2>
          <p className="u-muted" style={{ fontSize: 'var(--text-sm)', marginBottom: 'var(--space-4)' }}>
            Currently showing the {resolved} theme.
          </p>
          <Segmented<ThemePreference>
            ariaLabel="Theme"
            value={preference}
            onChange={(value) => void save(value, notifications)}
            options={[
              { value: 'light', label: 'Light', icon: <Sun size={14} aria-hidden="true" /> },
              { value: 'dark', label: 'Dark', icon: <Moon size={14} aria-hidden="true" /> },
              { value: 'system', label: 'System', icon: <Monitor size={14} aria-hidden="true" /> },
            ]}
          />
        </Card>

        <Card padded>
          <h2 className="section-title">
            <Bell size={16} aria-hidden="true" /> Notifications
          </h2>
          <div className="settings-row">
            <div>
              <p className="settings-row__title">Order updates</p>
              <p className="settings-row__hint">
                Store notices about order status and digital code availability.
              </p>
            </div>
            <Switch
              checked={notifications}
              onChange={(value) => void save(preference, value)}
              disabled={saving}
              label=""
            />
          </div>
          {!user ? (
            <p className="notice" style={{ marginTop: 'var(--space-4)' }}>
              <span>
                You are browsing signed out, so these preferences are only stored in this browser.{' '}
                <Link className="link-inline" to="/auth">
                  Sign in
                </Link>{' '}
                to save them to your account.
              </span>
            </p>
          ) : null}
        </Card>

        <Card padded>
          <h2 className="section-title">
            <ShieldCheck size={16} aria-hidden="true" /> Account and privacy
          </h2>
          <div className="kv">
            <span className="kv__key">Signed in as</span>
            <span className="kv__value">{user?.email ?? 'Not signed in'}</span>
          </div>
          <div className="kv">
            <span className="kv__key">Password</span>
            <span className="kv__value">Managed by Supabase Auth</span>
          </div>
          <div className="kv">
            <span className="kv__key">Digital codes</span>
            <span className="kv__value">Visible only on your own paid orders</span>
          </div>
          <p className="checkout__fineprint">
            techPlus never stores your password. Authentication is handled entirely by Supabase Auth,
            and this store only ever sees a short-lived session token.
          </p>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <Button variant="outline" onClick={() => window.open('/account', '_self')}>
              Manage profile and addresses
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
