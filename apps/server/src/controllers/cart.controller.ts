import type { Request, Response } from 'express';
import type { CartAddInput, CartUpdateInput } from '@estore/types';
import { getUser, getUserDb } from '../middleware/auth';
import { parseParamId } from '../middleware/validate';
import {
  addToCart,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from '../services/cart.service';
import { ok } from '../utils/respond';

export async function readCart(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  ok(res, await getCart(getUserDb(req), user.id));
}

export async function addItem(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const body = req.body as CartAddInput;
  ok(res, await addToCart(getUserDb(req), user.id, body.product_id, body.quantity), 201);
}

export async function updateItem(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const itemId = parseParamId(req.params.itemId, 'cart item');
  const body = req.body as CartUpdateInput;
  ok(res, await updateCartItem(getUserDb(req), user.id, itemId, body.quantity));
}

export async function removeItem(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const itemId = parseParamId(req.params.itemId, 'cart item');
  ok(res, await removeCartItem(getUserDb(req), user.id, itemId));
}

export async function emptyCart(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  ok(res, await clearCart(getUserDb(req), user.id));
}
