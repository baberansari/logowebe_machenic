import { Request, Response, NextFunction } from 'express';
import * as shopsService from './shops.service';
import { ok, created } from '../../utils/apiResponse';
import { AppError } from '../../utils/AppError';

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const shop = await shopsService.createShop(req.user!.id, req.body);
    return created(res, shop, 'Shop created successfully');
  } catch (err) {
    return next(err);
  }
}

export async function listMine(req: Request, res: Response, next: NextFunction) {
  try {
    const shops = await shopsService.listMyShops(req.user!.id);
    return ok(res, shops);
  } catch (err) {
    return next(err);
  }
}

export async function listPublic(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await shopsService.listPublicShops({
      city: req.query.city as string | undefined,
      search: req.query.search as string | undefined,
      page: Number(req.query.page),
      limit: Number(req.query.limit),
      lat: req.query.lat ? Number(req.query.lat) : undefined,
      lng: req.query.lng ? Number(req.query.lng) : undefined,
      radiusKm: req.query.radiusKm ? Number(req.query.radiusKm) : undefined,
      vehicleType: req.query.vehicleType as 'CAR' | 'BIKE' | undefined,
      openOnly: req.query.openOnly === 'true' || req.query.openOnly === '1',
      minRating: req.query.minRating ? Number(req.query.minRating) : undefined,
    });
    return ok(res, result);
  } catch (err) {
    return next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const shop = await shopsService.getShopById(Number(req.params.id));
    return ok(res, shop);
  } catch (err) {
    return next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const shop = await shopsService.updateShop(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      req.body,
    );
    return ok(res, shop, 'Shop updated');
  } catch (err) {
    return next(err);
  }
}

export async function toggleOpen(req: Request, res: Response, next: NextFunction) {
  try {
    const shop = await shopsService.setShopOpen(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      Boolean(req.body.isOpen),
    );
    return ok(res, shop, shop.isOpen ? 'Shop opened' : 'Shop closed');
  } catch (err) {
    return next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await shopsService.deleteShop(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
    );
    return ok(res, result, result.message);
  } catch (err) {
    return next(err);
  }
}

export async function uploadImage(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) throw new AppError('Image file is required', 400);
    const field = (req.body.field === 'coverImage' ? 'coverImage' : 'logo') as
      | 'logo'
      | 'coverImage';
    const shop = await shopsService.uploadShopImage(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      field,
      req.file.filename,
    );
    return ok(res, shop, 'Image uploaded');
  } catch (err) {
    return next(err);
  }
}

export async function setHours(req: Request, res: Response, next: NextFunction) {
  try {
    const shop = await shopsService.setShopHours(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      req.body.hours,
    );
    return ok(res, shop, 'Working hours updated');
  } catch (err) {
    return next(err);
  }
}

export async function addHoliday(req: Request, res: Response, next: NextFunction) {
  try {
    const holiday = await shopsService.addHoliday(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      req.body.date,
      req.body.reason,
    );
    return created(res, holiday, 'Holiday added');
  } catch (err) {
    return next(err);
  }
}

export async function removeHoliday(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await shopsService.removeHoliday(
      Number(req.params.id),
      Number(req.params.holidayId),
      req.user!.id,
      req.user!.role,
    );
    return ok(res, result, result.message);
  } catch (err) {
    return next(err);
  }
}
