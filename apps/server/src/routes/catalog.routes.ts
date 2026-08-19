import { Router } from 'express';
import { productQuerySchema } from '@estore/types';
import { asyncHandler } from '../utils/asyncHandler';
import { validate } from '../middleware/validate';
import {
  getCatalogFacets,
  getCategories,
  getFeatured,
  getProduct,
  getProducts,
} from '../controllers/catalog.controller';

export const catalogRouter = Router();

catalogRouter.get('/categories', asyncHandler(getCategories));
catalogRouter.get('/facets', asyncHandler(getCatalogFacets));
catalogRouter.get('/products/featured', asyncHandler(getFeatured));
catalogRouter.get('/products', validate(productQuerySchema, 'query'), asyncHandler(getProducts));
catalogRouter.get('/products/:slug', asyncHandler(getProduct));
