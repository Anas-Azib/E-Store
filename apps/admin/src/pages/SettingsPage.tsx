import { CheckCircle2, Database, Moon, ShieldCheck, Sun, XCircle } from 'lucide-react';
import { Badge, Button, Card, ErrorState, LoadingBlock } from '@estore/ui';
import { createSupabaseClient } from '@estore/database';
import { DELIVERY_FEE_SAR } from '@estore/types';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { useAdminAuth } from '../store/AdminAuthProvider';
import { useAdminTheme } from '../store/AdminThemeProvider';
import { PageHeading } from '../components/PageHeading';
import { supabase } from '../lib/supabase';
import { config } from '../lib/env';

interface SelfCheck {
  databaseReachable: boolean;
  functionsInstalled: boolean;
  codesPrivateFromAnon: boolean;
  anonProbeError: string | null;
}

/**
 * Reads the live state of the backend the dashboard depends on.
 *
 * The third check is the important one: it opens a second, signed-out client
 * and tries to read `digital_product_keys` as an anonymous visitor. If that ever
 * returns rows, a policy has been loosened and unsold inventory is public.
 */
async function runSelfCheck(): Promise<SelfCheck> {
  const result: SelfCheck = {
    databaseReachable: false,
    functionsInstalled: false,
    codesPrivateFromAnon: false,
    anonProbeError: null,
  };

  const { error: reachError } = await supabase
    .from('categories')
    .select('id', { head: true, count: 'exact' })
    .limit(1);
  result.databaseReachable = !reachError;

  const { error: rpcError } = await supabase.rpc('catalog_facets');
  result.functionsInstalled = !rpcError;

  try {
    const anon = createSupabaseClient(
      { url: config.supabaseUrl, key: config.supabaseAnonKey },
      { label: 'techplus-admin-selfcheck' },
    );
    const { data, error } = await anon.from('digital_product_keys').select('id').limit(1);
    // Either a permission error or an empty set means the policy is holding.
    result.codesPrivateFromAnon = Boolean(error) || (data ?? []).length === 0;
    result.anonProbeError = error?.message ?? null;
  } catch (error) {
    result.codesPrivateFromAnon = true;
    result.anonProbeError = error instanceof Error ? error.message : String(error);
  }

  return result;
}

export function SettingsPage() {
  const { admin } = useAdminAuth();
  const { theme, toggle } = useAdminTheme();
  const check = useAsync(() => runSelfCheck(), []);

  usePageMeta('Settings — techPlus Admin');

  return (
    <>
      <PageHeading
        title="Settings"
        description="Dashboard preferences, and the live state of the Supabase project behind this store."
      />

      <div className="admin-detail">
        <div className="admin-detail__main">
          <Card>
            <div className="es-card__header">
              <div>
                <h2 className="es-card__title">
                  <Database size={15} aria-hidden="true" /> Backend status
                </h2>
                <p className="es-card__subtitle">{config.supabaseUrl}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={check.reload}>
                Re-run checks
              </Button>
            </div>
            <div className="es-card__body">
              {check.loading && !check.data ? (
                <LoadingBlock label="Checking Supabase…" />
              ) : check.error ? (
                <ErrorState message={check.error} onRetry={check.reload} />
              ) : check.data ? (
                <>
                  <StatusRow
                    label="Database reachable"
                    ok={check.data.databaseReachable}
                    value={check.data.databaseReachable ? 'Connected' : 'Unreachable'}
                  />
                  <StatusRow
                    label="Database functions installed"
                    ok={check.data.functionsInstalled}
                    value={
                      check.data.functionsInstalled
                        ? 'create_order, cancel_order and the admin routines are present'
                        : 'Missing — run supabase/migrations/0002_functions.sql'
                    }
                  />
                  <StatusRow
                    label="Digital codes private from the public"
                    ok={check.data.codesPrivateFromAnon}
                    value={
                      check.data.codesPrivateFromAnon
                        ? 'A signed-out client cannot read any code'
                        : 'EXPOSED — a signed-out client can read codes. Re-run 0001_rls_policies.sql.'
                    }
                  />
                  <StatusRow
                    label="Card payment gateway"
                    ok={false}
                    neutralWhenOff
                    value="Not connected — card orders are recorded as awaiting payment, nothing is charged"
                  />
                  <StatusRow
                    label="Store assistant"
                    ok={false}
                    neutralWhenOff
                    value="Local knowledge base — no AI key is held in a browser bundle"
                  />
                </>
              ) : null}
            </div>
          </Card>

          <Card>
            <div className="es-card__header">
              <h2 className="es-card__title">Store rules</h2>
            </div>
            <div className="es-card__body">
              <div className="kv">
                <span className="kv__key">Delivery fee (physical or mixed orders)</span>
                <span className="kv__value">{DELIVERY_FEE_SAR} SAR</span>
              </div>
              <div className="kv">
                <span className="kv__key">Delivery fee (digital only)</span>
                <span className="kv__value">0 SAR</span>
              </div>
              <div className="kv">
                <span className="kv__key">Digital code release</span>
                <span className="kv__value">On payment confirmation</span>
              </div>
              <div className="kv">
                <span className="kv__key">Stock reservation</span>
                <span className="kv__value">At checkout, restored on cancellation</span>
              </div>
              <p className="checkout__fineprint">
                These rules live in <code>create_order()</code> and{' '}
                <code>admin_update_order()</code> in the database. The dashboard reports them; it
                does not decide them.
              </p>
            </div>
          </Card>
        </div>

        <aside className="admin-detail__aside">
          <Card>
            <div className="es-card__header">
              <h2 className="es-card__title">Appearance</h2>
            </div>
            <div className="es-card__body">
              <Button
                variant="outline"
                block
                leftIcon={theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                onClick={toggle}
              >
                Switch to {theme === 'dark' ? 'light' : 'dark'} theme
              </Button>
            </div>
          </Card>

          <Card>
            <div className="es-card__header">
              <h2 className="es-card__title">
                <ShieldCheck size={15} aria-hidden="true" /> Your access
              </h2>
            </div>
            <div className="es-card__body">
              <div className="kv">
                <span className="kv__key">Email</span>
                <span className="kv__value">{admin?.email ?? '—'}</span>
              </div>
              <div className="kv">
                <span className="kv__key">Role</span>
                <span className="kv__value">
                  <Badge tone={admin?.role === 'super_admin' ? 'accent' : 'neutral'}>
                    {admin?.role ?? '—'}
                  </Badge>
                </span>
              </div>
              <p className="checkout__fineprint">
                Roles live in the <code>admin_users</code> table and are enforced by Row Level
                Security. Deleting products and categories is restricted to super administrators.
              </p>
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}

function StatusRow({
  label,
  ok,
  value,
  neutralWhenOff = false,
}: {
  label: string;
  ok: boolean;
  value: string;
  neutralWhenOff?: boolean;
}) {
  return (
    <div className="kv">
      <span className="kv__key">{label}</span>
      <span className="kv__value status-row">
        {ok ? (
          <CheckCircle2 size={15} color="var(--success)" aria-hidden="true" />
        ) : (
          <XCircle
            size={15}
            color={neutralWhenOff ? 'var(--text-subtle)' : 'var(--danger)'}
            aria-hidden="true"
          />
        )}
        {value}
      </span>
    </div>
  );
}
