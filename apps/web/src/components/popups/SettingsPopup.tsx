import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, Monitor, Moon, Sun } from 'lucide-react';
import { Button, Modal, Segmented, Switch, useToast } from '@estore/ui';
import type { ThemePreference } from '@estore/types';
import { getErrorMessage } from '@estore/utils';
import { useAuth } from '../../store/AuthProvider';
import { useTheme } from '../../store/ThemeProvider';
import { useUI } from '../../store/UIProvider';
import { accountService } from '../../services';

/** Quick settings. Anything deeper lives on the full Settings page. */
export function SettingsPopup() {
  const navigate = useNavigate();
  const toast = useToast();
  const { settingsOpen, closeSettings } = useUI();
  const { user, settings, setSettings } = useAuth();
  const { preference, resolved, setPreference } = useTheme();
  const [notifications, setNotifications] = useState(settings?.notifications ?? true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) setNotifications(settings.notifications);
  }, [settings]);

  const persist = async (theme: ThemePreference, notify: boolean) => {
    setPreference(theme);
    setNotifications(notify);
    if (!user) return;
    setSaving(true);
    try {
      setSettings(await accountService.updateSettings({ theme, notifications: notify }));
    } catch (error) {
      toast.error('Could not save settings', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={settingsOpen}
      onClose={closeSettings}
      title="Settings"
      description={`Showing the ${resolved} theme right now.`}
      size="sm"
      footer={
        <Button
          variant="secondary"
          block
          rightIcon={<ArrowRight size={15} />}
          onClick={() => {
            closeSettings();
            navigate('/settings');
          }}
        >
          View more settings
        </Button>
      }
    >
      <div className="u-stack" style={{ gap: 'var(--space-5)' }}>
        <div>
          <p className="es-field__label" style={{ marginBottom: 'var(--space-3)' }}>
            Theme
          </p>
          <Segmented<ThemePreference>
            ariaLabel="Theme"
            value={preference}
            onChange={(value) => void persist(value, notifications)}
            options={[
              { value: 'light', label: 'Light', icon: <Sun size={14} aria-hidden="true" /> },
              { value: 'dark', label: 'Dark', icon: <Moon size={14} aria-hidden="true" /> },
              { value: 'system', label: 'System', icon: <Monitor size={14} aria-hidden="true" /> },
            ]}
          />
        </div>

        <div className="settings-row">
          <div>
            <p className="settings-row__title">
              <Bell size={14} aria-hidden="true" /> Notifications
            </p>
            <p className="settings-row__hint">Order updates and code availability.</p>
          </div>
          <Switch
            checked={notifications}
            onChange={(value) => void persist(preference, value)}
            disabled={saving}
            label=""
          />
        </div>

        {!user ? (
          <p className="notice">
            <span>Sign in to save these preferences to your account.</span>
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
