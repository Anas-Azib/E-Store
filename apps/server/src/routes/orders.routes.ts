import { Router } from 'express';
import { checkoutSchema } from '@estore/types';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { rateLimit } from '../middleware/rateLimit';
import {
  abandonOrder,
  placeOrder,
  readOrder,
  readOrders,
} from '../controllers/orders.controller';

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

ordersRouter.get('/', asyncHandler(readOrders));
ordersRouter.get('/:orderId', asyncHandler(readOrder));
ordersRouter.post(
  '/',
  rateLimit({ windowMs: 60_000, max: 10 }),
  validate(checkoutSchema),
  asyncHandler(placeOrder),
);
ordersRouter.post('/:orderId/cancel', asyncHandler(abandonOrder));
