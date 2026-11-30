import { Request, Response, NextFunction } from 'express';
import { StaffAvailability, VehicleType } from '@prisma/client';
import * as staffService from './staff.service';
import { ok, created } from '../../utils/apiResponse';
import { AppError } from '../../utils/AppError';

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const staff = await staffService.createStaff(req.user!.id, req.user!.role, req.body);
    return created(res, staff, 'Staff member added');
  } catch (err) {
    return next(err);
  }
}

export async function listMine(req: Request, res: Response, next: NextFunction) {
  try {
    const staff = await staffService.listMyStaff(req.user!.id);
    return ok(res, staff);
  } catch (err) {
    return next(err);
  }
}

export async function listByShop(req: Request, res: Response, next: NextFunction) {
  try {
    const staff = await staffService.listStaffByShop(
      Number(req.params.shopId),
      req.user!.id,
      req.user!.role,
    );
    return ok(res, staff);
  } catch (err) {
    return next(err);
  }
}

export async function listAvailable(req: Request, res: Response, next: NextFunction) {
  try {
    const staff = await staffService.listAvailableForShop(
      Number(req.params.shopId),
      req.user!.id,
      req.user!.role,
      req.query.vehicleType as VehicleType | undefined,
    );
    return ok(res, staff);
  } catch (err) {
    return next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const staff = await staffService.getStaffById(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
    );
    return ok(res, staff);
  } catch (err) {
    return next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const staff = await staffService.updateStaff(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      req.body,
    );
    return ok(res, staff, 'Staff updated');
  } catch (err) {
    return next(err);
  }
}

export async function setAvailability(req: Request, res: Response, next: NextFunction) {
  try {
    const staff = await staffService.setAvailability(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      req.body.availability as StaffAvailability,
    );
    return ok(res, staff, 'Availability updated');
  } catch (err) {
    return next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await staffService.deleteStaff(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
    );
    return ok(res, result, result.message);
  } catch (err) {
    return next(err);
  }
}

export async function uploadAvatar(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) throw new AppError('Image is required', 400);
    const staff = await staffService.uploadStaffAvatar(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      req.file.filename,
    );
    return ok(res, staff, 'Profile image updated');
  } catch (err) {
    return next(err);
  }
}
