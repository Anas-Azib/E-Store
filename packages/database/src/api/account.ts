import type {
  Address,
  AddressInput,
  AdminRole,
  Profile,
  ProfileUpdateInput,
  UserSettings,
  UserSettingsInput,
} from '@estore/types';
import { AppError } from '@estore/utils';
import type { TypedSupabaseClient } from '../client';
import { toAppError, unwrap, unwrapList } from './errors';

/**
 * Profile, addresses and settings are all owner-scoped by RLS, so these are
 * plain reads and writes — there is nothing for a server to add.
 */

export async function getProfile(
  db: TypedSupabaseClient,
  userId: string,
  fallbackEmail: string | null,
): Promise<Profile> {
  const { data, error } = await db.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw toAppError(error, 'getProfile');
  if (data) return data;

  // Safety net for projects without the sign-up trigger installed.
  return unwrap(
    await db
      .from('profiles')
      .upsert({ id: userId, email: fallbackEmail }, { onConflict: 'id' })
      .select('*')
      .maybeSingle(),
    'getProfile:create',
  );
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

  if (error) throw toAppError(error, 'updateProfile');
  if (!data) throw AppError.notFound('Your profile could not be found.');
  return data;
}

export async function getSettings(
  db: TypedSupabaseClient,
  userId: string,
): Promise<UserSettings> {
  const { data, error } = await db
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw toAppError(error, 'getSettings');
  if (data) return data;

  return unwrap(
    await db
      .from('user_settings')
      .upsert({ user_id: userId, notifications: true, theme: 'system' }, { onConflict: 'user_id' })
      .select('*')
      .maybeSingle(),
    'getSettings:create',
  );
}

export async function updateSettings(
  db: TypedSupabaseClient,
  userId: string,
  input: UserSettingsInput,
): Promise<UserSettings> {
  return unwrap(
    await db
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
      .maybeSingle(),
    'updateSettings',
  );
}

/**
 * Null when the signed-in user is not a store administrator.
 *
 * Deliberately never throws. For the storefront this is optional decoration —
 * it only decides whether to offer a link to the dashboard — so a misconfigured
 * policy on `admin_users` must not be able to take down the account screen.
 * Callers that actually gate on the role (the dashboard) use
 * `requireAdminRole` below, which does surface the failure.
 */
export async function getAdminRole(
  db: TypedSupabaseClient,
  userId: string,
): Promise<AdminRole | null> {
  try {
    const { data, error } = await db
      .from('admin_users')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.warn('[supabase:getAdminRole] could not read admin membership', error);
      return null;
    }
    return data?.role ?? null;
  } catch (error) {
    console.warn('[supabase:getAdminRole] could not read admin membership', error);
    return null;
  }
}

/**
 * Same lookup, but failures propagate. The dashboard needs to tell a genuine
 * "you are not an administrator" apart from "the check itself broke".
 */
export async function requireAdminRole(
  db: TypedSupabaseClient,
  userId: string,
): Promise<AdminRole | null> {
  const { data, error } = await db
    .from('admin_users')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw toAppError(error, 'requireAdminRole');
  return data?.role ?? null;
}

export async function listAddresses(
  db: TypedSupabaseClient,
  userId: string,
): Promise<Address[]> {
  return unwrapList(
    await db
      .from('addresses')
      .select('*')
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false }),
    'listAddresses',
  );
}

async function clearOtherDefaults(
  db: TypedSupabaseClient,
  userId: string,
  keepId: string,
): Promise<void> {
  await db
    .from('addresses')
    .update({ is_default: false })
    .eq('user_id', userId)
    .eq('is_default', true)
    .neq('id', keepId);
}

export async function createAddress(
  db: TypedSupabaseClient,
  userId: string,
  input: AddressInput,
): Promise<Address> {
  const existing = await listAddresses(db, userId);
  const shouldBeDefault = input.is_default ?? existing.length === 0;

  const address = unwrap<Address>(
    await db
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
      .maybeSingle(),
    'createAddress',
  );

  if (shouldBeDefault) await clearOtherDefaults(db, userId, address.id);
  return address;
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
    .select('*')
    .maybeSingle();

  if (error) throw toAppError(error, 'updateAddress');
  if (!data) throw AppError.notFound('That address could not be found.');
  if (input.is_default) await clearOtherDefaults(db, userId, addressId);
  return data;
}

export async function deleteAddress(
  db: TypedSupabaseClient,
  addressId: string,
): Promise<void> {
  const { error } = await db.from('addresses').delete().eq('id', addressId);
  if (error) throw toAppError(error, 'deleteAddress');
}
