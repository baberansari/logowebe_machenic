import { Request, Response, NextFunction } from 'express';
import { AccountStatus, UserRole } from '@prisma/client';
import * as usersService from './users.service';
import { ok } from '../../utils/apiResponse';
import { AppError } from '../../utils/AppError';

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await usersService.listUsers({
      role: req.query.role as UserRole | undefined,
      page: Number(req.query.page),
      limit: Number(req.query.limit),
      search: req.query.search as string | undefined,
    });
    return ok(res, result);
  } catch (err) {
    return next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await usersService.getUserById(Number(req.params.id));
    return ok(res, user);
  } catch (err) {
    return next(err);
  }
}

export async function updateMe(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await usersService.updateProfile(req.user!.id, req.body);
    return ok(res, user, 'Profile updated');
  } catch (err) {
    return next(err);
  }
}

export async function uploadAvatar(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) throw new AppError('Profile image is required', 400);
    const user = await usersService.updateProfileImage(req.user!.id, req.file.filename);
    return ok(res, user, 'Profile image updated');
  } catch (err) {
    return next(err);
  }
}

export async function updateStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await usersService.updateAccountStatus(
      Number(req.params.id),
      req.body.accountStatus as AccountStatus,
    );
    return ok(res, user, 'Account status updated');
  } catch (err) {
    return next(err);
  }
}

export async function deleteMe(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await usersService.deleteAccount(req.user!.id);
    return ok(res, result, result.message);
  } catch (err) {
    return next(err);
  }
}

export async function deleteById(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await usersService.deleteAccount(Number(req.params.id));
    return ok(res, result, result.message);
  } catch (err) {
    return next(err);
  }
}
