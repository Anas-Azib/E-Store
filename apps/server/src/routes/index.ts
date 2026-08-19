import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { getHealth } from '../controllers/health.controller';
import { catalogRouter } from './catalog.routes';
import { cartRouter } from './cart.routes';
import { ordersRouter } from './orders.routes';
import { accountRouter } from './account.routes';
import { supportRouter } from './support.routes';
import { adminRouter } from './admin.routes';

export const apiRouter = Router();

apiRouter.get('/health', asyncHandler(getHealth));
apiRouter.use('/catalog', catalogRouter);
apiRouter.use('/cart', cartRouter);
apiRouter.use('/orders', ordersRouter);
apiRouter.use('/account', accountRouter);
apiRouter.use('/support', supportRouter);
apiRouter.use('/admin', adminRouter);
