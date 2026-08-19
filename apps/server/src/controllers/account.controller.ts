import type { Request, Response } from 'express';
import type { AddressInput, ProfileUpdateInput, UserSettingsInput } from '@estore/types';
import { getUser, getUserDb } from '../middleware/auth';
import { parseParamId } from '../middleware/validate';
import {
  createAddress,
  deleteAddress,
  getProfile,
  getSettings,
  listAddresses,
  updateAddress,
  updateProfile,
  updateSettings,
} from '../services/account.service';
import { serviceClient } from '../config/supabase';
import { created, noContent, ok } from '../utils/respond';

export async function readProfile(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const db = getUserDb(req);
  const [profile, settings] = await Promise.all([
    getProfile(db, user.id, user.email),
    getSettings(db, user.id),
  ]);

  // Admin membership is decided by the database, and the storefront uses it
  // only to offer a link to the dashboard.
  const { data: admin } = await serviceClient()
    .from('admin_users')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();

  ok(res, { profile, settings, admin_role: admin?.role ?? null });
}

export async function saveProfile(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  ok(res, await updateProfile(getUserDb(req), user.id, req.body as ProfileUpdateInput));
}

export async function readSettings(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  ok(res, await getSettings(getUserDb(req), user.id));
}

export async function saveSettings(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  ok(res, await updateSettings(getUserDb(req), user.id, req.body as UserSettingsInput));
}

export async function readAddresses(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  ok(res, await listAddresses(getUserDb(req), user.id));
}

export async function addAddress(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  created(res, await createAddress(getUserDb(req), user.id, req.body as AddressInput));
}

export async function editAddress(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const addressId = parseParamId(req.params.addressId, 'address id');
  ok(res, await updateAddress(getUserDb(req), user.id, addressId, req.body as AddressInput));
}

export async function removeAddress(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const addressId = parseParamId(req.params.addressId, 'address id');
  await deleteAddress(getUserDb(req), user.id, addressId);
  noContent(res);
}
