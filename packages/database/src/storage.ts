import type { TypedSupabaseClient } from './client';

export const STORAGE_BUCKETS = {
  productImages: 'product-images',
} as const;

export interface UploadResult {
  path: string;
  publicUrl: string;
}

/** Resolves a stored path (or passes through an absolute/relative URL unchanged). */
export function getPublicImageUrl(
  client: TypedSupabaseClient,
  pathOrUrl: string | null | undefined,
  bucket: string = STORAGE_BUCKETS.productImages,
): string | null {
  if (!pathOrUrl) return null;
  if (/^(https?:)?\/\//.test(pathOrUrl) || pathOrUrl.startsWith('/')) return pathOrUrl;
  const { data } = client.storage.from(bucket).getPublicUrl(pathOrUrl);
  return data.publicUrl || null;
}

export async function uploadProductImage(
  client: TypedSupabaseClient,
  file: File,
  productId: string,
  bucket: string = STORAGE_BUCKETS.productImages,
): Promise<UploadResult> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? 'png';
  const path = `${productId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;

  const { error } = await client.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || undefined,
  });
  if (error) throw new Error(error.message);

  const { data } = client.storage.from(bucket).getPublicUrl(path);
  return { path, publicUrl: data.publicUrl };
}

export async function deleteStorageObject(
  client: TypedSupabaseClient,
  path: string,
  bucket: string = STORAGE_BUCKETS.productImages,
): Promise<void> {
  const { error } = await client.storage.from(bucket).remove([path]);
  if (error) throw new Error(error.message);
}
