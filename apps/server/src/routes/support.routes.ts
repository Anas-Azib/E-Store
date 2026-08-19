import { Router } from 'express';
import { chatMessageSchema, contactSchema } from '@estore/types';
import { asyncHandler } from '../utils/asyncHandler';
import { validate } from '../middleware/validate';
import { rateLimit } from '../middleware/rateLimit';
import { postChat, postContact, readFaq } from '../controllers/support.controller';

export const supportRouter = Router();

supportRouter.get('/faq', asyncHandler(readFaq));
supportRouter.post(
  '/contact',
  rateLimit({ windowMs: 60_000, max: 5 }),
  validate(contactSchema),
  asyncHandler(postContact),
);
supportRouter.post(
  '/chat',
  rateLimit({ windowMs: 60_000, max: 30 }),
  validate(chatMessageSchema),
  asyncHandler(postChat),
);
