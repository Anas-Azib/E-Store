import type { AdminActionRow, AdminCustomer, Paginated } from '@estore/types';
import { serviceClient } from '../../config/supabase';
import { num, toOne } from '../mappers';
import { throwSupabaseError } from '../../utils/supabaseError';

/**
 * Customer directory. Deliberately limited to profile data plus order
 * aggregates — no authentication material of any kind is exposed.
 */
export async function adminListCustomers(filters: {
  q?: string;
  page?: number;
  page_size?: number;
}): Promise<Paginated<AdminCustomer>> {
  const db = serviceClient();
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? 25;
  const from = (page - 1) * pageSize;

  let query = db
    .from('profiles')
    .select('id, full_name, email, phone, created_at', { count: 'exact' });

  if (filters.q) {
    const term = filters.q.replace(/[,()%*\\]/g, ' ').trim();
    if (term) {
      query = query.or([`full_name.ilike.%${term}%`, `email.ilike.%${term}%`].join(','));
    }
  }

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (error) throwSupabaseError(error, { operation: 'admin:listCustomers' });

  const ids = (data ?? []).map((row) => row.id);
  const [orders, admins] = await Promise.all([loadOrderTotals(ids), loadAdminIds(ids)]);

  const total = count ?? 0;
  return {
    items: (data ?? []).map((row) => {
      const stats = orders.get(row.id);
      return {
        id: row.id,
        full_name: row.full_name,
        email: row.email,
        phone: row.phone,
        created_at: row.created_at,
        order_count: stats?.count ?? 0,
        total_spent: stats?.total ?? 0,
        is_admin: admins.has(row.id),
      };
    }),
    page,
    page_size: pageSize,
    total,
    total_pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

async function loadOrderTotals(userIds: string[]): Promise<Map<string, { count: number; total: number }>> {
  const result = new Map<string, { count: number; total: number }>();
  if (userIds.length === 0) return result;

  const { data, error } = await serviceClient()
    .from('orders')
    .select('user_id, total, payment_status')
    .in('user_id', userIds);

  if (error) throwSupabaseError(error, { operation: 'admin:customerTotals' });

  for (const row of data ?? []) {
    const entry = result.get(row.user_id) ?? { count: 0, total: 0 };
    entry.count += 1;
    if (row.payment_status === 'paid') entry.total += num(row.total);
    result.set(row.user_id, entry);
  }
  return result;
}

async function loadAdminIds(userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const { data, error } = await serviceClient()
    .from('admin_users')
    .select('user_id')
    .in('user_id', userIds);

  if (error) throwSupabaseError(error, { operation: 'admin:customerAdmins' });
  return new Set((data ?? []).map((row) => row.user_id));
}

export async function adminListActions(filters: {
  page?: number;
  page_size?: number;
  action?: string;
}): Promise<Paginated<AdminActionRow>> {
  const db = serviceClient();
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? 40;
  const from = (page - 1) * pageSize;

  let query = db
    .from('admin_actions')
    .select('*, admin:admin_users(user_id, profile:profiles(full_name, email))', { count: 'exact' });

  if (filters.action) query = query.eq('action', filters.action);

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (error) throwSupabaseError(error, { operation: 'admin:listActions' });

  const total = count ?? 0;
  return {
    items: (data ?? []).map((row) => {
      const record = row as unknown as AdminActionRow & {
        admin?: {
          profile?: { full_name: string | null; email: string | null } | null;
        } | null;
      };
      const admin = toOne(record.admin as never) as
        | { profile?: { full_name: string | null; email: string | null } | null }
        | null;
      const profile = toOne(admin?.profile as never) as
        | { full_name: string | null; email: string | null }
        | null;
      return {
        ...record,
        admin_name: profile?.full_name ?? null,
        admin_email: profile?.email ?? null,
      };
    }),
    page,
    page_size: pageSize,
    total,
    total_pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
