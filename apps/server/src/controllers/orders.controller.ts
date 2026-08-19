import type { Request, Response } from 'express';
import type { CheckoutInput } from '@estore/types';
import { getUser, getUserDb } from '../middleware/auth';
import { parseParamId } from '../middleware/validate';
import { checkout } from '../services/checkout.service';
import { cancelOrder, getOrderDetail, listOrders } from '../services/orders.service';
import { created, ok } from '../utils/respond';

export async function placeOrder(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const result = await checkout(getUserDb(req), user.id, req.body as CheckoutInput);
  created(res, result);
}

export async function readOrders(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  ok(res, await listOrders(getUserDb(req), user.id));
}

export async function readOrder(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const orderId = parseParamId(req.params.orderId, 'order id');
  ok(res, await getOrderDetail(getUserDb(req), user.id, orderId));
}

export async function abandonOrder(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const orderId = parseParamId(req.params.orderId, 'order id');
  ok(res, await cancelOrder(getUserDb(req), user.id, orderId));
}
