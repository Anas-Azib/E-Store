import type { ChatMessageInput, ChatReply } from '@estore/types';

type ChatProduct = NonNullable<ChatReply['products']>[number];
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { FAQ_ENTRIES, FAQ_SUGGESTIONS } from './faq';
import { listProducts } from './catalog.service';

const PRODUCT_INTENT = /\b(find|show|looking for|recommend|need|want|buy|search|price of|cheapest)\b/i;

function scoreEntry(message: string, keywords: string[]): number {
  const lower = message.toLowerCase();
  let score = 0;
  for (const keyword of keywords) {
    if (lower.includes(keyword.toLowerCase())) score += keyword.includes(' ') ? 3 : 2;
  }
  return score;
}

/** Deterministic local assistant — always available, no API key required. */
async function answerFromKnowledgeBase(message: string): Promise<ChatReply> {
  const ranked = FAQ_ENTRIES.map((entry) => ({ entry, score: scoreEntry(message, entry.keywords) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  const products = PRODUCT_INTENT.test(message) || !best ? await searchProducts(message) : [];

  if (!best && products.length === 0) {
    return {
      reply:
        "I can help with delivery, payments, digital codes, returns and finding products. Try asking something like “what is the delivery fee?” or “show me GPUs”.",
      source: 'faq',
      suggestions: FAQ_SUGGESTIONS,
    };
  }

  const reply = best
    ? best.entry.answer
    : `Here ${products.length === 1 ? 'is a product' : 'are some products'} that match what you asked for.`;

  return {
    reply,
    source: 'faq',
    suggestions: ranked
      .slice(1, 4)
      .map((item) => item.entry.question)
      .concat(FAQ_SUGGESTIONS)
      .filter((value, index, all) => all.indexOf(value) === index)
      .slice(0, 3),
    ...(products.length > 0 ? { products } : {}),
  };
}

async function searchProducts(message: string): Promise<ChatProduct[]> {
  const term = message
    .replace(/[^a-z0-9\s-]/gi, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word.toLowerCase()))
    .slice(0, 4)
    .join(' ');

  if (!term) return [];

  try {
    const result = await listProducts({ q: term, page: 1, page_size: 4 });
    return result.items.map((product) => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      currency: product.currency,
    }));
  } catch (error) {
    logger.warn('chat: product lookup failed', {
      message: error instanceof Error ? error.message : String(error),
    });
    return [];
  }
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'you', 'can', 'how', 'what', 'are', 'does', 'with', 'have', 'want',
  'need', 'looking', 'find', 'show', 'please', 'about', 'from', 'your', 'store', 'buy',
  'recommend', 'best', 'cheap', 'cheapest', 'price', 'some', 'any', 'get',
]);

const SYSTEM_PROMPT = `You are the assistant for techPlus, an online technology store that sells PC hardware (CPUs, GPUs, RAM, motherboards, storage, power supplies, cases, cooling) and digital goods (software and Windows keys, game keys, gift cards, store credit, discount cards).

Facts you must not contradict:
- Delivery is a flat 10 SAR on any order containing physical products; digital-only orders are free.
- A digital code is reserved at checkout and revealed to the buyer only once that order's payment is confirmed.
- Checkout accepts card or cash on delivery. Card processing requires a payment gateway; if none is configured no card is charged and the order is recorded as awaiting payment.
- Totals and stock are always recalculated on the server.

Answer in at most three sentences. Never invent prices, stock levels, tracking numbers or delivery dates.`;

async function answerWithAi(input: ChatMessageInput): Promise<ChatReply | null> {
  if (!env.ai.isConfigured || !env.ai.apiKey) return null;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': env.ai.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: env.ai.model,
        max_tokens: 400,
        system: SYSTEM_PROMPT,
        messages: [
          ...(input.history ?? []).map((entry) => ({ role: entry.role, content: entry.content })),
          { role: 'user', content: input.message },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      logger.warn('chat: AI provider returned an error', { status: response.status });
      return null;
    }

    const payload = (await response.json()) as { content?: Array<{ type: string; text?: string }> };
    const text = (payload.content ?? [])
      .filter((block) => block.type === 'text' && block.text)
      .map((block) => block.text as string)
      .join('\n')
      .trim();

    if (!text) return null;

    return {
      reply: text,
      source: 'ai',
      suggestions: FAQ_SUGGESTIONS.slice(0, 3),
      products: await searchProducts(input.message),
    };
  } catch (error) {
    logger.warn('chat: AI provider unreachable', {
      message: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Uses the configured AI provider when one exists and falls back to the local
 * knowledge base otherwise — the assistant is never broken, and never pretends
 * to be an AI when it is not.
 */
export async function replyToMessage(input: ChatMessageInput): Promise<ChatReply> {
  const aiReply = await answerWithAi(input);
  if (aiReply) return aiReply;
  return answerFromKnowledgeBase(input.message);
}
