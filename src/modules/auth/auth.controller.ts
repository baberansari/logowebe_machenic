import { Request, Response, NextFunction } from 'express';
import * as authService from './auth.service';
import { ok, created } from '../../utils/apiResponse';

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.registerUser(req.body);
    return created(res, result, 'Registration successful');
  } catch (err) {
    return next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.loginUser(req.body);
    return ok(res, result, 'Login successful');
  } catch (err) {
    return next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.getMe(req.user!.id);
    return ok(res, user);
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.changePassword(
      req.user!.id,
      req.body.currentPassword,
      req.body.newPassword,
    );
    return ok(res, result, result.message);
  } catch (err) {
    return next(err);
  }
}

export async function saveFcmToken(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.updateFcmToken(req.user!.id, String(req.body.fcmToken || ''));
    return ok(res, user, 'Push token saved');
  } catch (err) {
    return next(err);
  }
}
