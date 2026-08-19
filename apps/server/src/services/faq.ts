import { DELIVERY_FEE_SAR } from '@estore/types';

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  category: 'delivery' | 'payment' | 'digital' | 'account' | 'returns' | 'support' | 'general';
}

/**
 * Structured so it can move into the database later without touching the UI:
 * the storefront and the assistant both read this same list.
 */
export const FAQ_ENTRIES: FaqEntry[] = [
  {
    id: 'delivery-how',
    question: 'How does delivery work?',
    answer:
      'Physical hardware is packed and dispatched from our warehouse after your order is confirmed. You can follow the order status — confirmed, processing, shipped, delivered — from your account at any time.',
    keywords: ['delivery', 'shipping', 'ship', 'dispatch', 'courier', 'arrive', 'when'],
    category: 'delivery',
  },
  {
    id: 'delivery-fee',
    question: 'What is the delivery fee?',
    answer: `Delivery is a flat ${DELIVERY_FEE_SAR} SAR on any order containing physical hardware, no matter how many items you buy. Digital-only orders have no delivery fee at all.`,
    keywords: ['fee', 'delivery cost', 'shipping cost', 'how much', 'charge', 'sar', 'free'],
    category: 'delivery',
  },
  {
    id: 'digital-instant',
    question: 'Are digital products delivered instantly?',
    answer:
      'Your code is reserved for you the moment you place the order, so nobody else can receive it. It is revealed on your order page as soon as the payment on that order is confirmed. Until then the order shows as awaiting payment.',
    keywords: ['instant', 'digital', 'immediately', 'code', 'key', 'fast', 'download'],
    category: 'digital',
  },
  {
    id: 'digital-keys',
    question: 'How do digital keys work?',
    answer:
      'Every key in our inventory is unique. When you buy, one key is taken out of circulation and tied to your order, and only you can see it — it appears under “Digital delivery” on the order page along with redemption instructions.',
    keywords: ['key', 'keys', 'activation', 'redeem', 'license', 'gift card', 'code'],
    category: 'digital',
  },
  {
    id: 'payment-methods',
    question: 'What payment methods are supported?',
    answer:
      'You can choose card or cash on delivery at checkout. Card processing needs a payment gateway to be connected to this store — until one is configured, card orders are recorded as awaiting payment and no card is charged.',
    keywords: ['payment', 'pay', 'card', 'cash', 'visa', 'mada', 'method', 'checkout'],
    category: 'payment',
  },
  {
    id: 'returns',
    question: 'Can I return a physical product?',
    answer:
      'Unopened hardware can be returned within 14 days of delivery in its original packaging. Digital codes cannot be returned once revealed, because they are single-use. Contact support to start a return.',
    keywords: ['return', 'refund', 'exchange', 'warranty', 'broken', 'faulty'],
    category: 'returns',
  },
  {
    id: 'order-track',
    question: 'Where can I see my orders?',
    answer:
      'Open Account from the sidebar and choose Orders. Every order shows its items, totals, payment status and — for digital purchases — your codes once the payment is confirmed.',
    keywords: ['order', 'orders', 'track', 'history', 'status', 'my account'],
    category: 'account',
  },
  {
    id: 'account-create',
    question: 'Do I need an account to buy?',
    answer:
      'Yes. An account keeps your cart, addresses and order history together, and it is how we make sure a digital code is only ever shown to the person who bought it. Signing up takes an email and a password.',
    keywords: ['account', 'sign up', 'register', 'login', 'sign in', 'password'],
    category: 'account',
  },
  {
    id: 'categories',
    question: 'What do you sell?',
    answer:
      'Two families of products. Physical hardware: CPUs, GPUs, RAM, motherboards, storage, power supplies, cases and cooling. Digital goods: software and Windows keys, game keys, gift cards, store credit and discount cards.',
    keywords: ['sell', 'products', 'catalogue', 'catalog', 'categories', 'what', 'stock', 'range'],
    category: 'general',
  },
  {
    id: 'stock',
    question: 'How do I know something is in stock?',
    answer:
      'Every product card shows its live stock state. Stock is checked again on our server when you check out, so an item can never be oversold — if the last unit goes while you are deciding, checkout will tell you before anything is charged.',
    keywords: ['stock', 'available', 'availability', 'sold out', 'out of stock'],
    category: 'general',
  },
  {
    id: 'support',
    question: 'How do I contact support?',
    answer:
      'Use the Contact page and describe the issue with your order number. Support requests are routed to the store team.',
    keywords: ['support', 'contact', 'help', 'email', 'phone', 'talk', 'human'],
    category: 'support',
  },
  {
    id: 'checkout-steps',
    question: 'How does checkout work?',
    answer:
      'Pick your items, open the cart and choose Proceed to Checkout. If your order contains hardware you choose a delivery address, then a payment method. Our server recalculates every total before the order is created — the price you are charged is never decided by your browser.',
    keywords: ['checkout', 'buy', 'purchase', 'how to order', 'cart', 'basket'],
    category: 'payment',
  },
];

export const FAQ_SUGGESTIONS = [
  'What is the delivery fee?',
  'How do digital keys work?',
  'What payment methods are supported?',
  'Can I return a product?',
];
