import { Router } from 'express';
import { body, param } from 'express-validator';
import * as controller from './chat.controller';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { upload } from '../../middleware/upload';

const router = Router();

router.use(authenticate);

router.get(
  '/:bookingId',
  validate([param('bookingId').isUUID()]),
  controller.getMessages,
);
router.post(
  '/:bookingId',
  validate([param('bookingId').isUUID()]),
  upload.single('image'),
  controller.send,
);
router.post(
  '/:bookingId/ensure',
  validate([param('bookingId').isUUID()]),
  controller.ensure,
);

export default router;
