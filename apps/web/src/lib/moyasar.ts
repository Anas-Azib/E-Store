import { config } from './env';

/**
 * Loader and typings for Moyasar's official Payment Form.
 *
 * The form is Moyasar's own hosted widget: card details are entered into it and
 * sent directly to Moyasar. They never touch this application, its state, or
 * its backend, which is what keeps the store outside PCI scope.
 */

const MPF_VERSION = '1.16.0';
const MPF_CSS = `https://cdn.moyasar.com/mpf/${MPF_VERSION}/moyasar.css`;
const MPF_JS = `https://cdn.moyasar.com/mpf/${MPF_VERSION}/moyasar.js`;

export interface MoyasarInitOptions {
  element: string | HTMLElement;
  /** Minor units — halalas for SAR. Always an integer. */
  amount: number;
  currency: string;
  description: string;
  publishable_api_key: string;
  callback_url: string;
  methods?: string[];
  supported_networks?: string[];
  metadata?: Record<string, string>;
  language?: 'en' | 'ar';
  fixed_width?: boolean;
  on_completed?: (payment: { id: string; status: string }) => void | Promise<void>;
  on_failure?: (error: unknown) => void;
}

declare global {
  interface Window {
    Moyasar?: { init: (options: MoyasarInitOptions) => void };
  }
}

let loader: Promise<void> | null = null;

function loadStylesheet(): void {
  if (document.querySelector(`link[data-moyasar]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = MPF_CSS;
  link.dataset.moyasar = 'true';

  // Inserted FIRST, not appended. Appending puts Moyasar's sheet after the
  // app's, so any rule of equal specificity would win on source order and the
  // widget would keep its light theme. Loading it first makes the store's
  // styles the later — and therefore winning — declaration.
  document.head.insertBefore(link, document.head.firstChild);
}

/** Loads the widget once per page, reusing the same promise for every caller. */
export function loadMoyasar(): Promise<void> {
  if (window.Moyasar) return Promise.resolve();
  if (loader) return loader;

  loader = new Promise<void>((resolve, reject) => {
    loadStylesheet();

    const existing = document.querySelector<HTMLScriptElement>('script[data-moyasar]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('failed')));
      return;
    }

    const script = document.createElement('script');
    script.src = MPF_JS;
    script.async = true;
    script.dataset.moyasar = 'true';
    script.addEventListener('load', () => {
      if (window.Moyasar) resolve();
      else reject(new Error('The payment form loaded but did not initialise.'));
    });
    script.addEventListener('error', () => {
      loader = null; // let a retry try again
      reject(new Error('The payment form could not be loaded. Check your connection and retry.'));
    });
    document.head.appendChild(script);
  });

  return loader;
}

/** Card networks this store accepts, in the order Moyasar renders them. */
export const SUPPORTED_NETWORKS = ['mada', 'visa', 'mastercard', 'amex', 'unionpay'] as const;

export function moyasarPublishableKey(): string {
  return config.moyasarPublishableKey;
}
