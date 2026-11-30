import { Request, Response, NextFunction } from 'express';
import * as vehiclesService from './vehicles.service';
import { ok, created } from '../../utils/apiResponse';

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const items = await vehiclesService.listVehicles(req.user!.id);
    return ok(res, items);
  } catch (err) {
    return next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const item = await vehiclesService.getVehicle(req.user!.id, String(req.params.id));
    return ok(res, item);
  } catch (err) {
    return next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const item = await vehiclesService.createVehicle(req.user!.id, req.body);
    return created(res, item, 'Vehicle added');
  } catch (err) {
    return next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const item = await vehiclesService.updateVehicle(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    return ok(res, item, 'Vehicle updated');
  } catch (err) {
    return next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await vehiclesService.deleteVehicle(req.user!.id, String(req.params.id));
    return ok(res, result, result.message);
  } catch (err) {
    return next(err);
  }
}
