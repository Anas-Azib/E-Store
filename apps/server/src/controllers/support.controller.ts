import type { Request, Response } from 'express';
import type { ChatMessageInput, ContactInput } from '@estore/types';
import { FAQ_ENTRIES } from '../services/faq';
import { replyToMessage } from '../services/chat.service';
import { submitContactRequest } from '../services/support.service';
import { ok } from '../utils/respond';

export async function readFaq(_req: Request, res: Response): Promise<void> {
  ok(res, FAQ_ENTRIES);
}

export async function postContact(req: Request, res: Response): Promise<void> {
  ok(res, await submitContactRequest(req.body as ContactInput));
}

export async function postChat(req: Request, res: Response): Promise<void> {
  ok(res, await replyToMessage(req.body as ChatMessageInput));
}
