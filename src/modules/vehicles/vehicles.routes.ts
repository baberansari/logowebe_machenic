import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as controller from './vehicles.controller';
import { authenticate, authorize } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  createVehicleValidation,
  updateVehicleValidation,
  vehicleIdParam,
} from './vehicles.validation';

const router = Router();

router.use(authenticate);
router.use(authorize(UserRole.CUSTOMER, UserRole.ADMIN));

router.get('/', controller.list);
router.post('/', validate(createVehicleValidation), controller.create);
router.get('/:id', validate(vehicleIdParam), controller.getById);
router.patch('/:id', validate(updateVehicleValidation), controller.update);
router.delete('/:id', validate(vehicleIdParam), controller.remove);

export default router;
