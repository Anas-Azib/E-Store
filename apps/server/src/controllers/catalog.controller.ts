import type { Request, Response } from 'express';
import type { ProductQueryInput } from '@estore/types';
import { AppError } from '@estore/utils';
import {
  getFacets,
  getFeaturedProducts,
  getProductBySlug,
  getRelatedProducts,
  listCategories,
  listProducts,
} from '../services/catalog.service';
import { paramString, validatedQuery } from '../middleware/validate';
import { ok } from '../utils/respond';

export async function getCategories(_req: Request, res: Response): Promise<void> {
  ok(res, await listCategories());
}

export async function getProducts(req: Request, res: Response): Promise<void> {
  const filters = validatedQuery<ProductQueryInput>(req);
  ok(res, await listProducts(filters));
}

export async function getFeatured(req: Request, res: Response): Promise<void> {
  const limit = Number(req.query.limit ?? 8);
  ok(res, await getFeaturedProducts(Number.isFinite(limit) ? Math.min(Math.max(limit, 1), 24) : 8));
}

export async function getProduct(req: Request, res: Response): Promise<void> {
  const slug = paramString(req.params.slug);
  if (!slug) throw AppError.badRequest('A product slug is required.');

  const product = await getProductBySlug(slug);
  const related = product.category
    ? await getRelatedProducts(product.id, product.category.id, 4)
    : [];

  ok(res, { product, related });
}

export async function getCatalogFacets(_req: Request, res: Response): Promise<void> {
  ok(res, await getFacets());
}
