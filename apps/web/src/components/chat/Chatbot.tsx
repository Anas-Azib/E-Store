import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { Button, IconButton, useGsapContext } from '@estore/ui';
import type { ChatReply } from '@estore/types';
import { formatCurrency, getErrorMessage } from '@estore/utils';
import { gsap, prefersReducedMotion } from '../../lib/gsap';
import { supportService } from '../../services';
import { useUI } from '../../store/UIProvider';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  products?: ChatReply['products'];
  suggestions?: string[];
}

const GREETING: Message = {
  id: 'greeting',
  role: 'assistant',
  content:
    "Hi — I'm the techPlus assistant. Ask me about delivery, payment, digital codes or returns, or tell me what part you're looking for.",
  suggestions: ['What is the delivery fee?', 'How do digital keys work?', 'Show me GPUs'],
};

/**
 * Floating store assistant.
 *
 * It talks to `POST /api/support/chat`, which answers from a local FAQ
 * knowledge base by default and from a configured AI provider when one exists.
 * There is no state in which the button opens a broken chat.
 */
export function Chatbot() {
  const { chatOpen, toggleChat, closeChat, enteredStore } = useUI();
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [source, setSource] = useState<'faq' | 'ai'>('faq');

  useGsapContext(
    () => {
      if (!chatOpen || prefersReducedMotion()) return;
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, y: 24, scale: 0.97 },
        { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'power3.out' },
      );
    },
    panelRef,
    [chatOpen],
  );

  useEffect(() => {
    if (!chatOpen) return;
    inputRef.current?.focus();
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [chatOpen, messages]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || pending) return;

      const userMessage: Message = { id: `u-${Date.now()}`, role: 'user', content: trimmed };
      setMessages((current) => [...current, userMessage]);
      setDraft('');
      setPending(true);

      try {
        const history = messages
          .filter((message) => message.id !== 'greeting')
          .slice(-8)
          .map((message) => ({ role: message.role, content: message.content }));

        const reply = await supportService.chat({ message: trimmed, history });
        setSource(reply.source);
        setMessages((current) => [
          ...current,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: reply.reply,
            ...(reply.products && reply.products.length > 0 ? { products: reply.products } : {}),
            ...(reply.suggestions.length > 0 ? { suggestions: reply.suggestions } : {}),
          },
        ]);
      } catch (error) {
        setMessages((current) => [
          ...current,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            content: `I could not reach the store service just now. ${getErrorMessage(error)}`,
          },
        ]);
      } finally {
        setPending(false);
      }
    },
    [messages, pending],
  );

  // The assistant belongs to the store, not to the opening experience.
  if (!enteredStore) return null;

  return (
    <>
      <button
        type="button"
        className="chat-fab"
        onClick={toggleChat}
        aria-expanded={chatOpen}
        aria-label={chatOpen ? 'Close the store assistant' : 'Open the store assistant'}
      >
        {chatOpen ? <X size={20} aria-hidden="true" /> : <MessageCircle size={20} aria-hidden="true" />}
      </button>

      {chatOpen ? (
        <div className="chat-panel" ref={panelRef} role="dialog" aria-label="Store assistant">
          <header className="chat-panel__head">
            <span className="chat-panel__avatar">
              <Bot size={17} aria-hidden="true" />
            </span>
            <div className="u-grow">
              <p className="chat-panel__title">techPlus assistant</p>
              <p className="chat-panel__status">
                {source === 'ai' ? 'AI assistant' : 'Store knowledge base'}
              </p>
            </div>
            <IconButton label="Close assistant" size="sm" onClick={closeChat}>
              <X size={16} aria-hidden="true" />
            </IconButton>
          </header>

          <div className="chat-panel__list" ref={listRef}>
            {messages.map((message) => (
              <div className="chat-msg" data-role={message.role} key={message.id}>
                <p className="chat-msg__bubble">{message.content}</p>

                {message.products && message.products.length > 0 ? (
                  <ul className="chat-products">
                    {message.products.map((product) => (
                      <li key={product.id}>
                        <Link to={`/product/${product.slug}`} onClick={closeChat}>
                          <span className="u-truncate">{product.name}</span>
                          <strong>{formatCurrency(product.price, product.currency)}</strong>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {message.suggestions && message.suggestions.length > 0 && !pending ? (
                  <div className="chat-suggestions">
                    {message.suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        className="es-chip"
                        onClick={() => void send(suggestion)}
                      >
                        <Sparkles size={11} aria-hidden="true" />
                        {suggestion}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}

            {pending ? (
              <div className="chat-msg" data-role="assistant">
                <p className="chat-msg__bubble chat-msg__bubble--typing" aria-live="polite">
                  <span />
                  <span />
                  <span />
                </p>
              </div>
            ) : null}
          </div>

          <form
            className="chat-panel__form"
            onSubmit={(event) => {
              event.preventDefault();
              void send(draft);
            }}
          >
            <input
              ref={inputRef}
              className="es-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about delivery, codes, or a part…"
              aria-label="Message the assistant"
              maxLength={1000}
            />
            <Button
              type="submit"
              variant="primary"
              disabled={!draft.trim() || pending}
              aria-label="Send message"
            >
              <Send size={15} aria-hidden="true" />
            </Button>
          </form>
        </div>
      ) : null}
    </>
  );
}
