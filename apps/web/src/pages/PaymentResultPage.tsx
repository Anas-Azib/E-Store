import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, LoadingBlock } from '@estore/ui';
import { formatCurrency, getErrorMessage, shortId } from '@estore/utils';
import { usePageMeta } from '../hooks/usePageMeta';
import { orderService, settleAndReconcile, type SettlementResult } from '../services';
import { PageHeader } from '../components/common/PageHeader';
import { useCart } from '../store/CartProvider';

type Phase = 'verifying' | 'paid' | 'pending' | 'failed' | 'error';

/**
 * `/payment/result?id=<moyasar payment>&order_id=<order>`
 *
 * Moyasar redirects here after the customer finishes at the card form. Landing
 * on this page proves nothing — the query string is attacker-controlled — so
 * the page immediately asks the server to verify the payment and reports only
 * what the server says.
 */
export function PaymentResultPage() {
  const [params] = useSearchParams();
  const { refresh } = useCart();

  const paymentId = params.get('id') ?? params.get('payment_id') ?? '';
  const orderId = params.get('order_id') ?? '';
  // Moyasar also returns its own status hint. Used for copy only, never trusted.
  const providerHint = params.get('status');

  const [phase, setPhase] = useState<Phase>('verifying');
  const [result, setResult] = useState<SettlementResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);

  usePageMeta('Payment result — techPlus');

  const verify = useCallback(async () => {
    setPhase('verifying');
    setMessage(null);
    try {
      // Reconciles against the order if verification itself fails: the webhook
      // may already have settled it, and a paid order must never be reported
      // as a failure just because this one call did not get through.
      const { result: settlement } = await settleAndReconcile(orderId, paymentId);
      setResult(settlement);

      if (settlement.outcome === 'paid' || settlement.outcome === 'already_paid') {
        setPhase('paid');
        // The order consumed the cart at creation; resync so the badge clears.
        void refresh();
      } else if (settlement.outcome === 'pending') {
        setPhase('pending');
        setMessage(
          'Your bank is still processing this payment. Nothing further is needed from you — ' +
            'the order updates automatically once the payment settles.',
        );
      } else {
        setPhase('failed');
        setMessage(
          providerHint === 'failed'
            ? 'Your bank declined the payment. Nothing was charged.'
            : 'The payment did not complete. Nothing was charged.',
        );
      }
    } catch (error) {
      setPhase('error');
      setMessage(
        `${getErrorMessage(error, 'We could not confirm your payment.')} ` +
          'If your bank has taken the payment it will still be applied — open the order from ' +
          'your account in a moment to check.',
      );
    }
  }, [orderId, paymentId, providerHint, refresh]);

  // Runs once per mount. A refresh re-runs it, which is safe: settlement is
  // idempotent and simply reports `already_paid` the second time.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!orderId || !paymentId) {
      setPhase('error');
      setMessage('This payment link is incomplete. Open the order from your account to check it.');
      return;
    }
    void verify();
  }, [orderId, paymentId, verify]);

  const order = useAsyncOrder(orderId, phase === 'paid');

  if (phase === 'verifying') {
    return (
      <div className="page page--narrow">
        <PageHeader eyebrow="Payment" title="Confirming your payment" />
        <Card padded>
          <LoadingBlock label="Payment is being verified…" />
          <p className="checkout__fineprint" style={{ textAlign: 'center' }}>
            We are checking this with the payment provider. Please do not close this page.
          </p>
        </Card>
      </div>
    );
  }

  if (phase === 'paid') {
    return (
      <div className="page page--narrow">
        <PageHeader eyebrow="Payment" title="Payment successful" />

        <Card padded className="pay-result pay-result--ok">
          <span className="pay-result__icon" aria-hidden="true">
            <CheckCircle2 size={30} />
          </span>

          <p className="pay-result__lead">
            {result?.outcome === 'already_paid'
              ? 'This order was already paid — nothing was charged again.'
              : 'Your payment has been confirmed and your order is now being processed.'}
          </p>

          <div className="kv">
            <span className="kv__key">Order number</span>
            <span className="kv__value u-mono">#{shortId(result?.order_id ?? orderId)}</span>
          </div>
          <div className="kv">
            <span className="kv__key">Payment reference</span>
            <span className="kv__value u-mono">{result?.payment_id ?? paymentId}</span>
          </div>
          <div className="kv">
            <span className="kv__key">Amount</span>
            <span className="kv__value">
              {result?.total !== undefined
                ? formatCurrency(result.total, result.currency ?? 'SAR')
                : '—'}
            </span>
          </div>
          <div className="kv">
            <span className="kv__key">Currency</span>
            <span className="kv__value">{result?.currency ?? 'SAR'}</span>
          </div>
          <div className="kv">
            <span className="kv__key">Status</span>
            <span className="kv__value">
              <Badge tone="success" dot>
                Paid
              </Badge>
            </span>
          </div>

          {order?.digital_keys_status === 'released' ? (
            <p className="notice notice--success" style={{ marginTop: 'var(--space-4)' }}>
              <CheckCircle2 size={16} className="notice__icon" aria-hidden="true" />
              <span>
                Your digital codes have been released and are on the order page.
              </span>
            </p>
          ) : null}

          <div className="pay-result__actions">
            <Link to={`/orders/${result?.order_id ?? orderId}`}>
              <Button variant="primary">View your order</Button>
            </Link>
            <Link to="/#explore">
              <Button variant="ghost">Continue shopping</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (phase === 'pending') {
    return (
      <div className="page page--narrow">
        <PageHeader eyebrow="Payment" title="Payment is still processing" />
        <Card padded className="pay-result">
          <p className="pay-result__lead">{message}</p>
          <div className="kv">
            <span className="kv__key">Order number</span>
            <span className="kv__value u-mono">#{shortId(orderId)}</span>
          </div>
          <div className="kv">
            <span className="kv__key">Payment reference</span>
            <span className="kv__value u-mono">{paymentId}</span>
          </div>
          <div className="pay-result__actions">
            <Button variant="primary" leftIcon={<RefreshCw size={15} />} onClick={() => void verify()}>
              Check again
            </Button>
            <Link to={`/orders/${orderId}`}>
              <Button variant="secondary">View your order</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const isFailure = phase === 'failed';

  return (
    <div className="page page--narrow">
      <PageHeader eyebrow="Payment" title={isFailure ? 'Payment failed' : 'We could not confirm your payment'} />

      <Card padded className="pay-result pay-result--bad">
        <span className="pay-result__icon" aria-hidden="true">
          <AlertTriangle size={30} />
        </span>

        <p className="pay-result__lead">{message}</p>

        {orderId ? (
          <div className="kv">
            <span className="kv__key">Order number</span>
            <span className="kv__value u-mono">#{shortId(orderId)}</span>
          </div>
        ) : null}
        {paymentId ? (
          <div className="kv">
            <span className="kv__key">Payment reference</span>
            <span className="kv__value u-mono">{paymentId}</span>
          </div>
        ) : null}

        <p className="checkout__fineprint">
          Your order has not been marked as paid. It is still waiting for payment, so you can try
          again — no charge has been applied.
        </p>

        <div className="pay-result__actions">
          {phase === 'error' && orderId && paymentId ? (
            <Button variant="primary" leftIcon={<RefreshCw size={15} />} onClick={() => void verify()}>
              Try verifying again
            </Button>
          ) : null}
          {orderId ? (
            <Link to={`/checkout/pay/${orderId}`}>
              <Button variant={phase === 'error' ? 'secondary' : 'primary'}>Try payment again</Button>
            </Link>
          ) : null}
          <Link to="/orders">
            <Button variant="ghost">Your orders</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

/** Reloads the order once settlement succeeded, to surface released codes. */
function useAsyncOrder(orderId: string, enabled: boolean) {
  const [order, setOrder] = useState<Awaited<ReturnType<typeof orderService.get>> | null>(null);

  useEffect(() => {
    if (!enabled || !orderId) return;
    let active = true;
    orderService
      .get(orderId)
      .then((value) => {
        if (active) setOrder(value);
      })
      .catch(() => {
        /* the success screen does not depend on this */
      });
    return () => {
      active = false;
    };
  }, [orderId, enabled]);

  return order;
}
