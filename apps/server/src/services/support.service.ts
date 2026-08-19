import type { ContactInput, ContactResult } from '@estore/types';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { shortId } from '@estore/utils';

/**
 * Records a support request.
 *
 * No email provider is wired up in this deployment, so the message is written
 * to the server log and the caller is told plainly that nothing was emailed.
 * Swap the body of this function for a real provider call and flip
 * `env.support.isConfigured` to make it a genuine delivery path.
 */
export async function submitContactRequest(input: ContactInput): Promise<ContactResult> {
  const reference = shortId(
    `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}-0000-0000-000000000000`,
  );

  logger.info('contact request received', {
    reference,
    name: input.name,
    email: input.email,
    subject: input.subject,
  });

  if (!env.support.isConfigured) {
    return {
      delivered: false,
      reference,
      message:
        'No email service is connected to this store yet, so this message was not sent to anyone. Your reference is recorded in the server log — connect an email provider to enable real delivery.',
    };
  }

  return {
    delivered: true,
    reference,
    message: 'Thanks — your message is on its way to our support team.',
  };
}
