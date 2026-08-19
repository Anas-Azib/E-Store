import type { TypedSupabaseClient } from '@estore/database';
import type {
  Address,
  AddressInput,
  Profile,
  ProfileUpdateInput,
  UserSettings,
  UserSettingsInput,
} from '@estore/types';
import { AppError } from '@estore/utils';
import { serviceClient } from '../config/supabase';
import { logger } from '../utils/logger';
import { throwSupabaseError } from '../utils/supabaseError';

/**
 * Returns the caller's profile, creating it on first use.
 *
 * Supabase Auth owns identity; `profiles` only mirrors the display data. A
 * database trigger normally creates the row on sign-up — this is the safety net
 * for projects where that trigger has not been installed.
 */
export async function getProfile(
  db: TypedSupabaseClient,
  userId: string,
  fallbackEmail: string | null,
): Promise<Profile> {
  const { data, error } = await db.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throwSupabaseError(error, { operation: 'getProfile' });
  if (data) return data;

  const now = new Date().toISOString();
  const { data: created, error: createError } = await serviceClient()
    .from('profiles')
    .upsert(
      { id: userId, email: fallbackEmail, created_at: now, updated_at: now },
      { onConflict: 'id' },
    )
    .select('*')
    .single();

  if (createError) throwSupabaseError(createError, { operation: 'getProfile:create' });
  logger.info('created missing profile row', { userId });
  return created;
}

export async function updateProfile(
  db: TypedSupabaseClient,
  userId: string,
  input: ProfileUpdateInput,
): Promise<Profile> {
  const { data, error } = await db
    .from('profiles')
    .update({
      full_name: input.full_name,
      phone: input.phone?.trim() ? input.phone.trim() : null,
      avatar_url: input.avatar_url?.trim() ? input.avatar_url.trim() : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select('*')
    .maybeSingle();

  if (error) throwSupabaseError(error, { operation: 'updateProfile' });
  if (!data) throw AppError.notFound('Your profile could not be found.');
  return data;
}

const DEFAULT_SETTINGS = { notifications: true, theme: 'system' as const };

export async function getSettings(db: TypedSupabaseClient, userId: string): Promise<UserSettings> {
  const { data, error } = await db.from('user_settings').select('*').eq('user_id', userId).maybeSingle();
  if (error) throwSupabaseError(error, { operation: 'getSettings' });
  if (data) return data;

  const { data: created, error: createError } = await db
    .from('user_settings')
    .upsert({ user_id: userId, ...DEFAULT_SETTINGS }, { onConflict: 'user_id' })
    .select('*')
    .single();

  if (createError) throwSupabaseError(createError, { operation: 'getSettings:create' });
  return created;
}

export async function updateSettings(
  db: TypedSupabaseClient,
  userId: string,
  input: UserSettingsInput,
): Promise<UserSettings> {
  const { data, error } = await db
    .from('user_settings')
    .upsert(
      {
        user_id: userId,
        notifications: input.notifications,
        theme: input.theme,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('*')
    .single();

  if (error) throwSupabaseError(error, { operation: 'updateSettings' });
  return data;
}

export async function listAddresses(db: TypedSupabaseClient, userId: string): Promise<Address[]> {
  const { data, error } = await db
    .from('addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throwSupabaseError(error, { operation: 'listAddresses' });
  return data ?? [];
}

async function clearOtherDefaults(
  db: TypedSupabaseClient,
  userId: string,
  keepId?: string,
): Promise<void> {
  let query = db.from('addresses').update({ is_default: false }).eq('user_id', userId).eq('is_default', true);
  if (keepId) query = query.neq('id', keepId);
  const { error } = await query;
  if (error) logger.warn('could not clear previous default address', { message: error.message });
}

export async function createAddress(
  db: TypedSupabaseClient,
  userId: string,
  input: AddressInput,
): Promise<Address> {
  const existing = await listAddresses(db, userId);
  const shouldBeDefault = input.is_default ?? existing.length === 0;

  const { data, error } = await db
    .from('addresses')
    .insert({
      user_id: userId,
      full_name: input.full_name,
      phone: input.phone,
      country: input.country,
      city: input.city,
      district: input.district ?? null,
      street: input.street,
      building: input.building ?? null,
      postal_code: input.postal_code ?? null,
      is_default: shouldBeDefault,
    })
    .select('*')
    .single();

  if (error) throwSupabaseError(error, { operation: 'createAddress' });
  if (shouldBeDefault) await clearOtherDefaults(db, userId, data.id);
  return data;
}

export async function updateAddress(
  db: TypedSupabaseClient,
  userId: string,
  addressId: string,
  input: AddressInput,
): Promise<Address> {
  const { data, error } = await db
    .from('addresses')
    .update({
      full_name: input.full_name,
      phone: input.phone,
      country: input.country,
      city: input.city,
      district: input.district ?? null,
      street: input.street,
      building: input.building ?? null,
      postal_code: input.postal_code ?? null,
      ...(input.is_default !== undefined ? { is_default: input.is_default } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', addressId)
    .eq('user_id', userId)
    .select('*')
    .maybeSingle();

  if (error) throwSupabaseError(error, { operation: 'updateAddress' });
  if (!data) throw AppError.notFound('That address could not be found.');
  if (input.is_default) await clearOtherDefaults(db, userId, addressId);
  return data;
}

export async function deleteAddress(
  db: TypedSupabaseClient,
  userId: string,
  addressId: string,
): Promise<void> {
  const { error } = await db.from('addresses').delete().eq('id', addressId).eq('user_id', userId);
  if (error) throwSupabaseError(error, { operation: 'deleteAddress' });
}
