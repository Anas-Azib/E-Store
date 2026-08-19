import type { Request, Response } from 'express';
import type {
  CategoryCreateInput,
  CategoryUpdateInput,
  DigitalKeysCreateInput,
  DigitalProductInput,
  OrderStatusUpdateInput,
  ProductCreateInput,
  ProductImageInput,
  ProductQueryInput,
  ProductUpdateInput,
} from '@estore/types';
import { AppError } from '@estore/utils';
import { getAdminRole, getUser } from '../../middleware/auth';
import { parseParamId, validatedQuery } from '../../middleware/validate';
import { created, noContent, ok } from '../../utils/respond';
import { listCategories } from '../../services/catalog.service';
import {
  adminAddProductImage,
  adminCreateProduct,
  adminDeleteProduct,
  adminDeleteProductImage,
  adminGetProduct,
  adminListProducts,
  adminUpdateProduct,
} from '../../services/admin/products.service';
import {
  adminCreateCategory,
  adminDeleteCategory,
  adminListCategories,
  adminUpdateCategory,
} from '../../services/admin/categories.service';
import {
  adminAddDigitalKeys,
  adminDigitalInventory,
  adminListDigitalKeys,
  adminSetKeyStatus,
  adminUpsertDigitalProduct,
} from '../../services/admin/digital.service';
import {
  adminGetOrder,
  adminListOrders,
  adminUpdateOrderStatus,
} from '../../services/admin/orders.service';
import { adminListActions, adminListCustomers } from '../../services/admin/customers.service';
import { adminDashboardStats } from '../../services/admin/stats.service';

/* --------------------------------------------------------------- session */

export async function readAdminSession(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  ok(res, { user_id: user.id, email: user.email, role: getAdminRole(req) });
}

export async function readStats(_req: Request, res: Response): Promise<void> {
  ok(res, await adminDashboardStats());
}

/* -------------------------------------------------------------- products */

export async function listProductsAdmin(req: Request, res: Response): Promise<void> {
  const filters = validatedQuery<ProductQueryInput>(req);
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  ok(
    res,
    await adminListProducts({
      ...filters,
      ...(status === 'active' || status === 'inactive' ? { status } : {}),
    }),
  );
}

export async function getProductAdmin(req: Request, res: Response): Promise<void> {
  ok(res, await adminGetProduct(parseParamId(req.params.productId, 'product id')));
}

export async function createProductAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  created(res, await adminCreateProduct(user.id, req.body as ProductCreateInput));
}

export async function updateProductAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const productId = parseParamId(req.params.productId, 'product id');
  ok(res, await adminUpdateProduct(user.id, productId, req.body as ProductUpdateInput));
}

export async function deleteProductAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  await adminDeleteProduct(user.id, parseParamId(req.params.productId, 'product id'));
  noContent(res);
}

export async function addProductImageAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const productId = parseParamId(req.params.productId, 'product id');
  created(res, await adminAddProductImage(user.id, productId, req.body as ProductImageInput));
}

export async function deleteProductImageAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const productId = parseParamId(req.params.productId, 'product id');
  const imageId = parseParamId(req.params.imageId, 'image id');
  await adminDeleteProductImage(user.id, productId, imageId);
  noContent(res);
}

/* ------------------------------------------------------------ categories */

export async function listCategoriesAdmin(_req: Request, res: Response): Promise<void> {
  ok(res, await adminListCategories());
}

export async function listPublicCategories(_req: Request, res: Response): Promise<void> {
  ok(res, await listCategories({ includeInactive: true }));
}

export async function createCategoryAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  created(res, await adminCreateCategory(user.id, req.body as CategoryCreateInput));
}

export async function updateCategoryAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const categoryId = parseParamId(req.params.categoryId, 'category id');
  ok(res, await adminUpdateCategory(user.id, categoryId, req.body as CategoryUpdateInput));
}

export async function deleteCategoryAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  await adminDeleteCategory(user.id, parseParamId(req.params.categoryId, 'category id'));
  noContent(res);
}

/* --------------------------------------------------------------- digital */

export async function digitalInventoryAdmin(_req: Request, res: Response): Promise<void> {
  ok(res, await adminDigitalInventory());
}

export async function upsertDigitalProductAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const productId = parseParamId(req.params.productId, 'product id');
  ok(res, await adminUpsertDigitalProduct(user.id, productId, req.body as DigitalProductInput));
}

export async function listKeysAdmin(req: Request, res: Response): Promise<void> {
  const { product_id: productId, status, q, page, page_size: pageSize } = req.query;
  ok(
    res,
    await adminListDigitalKeys({
      ...(typeof productId === 'string' ? { product_id: productId } : {}),
      ...(typeof status === 'string' &&
      ['available', 'reserved', 'sold', 'disabled'].includes(status)
        ? { status: status as 'available' | 'reserved' | 'sold' | 'disabled' }
        : {}),
      ...(typeof q === 'string' ? { q } : {}),
      page: Number(page) || 1,
      page_size: Math.min(Number(pageSize) || 50, 200),
    }),
  );
}

export async function addKeysAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  created(res, await adminAddDigitalKeys(user.id, req.body as DigitalKeysCreateInput));
}

export async function setKeyStatusAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const keyId = parseParamId(req.params.keyId, 'key id');
  const status = (req.body as { status?: string }).status;
  if (status !== 'available' && status !== 'disabled') {
    throw AppError.badRequest('A code can only be enabled or disabled.');
  }
  ok(res, await adminSetKeyStatus(user.id, keyId, status));
}

/* ---------------------------------------------------------------- orders */

export async function listOrdersAdmin(req: Request, res: Response): Promise<void> {
  const { status, payment_status: paymentStatus, q, page, page_size: pageSize } = req.query;
  ok(
    res,
    await adminListOrders({
      ...(typeof status === 'string' ? { status: status as never } : {}),
      ...(typeof paymentStatus === 'string' ? { payment_status: paymentStatus as never } : {}),
      ...(typeof q === 'string' ? { q } : {}),
      page: Number(page) || 1,
      page_size: Math.min(Number(pageSize) || 25, 100),
    }),
  );
}

export async function getOrderAdmin(req: Request, res: Response): Promise<void> {
  ok(res, await adminGetOrder(parseParamId(req.params.orderId, 'order id')));
}

export async function updateOrderAdmin(req: Request, res: Response): Promise<void> {
  const user = getUser(req);
  const orderId = parseParamId(req.params.orderId, 'order id');
  ok(res, await adminUpdateOrderStatus(user.id, orderId, req.body as OrderStatusUpdateInput));
}

/* ------------------------------------------------------ customers + logs */

export async function listCustomersAdmin(req: Request, res: Response): Promise<void> {
  const { q, page, page_size: pageSize } = req.query;
  ok(
    res,
    await adminListCustomers({
      ...(typeof q === 'string' ? { q } : {}),
      page: Number(page) || 1,
      page_size: Math.min(Number(pageSize) || 25, 100),
    }),
  );
}

export async function listActionsAdmin(req: Request, res: Response): Promise<void> {
  const { action, page, page_size: pageSize } = req.query;
  ok(
    res,
    await adminListActions({
      ...(typeof action === 'string' ? { action } : {}),
      page: Number(page) || 1,
      page_size: Math.min(Number(pageSize) || 40, 100),
    }),
  );
}
