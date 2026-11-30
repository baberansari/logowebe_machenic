import { BookingStatus } from '@prisma/client';
import { AppError } from '../../utils/AppError';

const TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: [BookingStatus.ACCEPTED, BookingStatus.REJECTED, BookingStatus.CANCELLED],
  ACCEPTED: [BookingStatus.MECHANIC_ASSIGNED, BookingStatus.CANCELLED],
  REJECTED: [],
  MECHANIC_ASSIGNED: [BookingStatus.ON_THE_WAY, BookingStatus.CANCELLED, BookingStatus.ACCEPTED],
  ON_THE_WAY: [BookingStatus.ARRIVED, BookingStatus.CANCELLED],
  ARRIVED: [BookingStatus.IN_PROGRESS, BookingStatus.CANCELLED],
  IN_PROGRESS: [BookingStatus.AWAITING_PAYMENT, BookingStatus.CANCELLED],
  AWAITING_PAYMENT: [BookingStatus.COMPLETED, BookingStatus.IN_PROGRESS, BookingStatus.CANCELLED],
  COMPLETED: [],
  CANCELLED: [],
};

export function assertTransition(from: BookingStatus, to: BookingStatus) {
  const allowed = TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    throw new AppError(`Invalid status change from ${from} to ${to}`, 400);
  }
}

export const ACTIVE_STATUSES: BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.ACCEPTED,
  BookingStatus.MECHANIC_ASSIGNED,
  BookingStatus.ON_THE_WAY,
  BookingStatus.ARRIVED,
  BookingStatus.IN_PROGRESS,
  BookingStatus.AWAITING_PAYMENT,
];
