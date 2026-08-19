import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@estore/ui';
import { config } from '../../lib/env';
import { SUPPORTED_NETWORKS, loadMoyasar } from '../../lib/moyasar';

export interface MoyasarPaymentFormProps {
  /** Integer minor units (halalas). Derived from the order total in the database. */
  amountMinor: number;
  currency: string;
  description: string;
  orderId: string;
  /** Where Moyasar sends the customer back to; must be an absolute URL. */
  callbackUrl: string;
}

/**
 * Mounts Moyasar's hosted payment form.
 *
 * Card data is entered into Moyasar's own widget and posted directly to
 * Moyasar. This component never sees a card number, never stores one, and
 * never forwards one anywhere.
 */
export function MoyasarPaymentForm({
  amountMinor,
  currency,
  description,
  orderId,
  callbackUrl,
}: MoyasarPaymentFormProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const initialised = useRef(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    // React 18 StrictMode mounts effects twice in development; the widget must
    // only be initialised once or it renders duplicated fields.
    if (initialised.current) return undefined;

    loadMoyasar()
      .then(() => {
        if (cancelled || !mountRef.current || initialised.current) return;
        if (!window.Moyasar) throw new Error('The payment form is unavailable.');

        initialised.current = true;
        window.Moyasar.init({
          element: mountRef.current,
          amount: amountMinor,
          currency,
          description,
          publishable_api_key: config.moyasarPublishableKey,
          callback_url: callbackUrl,
          methods: ['creditcard'],
          supported_networks: [...SUPPORTED_NETWORKS],
          // Carried through to the payment so the webhook can find the order
          // even when the customer never returns to the browser.
          metadata: { order_id: orderId },
          fixed_width: false,
          on_failure: (failure: unknown) => {
            console.error('moyasar: payment form reported a failure', failure);
          },
        });
        setStatus('ready');
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setError(caught instanceof Error ? caught.message : 'The payment form could not be loaded.');
      });

    return () => {
      cancelled = true;
    };
  }, [amountMinor, currency, description, orderId, callbackUrl]);

  if (status === 'error') {
    return (
      <div className="pay-form__state" role="alert">
        <AlertTriangle size={20} aria-hidden="true" />
        <div>
          <p className="pay-form__state-title">The payment form could not load</p>
          <p className="pay-form__state-text">{error}</p>
          <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
            Reload the page
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pay-form">
      {status === 'loading' ? (
        <p className="pay-form__loading">
          <Loader2 size={16} className="pay-form__spin" aria-hidden="true" />
          Loading the secure payment form…
        </p>
      ) : null}

      {/* Moyasar renders its fields inside this node. */}
      <div ref={mountRef} className="mysr-form" />

      <p className="pay-form__assurance">
        <ShieldCheck size={14} aria-hidden="true" />
        Card details go straight to Moyasar over HTTPS. techPlus never receives or stores them.
      </p>
    </div>
  );
}
