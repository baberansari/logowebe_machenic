import { Router } from 'express';
import * as controller from './auth.controller';
import { validate } from '../../middleware/validate';
import { authenticate } from '../../middleware/auth';
import {
  registerValidation,
  loginValidation,
  changePasswordValidation,
} from './auth.validation';

const router = Router();

router.post('/register', validate(registerValidation), controller.register);
router.post('/login', validate(loginValidation), controller.login);
router.get('/me', authenticate, controller.me);
router.patch(
  '/change-password',
  authenticate,
  validate(changePasswordValidation),
  controller.changePassword,
);
router.post('/fcm-token', authenticate, controller.saveFcmToken);

export default router;
