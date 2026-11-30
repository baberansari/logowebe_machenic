import { Request, Response, NextFunction } from 'express';
import { BookingStatus, BookingType, PaymentMethod, VehicleType } from '@prisma/client';
import * as bookingsService from './bookings.service';
import { ok, created } from '../../utils/apiResponse';

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.createBooking(req.user!.id, {
      ...req.body,
      bookingType: req.body.bookingType as BookingType,
      vehicleType: req.body.vehicleType as VehicleType,
    });
    return created(res, booking, 'Booking submitted');
  } catch (err) {
    return next(err);
  }
}

export async function listMine(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await bookingsService.listCustomerBookings(req.user!.id, {
      status: req.query.status as string | undefined,
      page: Number(req.query.page),
      limit: Number(req.query.limit),
    });
    return ok(res, result);
  } catch (err) {
    return next(err);
  }
}

export async function listOwner(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await bookingsService.listOwnerBookings(req.user!.id, {
      status: req.query.status as string | undefined,
      page: Number(req.query.page),
      limit: Number(req.query.limit),
      shopId: req.query.shopId ? Number(req.query.shopId) : undefined,
    });
    return ok(res, result);
  } catch (err) {
    return next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.getBooking(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
    );
    return ok(res, booking);
  } catch (err) {
    return next(err);
  }
}

export async function accept(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.acceptBooking(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
    );
    return ok(res, booking, 'Booking accepted');
  } catch (err) {
    return next(err);
  }
}

export async function reject(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.rejectBooking(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      req.body.reason,
    );
    return ok(res, booking, 'Booking rejected');
  } catch (err) {
    return next(err);
  }
}

export async function assign(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.assignMechanic(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      req.body.staffId,
    );
    return ok(res, booking, 'Mechanic assigned');
  } catch (err) {
    return next(err);
  }
}

export async function cancel(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.cancelBooking(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      req.body.reason,
    );
    return ok(res, booking, 'Booking cancelled');
  } catch (err) {
    return next(err);
  }
}

export async function updateStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.advanceStatus(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      req.body.status as BookingStatus,
      req.body.note,
    );
    return ok(res, booking, 'Status updated');
  } catch (err) {
    return next(err);
  }
}

export async function submitPayment(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.submitPayment(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      {
        amount: Number(req.body.amount),
        notes: req.body.notes,
      },
    );
    return ok(res, booking, 'Bill sent — waiting customer payment');
  } catch (err) {
    return next(err);
  }
}

export async function customerSubmitPayment(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.customerSubmitPayment(Number(req.params.id), req.user!.id, {
      method: req.body.method as PaymentMethod,
      transactionId: req.body.transactionId,
      rating: req.body.rating != null ? Number(req.body.rating) : undefined,
      comment: req.body.comment,
    });
    return ok(res, booking, 'Payment submitted — waiting shop verification');
  } catch (err) {
    return next(err);
  }
}

export async function confirmPayment(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.confirmPayment(
      Number(req.params.id),
      req.user!.id,
      req.user!.role,
      Boolean(req.body.received),
      req.body.note,
    );
    return ok(
      res,
      booking,
      req.body.received ? 'Payment verified — booking completed' : 'Payment rejected — customer must resubmit',
    );
  } catch (err) {
    return next(err);
  }
}
