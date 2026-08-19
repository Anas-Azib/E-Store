import { useState } from 'react';
import { ExternalLink, Info, Mail, MessageSquare, Send } from 'lucide-react';
import { Button, Card, Input, Textarea, useToast } from '@estore/ui';
import type { ContactInput, ContactResult } from '@estore/types';
import { contactSchema, formatZodErrors } from '@estore/types';
import { getErrorMessage } from '@estore/utils';
import { usePageMeta } from '../hooks/usePageMeta';
import { supportService } from '../services';
import { config } from '../lib/env';
import { useAuth } from '../store/AuthProvider';
import { PageHeader } from '../components/common/PageHeader';
import { useUI } from '../store/UIProvider';

export function ContactPage() {
  const toast = useToast();
  const { profile, user } = useAuth();
  const { toggleChat } = useUI();

  const [values, setValues] = useState<ContactInput>({
    name: profile?.full_name ?? '',
    email: profile?.email ?? user?.email ?? '',
    subject: '',
    message: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ContactResult | null>(null);

  usePageMeta('Contact — techPlus', 'Get in touch with the techPlus support team.');

  const setField = (key: keyof ContactInput) => (value: string) =>
    setValues((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(formatZodErrors(parsed.error));
      return;
    }

    setPending(true);
    try {
      const response = await supportService.contact(parsed.data, config.supportEmail);
      setResult(response);
      // `message` carries a mailto: link — opening it hands the message to the
      // customer's own mail client, which is the only path that actually sends.
      window.location.href = response.message;
    } catch (error) {
      toast.error('Could not open your mail app', getErrorMessage(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="page page--narrow">
      <PageHeader
        eyebrow="Support"
        title="Contact techPlus"
        lede="Order questions, returns, or something wrong with a digital code — tell us what happened."
      />

      {result ? (
        <p className="notice notice--info" role="status">
          <Info size={16} className="notice__icon" aria-hidden="true" />
          <span>
            Your message has been handed to your email app, addressed to{' '}
            <strong>{config.supportEmail}</strong> with reference{' '}
            <span className="u-mono">{result.reference}</span>. It is not sent until you press send
            there.
            <br />
            <a className="link-inline" href={result.message}>
              Open it again <ExternalLink size={12} aria-hidden="true" />
            </a>
          </span>
        </p>
      ) : null}

      <Card padded>
        <form className="u-stack" style={{ gap: 'var(--space-4)' }} onSubmit={submit} noValidate>
          <div className="form-grid">
            <Input
              label="Your name"
              required
              value={values.name}
              onChange={(event) => setField('name')(event.target.value)}
              error={errors.name}
              autoComplete="name"
            />
            <Input
              label="Email"
              type="email"
              required
              value={values.email}
              onChange={(event) => setField('email')(event.target.value)}
              error={errors.email}
              autoComplete="email"
            />
          </div>

          <Input
            label="Subject"
            required
            placeholder="Order #A1B2C3D4 — wrong item delivered"
            value={values.subject}
            onChange={(event) => setField('subject')(event.target.value)}
            error={errors.subject}
          />

          <Textarea
            label="Message"
            required
            rows={7}
            placeholder="Include your order reference and what you would like us to do."
            value={values.message}
            onChange={(event) => setField('message')(event.target.value)}
            error={errors.message}
          />

          <div className="u-row" style={{ gap: 'var(--space-3)' }}>
            <Button type="submit" variant="primary" loading={pending} rightIcon={<Send size={15} />}>
              Compose message
            </Button>
            <Button type="button" variant="ghost" onClick={toggleChat} leftIcon={<MessageSquare size={15} />}>
              Ask the assistant instead
            </Button>
          </div>
        </form>
      </Card>

      <Card padded style={{ marginTop: 'var(--space-5)' }}>
        <h2 className="section-title">
          <Mail size={16} aria-hidden="true" /> About this form
        </h2>
        <p className="u-muted" style={{ fontSize: 'var(--text-sm)', lineHeight: 'var(--leading-relaxed)' }}>
          techPlus runs without an application server, so there is nothing here that could send an
          email on your behalf — and a form that quietly discarded your message while showing
          “sent” would be a lie. Instead this validates what you wrote, gives it a reference, and
          hands it to your own mail app addressed to our support inbox. You stay in control of when
          it actually goes.
        </p>
      </Card>
    </div>
  );
}
