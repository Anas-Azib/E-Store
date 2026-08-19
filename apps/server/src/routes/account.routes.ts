import { Router } from 'express';
import { addressSchema, profileUpdateSchema, userSettingsSchema } from '@estore/types';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  addAddress,
  editAddress,
  readAddresses,
  readProfile,
  readSettings,
  removeAddress,
  saveProfile,
  saveSettings,
} from '../controllers/account.controller';

export const accountRouter = Router();

accountRouter.use(requireAuth);

accountRouter.get('/me', asyncHandler(readProfile));
accountRouter.patch('/me', validate(profileUpdateSchema), asyncHandler(saveProfile));

accountRouter.get('/settings', asyncHandler(readSettings));
accountRouter.put('/settings', validate(userSettingsSchema), asyncHandler(saveSettings));

accountRouter.get('/addresses', asyncHandler(readAddresses));
accountRouter.post('/addresses', validate(addressSchema), asyncHandler(addAddress));
accountRouter.put('/addresses/:addressId', validate(addressSchema), asyncHandler(editAddress));
accountRouter.delete('/addresses/:addressId', asyncHandler(removeAddress));
