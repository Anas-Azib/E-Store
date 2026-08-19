import { Router } from 'express';
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  digitalKeysCreateSchema,
  digitalProductSchema,
  orderStatusUpdateSchema,
  productCreateSchema,
  productImageSchema,
  productQuerySchema,
  productUpdateSchema,
} from '@estore/types';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAdmin, requireAuth, requireSuperAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';
import * as admin from '../controllers/admin';

export const adminRouter = Router();

// Every admin route is authenticated *and* checked against `admin_users`.
adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/session', asyncHandler(admin.readAdminSession));
adminRouter.get('/stats', asyncHandler(admin.readStats));

adminRouter.get('/products', validate(productQuerySchema, 'query'), asyncHandler(admin.listProductsAdmin));
adminRouter.post('/products', validate(productCreateSchema), asyncHandler(admin.createProductAdmin));
adminRouter.get('/products/:productId', asyncHandler(admin.getProductAdmin));
adminRouter.patch(
  '/products/:productId',
  validate(productUpdateSchema),
  asyncHandler(admin.updateProductAdmin),
);
adminRouter.delete('/products/:productId', requireSuperAdmin, asyncHandler(admin.deleteProductAdmin));
adminRouter.post(
  '/products/:productId/images',
  validate(productImageSchema),
  asyncHandler(admin.addProductImageAdmin),
);
adminRouter.delete(
  '/products/:productId/images/:imageId',
  asyncHandler(admin.deleteProductImageAdmin),
);
adminRouter.put(
  '/products/:productId/digital',
  validate(digitalProductSchema),
  asyncHandler(admin.upsertDigitalProductAdmin),
);

adminRouter.get('/categories', asyncHandler(admin.listCategoriesAdmin));
adminRouter.post('/categories', validate(categoryCreateSchema), asyncHandler(admin.createCategoryAdmin));
adminRouter.patch(
  '/categories/:categoryId',
  validate(categoryUpdateSchema),
  asyncHandler(admin.updateCategoryAdmin),
);
adminRouter.delete('/categories/:categoryId', requireSuperAdmin, asyncHandler(admin.deleteCategoryAdmin));

adminRouter.get('/digital/inventory', asyncHandler(admin.digitalInventoryAdmin));
adminRouter.get('/digital/keys', asyncHandler(admin.listKeysAdmin));
adminRouter.post('/digital/keys', validate(digitalKeysCreateSchema), asyncHandler(admin.addKeysAdmin));
adminRouter.patch('/digital/keys/:keyId', asyncHandler(admin.setKeyStatusAdmin));

adminRouter.get('/orders', asyncHandler(admin.listOrdersAdmin));
adminRouter.get('/orders/:orderId', asyncHandler(admin.getOrderAdmin));
adminRouter.patch(
  '/orders/:orderId',
  validate(orderStatusUpdateSchema),
  asyncHandler(admin.updateOrderAdmin),
);

adminRouter.get('/customers', asyncHandler(admin.listCustomersAdmin));
adminRouter.get('/actions', asyncHandler(admin.listActionsAdmin));
