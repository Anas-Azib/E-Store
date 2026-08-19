import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Banknote, CreditCard, Info, MapPin, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Input,
  LoadingBlock,
  useToast,
} from '@estore/ui';
import type { AddressInput, CheckoutInput, PaymentMethod } from '@estore/types';
import { DELIVERY_FEE_SAR, addressSchema, formatZodErrors } from '@estore/types';
import { computeTotals, formatCurrency } from '@estore/utils';
import { usePageMeta } from '../hooks/usePageMeta';
import { isCardPaymentConfigured, isCardPaymentTestMode } from '../lib/env';
import { useAsync, useAction } from '../hooks/useAsync';
import { accountService, catalogService, orderService } from '../services';
import { useCart } from '../store/CartProvider';
import { PageHeader } from '../components/common/PageHeader';

interface DirectPurchase {
  product_id: string;
  quantity: number;
}

interface CheckoutLinePreview {
  id: string;
  name: string;
  sku: string;
  quantity: number;
  price: number;
  currency: string;
  product_type: 'physical' | 'digital';
}

const EMPTY_ADDRESS: AddressInput = {
  full_name: '',
  phone: '',
  country: 'Saudi Arabia',
  city: '',
  district: '',
  street: '',
  building: '',
  postal_code: '',
};

export function CheckoutPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { cart, refresh } = useCart();

  const direct = (location.state as { direct?: DirectPurchase } | null)?.direct ?? null;

  usePageMeta('Checkout — techPlus', 'Choose delivery and payment, then place your order.');

  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [addressId, setAddressId] = useState<string | null>(null);
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [saveAddress, setSaveAddress] = useState(true);
  const [address, setAddress] = useState<AddressInput>(EMPTY_ADDRESS);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const addresses = useAsync(() => accountService.addresses(), []);

  // Buy Now bypasses the cart, so the single product is fetched for the summary.
  const directProduct = useAsync(
    async (signal) => {
      if (!direct) return null;
      const page = await catalogService.products({ page_size: 60 }, signal);
      return page.items.find((item) => item.id === direct.product_id) ?? null;
    },
    [direct?.product_id],
    { enabled: Boolean(direct) },
  );

  useEffect(() => {
    if (!addresses.data) return;
    const preferred = addresses.data.find((item) => item.is_default) ?? addresses.data[0];
    if (preferred && !addressId) setAddressId(preferred.id);
    if (addresses.data.length === 0) setUseNewAddress(true);
  }, [addresses.data, addressId]);

  const lines = useMemo<CheckoutLinePreview[]>(() => {
    if (direct) {
      const product = directProduct.data;
      if (!product) return [];
      return [
        {
          id: product.id,
          name: product.name,
          sku: product.sku,
          quantity: direct.quantity,
          price: product.price,
          currency: product.currency,
          product_type: product.product_type,
        },
      ];
    }
    return cart.items.map((line) => ({
      id: line.product.id,
      name: line.product.name,
      sku: line.product.sku,
      quantity: line.quantity,
      price: line.product.price,
      currency: line.product.currency,
      product_type: line.product.product_type,
    }));
  }, [direct, directProduct.data, cart.items]);

  // Preview only — the server recomputes these numbers authoritatively.
  const totals = useMemo(
    () =>
      computeTotals(
        lines.map((line) => ({
          price: line.price,
          quantity: line.quantity,
          product_type: line.product_type,
        })),
      ),
    [lines],
  );

  const currency = lines[0]?.currency ?? 'SAR';
  const needsShipping = totals.has_physical;
  const cardEnabled = isCardPaymentConfigured();

  const placeOrder = useAction(async () => {
    setFieldErrors({});

    const payload: CheckoutInput = {
      payment_method: method,
      ...(direct ? { direct } : {}),
    };

    if (needsShipping) {
      if (useNewAddress || !addressId) {
        const parsed = addressSchema.omit({ is_default: true }).safeParse(address);
        if (!parsed.success) {
          setFieldErrors(formatZodErrors(parsed.error));
          throw new Error('Please complete the delivery address.');
        }
        payload.shipping_address = parsed.data;
        payload.save_address = saveAddress;
      } else {
        payload.address_id = addressId;
      }
    }

    const result = await orderService.checkout(payload);
    await refresh();

    // A card order is created first and paid second: the payment form needs a
    // real order to quote an amount from, and settlement needs one to attach to.
    if (method === 'card' && cardEnabled) {
      navigate(`/checkout/pay/${result.order.id}`, { replace: true });
      return result;
    }

    toast.success('Order placed', `Reference ${result.order.id.slice(0, 8).toUpperCase()}`);
    navigate(`/orders/${result.order.id}`, {
      replace: true,
      state: { paymentNotice: result.payment_notice, justPlaced: true },
    });
    return result;
  });

  if (direct && directProduct.loading) {
    return (
      <div className="page">
        <LoadingBlock label="Preparing checkout…" />
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="page page--narrow">
        <PageHeader eyebrow="Checkout" title="Checkout" />
        <EmptyState
          title="There is nothing to check out"
          message="Add something to your cart first, or use Buy now on a product page."
          action={
            <Button variant="primary" onClick={() => navigate('/explore')}>
              Explore the store
            </Button>
          }
        />
      </div>
    );
  }

  const setField = (key: keyof AddressInput) => (value: string) =>
    setAddress((current) => ({ ...current, [key]: value }));

  return (
    <div className="page page--wide">
      <PageHeader
        eyebrow="Checkout"
        title="Complete your order"
        lede={
          needsShipping
            ? 'Choose where it goes and how you would like to pay.'
            : 'Digital order — no address needed. Choose how you would like to pay.'
        }
      />

      <div className="checkout">
        <div className="checkout__main">
          {needsShipping ? (
            <Card padded>
              <div className="checkout__section-head">
                <h2 className="section-title">
                  <MapPin size={16} aria-hidden="true" /> Delivery address
                </h2>
                {addresses.data && addresses.data.length > 0 ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={useNewAddress ? undefined : <Plus size={14} />}
                    onClick={() => setUseNewAddress((value) => !value)}
                  >
                    {useNewAddress ? 'Use a saved address' : 'New address'}
                  </Button>
                ) : null}
              </div>

              {addresses.loading ? (
                <LoadingBlock label="Loading saved addresses…" />
              ) : !useNewAddress && addresses.data && addresses.data.length > 0 ? (
                <ul className="addr-list">
                  {addresses.data.map((item) => (
                    <li key={item.id}>
                      <label className="addr-option" data-selected={addressId === item.id ? 'true' : undefined}>
                        <input
                          type="radio"
                          name="address"
                          value={item.id}
                          checked={addressId === item.id}
                          onChange={() => setAddressId(item.id)}
                        />
                        <span>
                          <strong>{item.full_name}</strong>
                          {item.is_default ? <Badge tone="accent">Default</Badge> : null}
                          <span className="addr-option__lines">
                            {[item.street, item.building, item.district, item.city, item.country]
                              .filter(Boolean)
                              .join(', ')}
                            {item.postal_code ? ` · ${item.postal_code}` : ''}
                          </span>
                          <span className="addr-option__phone u-mono">{item.phone}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="form-grid">
                  <Input
                    label="Full name"
                    required
                    value={address.full_name}
                    onChange={(event) => setField('full_name')(event.target.value)}
                    error={fieldErrors.full_name}
                    autoComplete="name"
                  />
                  <Input
                    label="Phone"
                    required
                    value={address.phone}
                    onChange={(event) => setField('phone')(event.target.value)}
                    error={fieldErrors.phone}
                    autoComplete="tel"
                    inputMode="tel"
                  />
                  <Input
                    label="Country"
                    required
                    value={address.country}
                    onChange={(event) => setField('country')(event.target.value)}
                    error={fieldErrors.country}
                    autoComplete="country-name"
                  />
                  <Input
                    label="City"
                    required
                    value={address.city}
                    onChange={(event) => setField('city')(event.target.value)}
                    error={fieldErrors.city}
                    autoComplete="address-level2"
                  />
                  <Input
                    label="District"
                    value={address.district ?? ''}
                    onChange={(event) => setField('district')(event.target.value)}
                    error={fieldErrors.district}
                    autoComplete="address-level3"
                  />
                  <Input
                    label="Street"
                    required
                    value={address.street}
                    onChange={(event) => setField('street')(event.target.value)}
                    error={fieldErrors.street}
                    autoComplete="address-line1"
                  />
                  <Input
                    label="Building"
                    value={address.building ?? ''}
                    onChange={(event) => setField('building')(event.target.value)}
                    error={fieldErrors.building}
                    autoComplete="address-line2"
                  />
                  <Input
                    label="Postal code"
                    value={address.postal_code ?? ''}
                    onChange={(event) => setField('postal_code')(event.target.value)}
                    error={fieldErrors.postal_code}
                    autoComplete="postal-code"
                    inputMode="numeric"
                  />
                  <div className="form-grid__full">
                    <Checkbox
                      checked={saveAddress}
                      onChange={setSaveAddress}
                      label="Save this address to my account for next time"
                    />
                  </div>
                </div>
              )}
            </Card>
          ) : (
            <Card padded>
              <h2 className="section-title">Digital delivery</h2>
              <p className="notice notice--info">
                <Info size={16} className="notice__icon" aria-hidden="true" />
                <span>
                  Everything in this order is delivered digitally, so there is no address and no
                  delivery fee. Your codes are reserved as soon as the order is created and appear on
                  the order page once payment is confirmed.
                </span>
              </p>
            </Card>
          )}

          <Card padded>
            <h2 className="section-title">Payment method</h2>

            <div className="pay-options">
              <button
                type="button"
                className="pay-option"
                data-selected={method === 'cash' ? 'true' : undefined}
                onClick={() => setMethod('cash')}
              >
                <Banknote size={20} aria-hidden="true" />
                <span>
                  <strong>Cash on delivery</strong>
                  <small>Pay the courier when your order arrives.</small>
                </span>
              </button>

              <button
                type="button"
                className="pay-option"
                data-selected={method === 'card' ? 'true' : undefined}
                data-disabled={!cardEnabled ? 'true' : undefined}
                aria-disabled={!cardEnabled}
                onClick={() => cardEnabled && setMethod('card')}
              >
                <CreditCard size={20} aria-hidden="true" />
                <span>
                  <strong>Card</strong>
                  <small>
                    {cardEnabled
                      ? 'Mada, Visa, Mastercard, Amex, UnionPay — secured by Moyasar.'
                      : 'Unavailable — no payment gateway is configured.'}
                  </small>
                </span>
              </button>
            </div>

            {method === 'card' && cardEnabled ? (
              <p className={`notice ${isCardPaymentTestMode() ? 'notice--info' : ''}`.trim()}>
                <Info size={16} className="notice__icon" aria-hidden="true" />
                <span>
                  Your order is created first, then you enter your card on Moyasar's secure form —
                  techPlus never sees your card details. The order is marked paid only after our
                  server verifies the payment with Moyasar.
                  {isCardPaymentTestMode() ? (
                    <>
                      {' '}
                      <strong>Sandbox mode:</strong> test keys are configured, so no real money moves.
                    </>
                  ) : null}
                </span>
              </p>
            ) : method === 'card' ? (
              <p className="notice notice--warning">
                <Info size={16} className="notice__icon" aria-hidden="true" />
                <span>
                  <strong>Card payment is unavailable.</strong> No publishable key is configured, so
                  the card form cannot be shown. Choose cash on delivery, or set
                  <span className="u-mono"> MOYASAR_PUBLISHABLE_KEY</span> and restart.
                </span>
              </p>
            ) : (
              <p className="notice">
                <Info size={16} className="notice__icon" aria-hidden="true" />
                <span>
                  Cash orders are recorded as awaiting payment until the money is collected.
                  {totals.has_digital
                    ? ' Digital codes in this order stay reserved for you until then.'
                    : ''}
                </span>
              </p>
            )}
          </Card>
        </div>

        <aside className="checkout__aside">
          <Card padded>
            <h2 className="section-title">Order summary</h2>

            <ul className="checkout__lines">
              {lines.map((line) => (
                <li key={line.id}>
                  <span className="checkout__line-name">
                    {line.name}
                    <small className="u-mono">
                      {line.sku} · ×{line.quantity}
                    </small>
                  </span>
                  <span className="checkout__line-price">
                    {formatCurrency(line.price * line.quantity, line.currency)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="kv">
              <span className="kv__key">Subtotal</span>
              <span className="kv__value">{formatCurrency(totals.subtotal, currency)}</span>
            </div>
            <div className="kv">
              <span className="kv__key">
                Delivery
                <br />
                <small className="u-muted">
                  {totals.has_physical ? `Flat ${DELIVERY_FEE_SAR} SAR` : 'Digital only'}
                </small>
              </span>
              <span className="kv__value">{formatCurrency(totals.delivery_fee, currency)}</span>
            </div>
            <div className="kv kv--total">
              <span className="kv__key">Total</span>
              <span className="kv__value">{formatCurrency(totals.total, currency)}</span>
            </div>

            {placeOrder.error ? (
              <p className="notice notice--danger" role="alert">
                <Info size={16} className="notice__icon" aria-hidden="true" />
                <span>{placeOrder.error}</span>
              </p>
            ) : null}

            <Button
              variant="primary"
              size="lg"
              block
              loading={placeOrder.pending}
              onClick={() => void placeOrder.run()}
            >
              {method === 'card' && cardEnabled ? 'Continue to payment' : 'Place order'}
            </Button>

            <p className="checkout__fineprint">
              Prices and stock are re-checked on our server before the order is created. If anything
              has changed you will be told before the order exists.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
