import type { ChatMessageInput, ChatReply, ContactInput, ContactResult } from '@estore/types';
import { shortId } from '@estore/utils';
import { FAQ_ENTRIES, FAQ_SUGGESTIONS, type FaqEntry } from '../data/faq';
import { catalogService } from './index';

/**
 * Support features run entirely in the browser.
 *
 * There is no server to hold an AI provider key, and putting one in a client
 * bundle would hand it to anyone who opened devtools — so the assistant is the
 * deterministic knowledge base, and it says so in the UI rather than pretending
 * to be an AI.
 */

const PRODUCT_INTENT = /\b(find|show|looking for|recommend|need|want|buy|search|price of|cheapest)\b/i;

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'you', 'can', 'how', 'what', 'are', 'does', 'with', 'have', 'want',
  'need', 'looking', 'find', 'show', 'please', 'about', 'from', 'your', 'store', 'buy',
  'recommend', 'best', 'cheap', 'cheapest', 'price', 'some', 'any', 'get',
]);

function scoreEntry(message: string, entry: FaqEntry): number {
  const lower = message.toLowerCase();
  let score = 0;

  for (const keyword of entry.keywords) {
    if (lower.includes(keyword.toLowerCase())) score += keyword.includes(' ') ? 3 : 2;
  }

  // Overlap with the question itself breaks ties between entries that share a
  // keyword — "what is the delivery fee" should beat the generic delivery entry.
  const questionWords = entry.question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter((word) => word.length > 3 && !STOP_WORDS.has(word));

  if (questionWords.length > 0) {
    const hits = questionWords.filter((word) => lower.includes(word)).length;
    score += Math.round((hits / questionWords.length) * 6);
  }

  return score;
}

async function searchProducts(message: string): Promise<ChatReply['products']> {
  const term = message
    .replace(/[^a-z0-9\s-]/gi, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word.toLowerCase()))
    .slice(0, 4)
    .join(' ');

  if (!term) return [];

  try {
    const result = await catalogService.products({ q: term, page: 1, page_size: 4 });
    return result.items.map((product) => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      currency: product.currency,
    }));
  } catch {
    return [];
  }
}

export const supportService = {
  faq: async (): Promise<FaqEntry[]> => FAQ_ENTRIES,

  chat: async (input: ChatMessageInput): Promise<ChatReply> => {
    const ranked = FAQ_ENTRIES.map((entry) => ({ entry, score: scoreEntry(input.message, entry) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);

    const best = ranked[0];
    const products =
      PRODUCT_INTENT.test(input.message) || !best ? await searchProducts(input.message) : [];

    if (!best && (!products || products.length === 0)) {
      return {
        reply:
          'I can help with delivery, payments, digital codes, returns and finding products. Try asking something like “what is the delivery fee?” or “show me GPUs”.',
        source: 'faq',
        suggestions: FAQ_SUGGESTIONS,
      };
    }

    return {
      reply: best
        ? best.entry.answer
        : `Here ${products && products.length === 1 ? 'is a product' : 'are some products'} that match what you asked for.`,
      source: 'faq',
      suggestions: ranked
        .slice(1, 4)
        .map((item) => item.entry.question)
        .concat(FAQ_SUGGESTIONS)
        .filter((value, index, all) => all.indexOf(value) === index)
        .slice(0, 3),
      ...(products && products.length > 0 ? { products } : {}),
    };
  },

  /**
   * Builds a `mailto:` message rather than claiming to have sent anything.
   * With no mail service in the stack this is the only delivery path that
   * genuinely works, and the caller tells the customer exactly what happened.
   */
  contact: async (input: ContactInput, supportEmail: string): Promise<ContactResult> => {
    const reference = shortId(
      `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}-0000-0000-000000000000`,
    );

    const body = [
      input.message,
      '',
      '—',
      `From: ${input.name} <${input.email}>`,
      `Reference: ${reference}`,
    ].join('\n');

    const href = `mailto:${supportEmail}?subject=${encodeURIComponent(
      `[${reference}] ${input.subject}`,
    )}&body=${encodeURIComponent(body)}`;

    return {
      delivered: false,
      reference,
      message: href,
    };
  },
};
