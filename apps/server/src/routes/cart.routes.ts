import { Router } from 'express';
import { cartAddSchema, cartUpdateSchema } from '@estore/types';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { rateLimit } from '../middleware/rateLimit';
import {
  addItem,
  emptyCart,
  readCart,
  removeItem,
  updateItem,
} from '../controllers/cart.controller';

export const cartRouter = Router();

cartRouter.use(requireAuth);
cartRouter.use(rateLimit({ windowMs: 60_000, max: 120 }));

cartRouter.get('/', asyncHandler(readCart));
cartRouter.post('/items', validate(cartAddSchema), asyncHandler(addItem));
cartRouter.patch('/items/:itemId', validate(cartUpdateSchema), asyncHandler(updateItem));
cartRouter.delete('/items/:itemId', asyncHandler(removeItem));
cartRouter.delete('/', asyncHandler(emptyCart));
