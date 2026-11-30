import {
  BookingStatus,
  BookingType,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  StaffAvailability,
  UserRole,
  VehicleType,
} from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { haversineKm } from '../../utils/geo';
import { emitBookingUpdated, emitToUser } from '../../utils/realtime';
import { notifyUser } from '../../utils/fcm';
import { ACTIVE_STATUSES, assertTransition } from './bookingStatus';

function orderNumber() {
  const n = Date.now().toString(36).toUpperCase();
  const r = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0');
  return `FM-${n}-${r}`;
}

const bookingInclude = {
  shop: {
    select: {
      id: true,
      name: true,
      phone: true,
      address: true,
      city: true,
      area: true,
      latitude: true,
      longitude: true,
      logo: true,
      isOpen: true,
      owner: { select: { userId: true, user: { select: { fullName: true, phone: true } } } },
    },
  },
  customer: {
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          email: true,
          profileImage: true,
          verification: true,
        },
      },
    },
  },
  vehicle: true,
  services: true,
  packages: true,
  assignment: {
    include: {
      staff: {
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              profileImage: true,
              verification: true,
            },
          },
        },
      },
    },
  },
  statusLogs: { orderBy: { createdAt: 'asc' as const } },
  payment: true,
  reviews: {
    orderBy: { createdAt: 'desc' as const },
    take: 5,
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      authorId: true,
    },
  },
};

async function getCustomerProfile(userId: number) {
  const profile = await prisma.customerProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError('Customer profile not found', 404);
  return profile;
}

async function getOwnerShopIds(userId: number) {
  const owner = await prisma.shopOwnerProfile.findUnique({
    where: { userId },
    include: { shops: { where: { deletedAt: null }, select: { id: true } } },
  });
  if (!owner) throw new AppError('Shop owner profile not found', 404);
  return { owner, shopIds: owner.shops.map((s) => s.id) };
}

async function getBookingOrThrow(id: number) {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: bookingInclude,
  });
  if (!booking) throw new AppError('Booking not found', 404);
  return booking;
}

async function assertOwnerBookingAccess(bookingId: number, userId: number, role: UserRole) {
  const booking = await getBookingOrThrow(bookingId);
  if (role === UserRole.ADMIN) return booking;
  const { shopIds } = await getOwnerShopIds(userId);
  if (!shopIds.includes(booking.shopId)) {
    throw new AppError('You can only manage bookings for your shops', 403);
  }
  return booking;
}

async function assertCustomerBookingAccess(bookingId: number, userId: number) {
  const booking = await getBookingOrThrow(bookingId);
  const customer = await getCustomerProfile(userId);
  if (booking.customerId !== customer.id) {
    throw new AppError('You can only access your own bookings', 403);
  }
  return booking;
}

async function logStatus(
  bookingId: number,
  fromStatus: BookingStatus | null,
  toStatus: BookingStatus,
  changedBy?: number,
  note?: string,
) {
  await prisma.orderStatusHistory.create({
    data: { bookingId, fromStatus: fromStatus ?? undefined, toStatus, changedBy, note },
  });
}

export async function createBooking(
  userId: number,
  input: {
    shopId: number;
    bookingType: BookingType;
    vehicleType: VehicleType;
    vehicleId?: number;
    issueDescription?: string;
    issueImages?: string[];
    customerLat?: number;
    customerLng?: number;
    customerAddress?: string;
    serviceIds?: number[];
    packageId?: number;
    scheduledAt?: string;
  },
) {
  const customer = await getCustomerProfile(userId);

  const shop = await prisma.shop.findFirst({
    where: { id: input.shopId, deletedAt: null, isActive: true },
  });
  if (!shop) throw new AppError('Shop not found or inactive', 404);

  if (input.bookingType === BookingType.ROADSIDE) {
    if (input.customerLat == null || input.customerLng == null) {
      throw new AppError('Customer location is required for roadside bookings', 400);
    }
  }

  if (input.vehicleId) {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: input.vehicleId, customerId: customer.id, deletedAt: null },
    });
    if (!vehicle) throw new AppError('Vehicle not found', 404);
  }

  let subtotal = 0;
  let discountTotal = 0;
  const serviceSnaps: Array<{ serviceId: number; name: string; price: number; durationMin: number }> =
    [];
  let packageSnap:
    | {
        packageId: number;
        name: string;
        originalPrice: number;
        discountAmount: number;
        finalPrice: number;
      }
    | undefined;

  if (input.serviceIds?.length) {
    const services = await prisma.shopService.findMany({
      where: {
        id: { in: input.serviceIds },
        shopId: shop.id,
        deletedAt: null,
        isActive: true,
      },
    });
    if (services.length !== input.serviceIds.length) {
      throw new AppError('One or more services are invalid for this shop', 400);
    }
    for (const s of services) {
      const price = Number(s.price);
      subtotal += price;
      serviceSnaps.push({
        serviceId: s.id,
        name: s.name,
        price,
        durationMin: s.durationMin,
      });
    }
  }

  if (input.packageId) {
    const pkg = await prisma.package.findFirst({
      where: { id: input.packageId, shopId: shop.id, deletedAt: null, isActive: true },
    });
    if (!pkg) throw new AppError('Package not found', 404);
    packageSnap = {
      packageId: pkg.id,
      name: pkg.name,
      originalPrice: Number(pkg.originalPrice),
      discountAmount: Number(pkg.discountAmount),
      finalPrice: Number(pkg.finalPrice),
    };
    subtotal += packageSnap.originalPrice;
    discountTotal += packageSnap.discountAmount;
  }

  const totalPrice = Math.max(0, subtotal - discountTotal);
  const distanceKm =
    input.customerLat != null && input.customerLng != null
      ? Number(
          haversineKm(
            input.customerLat,
            input.customerLng,
            Number(shop.latitude),
            Number(shop.longitude),
          ).toFixed(2),
        )
      : null;

  const booking = await prisma.$transaction(async (tx) => {
    const created = await tx.booking.create({
      data: {
        orderNumber: orderNumber(),
        customerId: customer.id,
        shopId: shop.id,
        vehicleId: input.vehicleId,
        bookingType: input.bookingType,
        status: BookingStatus.PENDING,
        vehicleType: input.vehicleType,
        issueDescription: input.issueDescription,
        issueImages: input.issueImages ? JSON.stringify(input.issueImages) : null,
        customerLat: input.customerLat,
        customerLng: input.customerLng,
        customerAddress: input.customerAddress,
        distanceKm: distanceKm ?? undefined,
        subtotal,
        discountTotal,
        totalPrice,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined,
        services: {
          create: serviceSnaps.map((s) => ({
            serviceId: s.serviceId,
            name: s.name,
            price: s.price,
            durationMin: s.durationMin,
          })),
        },
        packages: packageSnap
          ? {
              create: {
                packageId: packageSnap.packageId,
                name: packageSnap.name,
                originalPrice: packageSnap.originalPrice,
                discountAmount: packageSnap.discountAmount,
                finalPrice: packageSnap.finalPrice,
              },
            }
          : undefined,
        statusLogs: {
          create: {
            toStatus: BookingStatus.PENDING,
            changedBy: userId,
            note: 'Booking submitted',
          },
        },
      },
      include: bookingInclude,
    });

    return created;
  });

  const ownerUserId = (
    await prisma.shop.findUnique({
      where: { id: shop.id },
      include: { owner: true },
    })
  )?.owner.userId;

  if (ownerUserId) {
    await notifyUser(ownerUserId, {
      type: 'BOOKING_SUBMITTED',
      title: 'New booking request',
      body: `New ${input.bookingType.toLowerCase()} request for ${shop.name}`,
      data: { bookingId: booking.id },
    });
    emitToUser(ownerUserId, 'booking:created', { bookingId: booking.id, booking });
  }

  emitBookingUpdated(booking);
  return booking;
}

export async function listCustomerBookings(
  userId: number,
  query: { status?: string; page?: number; limit?: number },
) {
  const customer = await getCustomerProfile(userId);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const statuses = query.status
    ? (query.status.split(',') as BookingStatus[])
    : undefined;

  const where: Prisma.BookingWhereInput = {
    customerId: customer.id,
    ...(statuses ? { status: { in: statuses } } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: bookingInclude,
    }),
  ]);

  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } };
}

export async function listOwnerBookings(
  userId: number,
  query: { status?: string; page?: number; limit?: number; shopId?: number },
) {
  const { shopIds } = await getOwnerShopIds(userId);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const statuses = query.status
    ? (query.status.split(',') as BookingStatus[])
    : undefined;

  const where: Prisma.BookingWhereInput = {
    shopId: query.shopId && shopIds.includes(query.shopId) ? query.shopId : { in: shopIds },
    ...(statuses ? { status: { in: statuses } } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: bookingInclude,
    }),
  ]);

  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } };
}

export async function getBooking(id: number, userId: number, role: UserRole) {
  if (role === UserRole.CUSTOMER) return assertCustomerBookingAccess(id, userId);
  if (role === UserRole.SHOP_OWNER || role === UserRole.ADMIN) {
    return assertOwnerBookingAccess(id, userId, role);
  }
  if (role === UserRole.STAFF) {
    const booking = await getBookingOrThrow(id);
    const staff = await prisma.staff.findFirst({ where: { userId, deletedAt: null } });
    if (!staff || booking.assignment?.staffId !== staff.id) {
      throw new AppError('Not allowed to view this booking', 403);
    }
    return booking;
  }
  throw new AppError('Not allowed', 403);
}

export async function acceptBooking(id: number, userId: number, role: UserRole) {
  const booking = await assertOwnerBookingAccess(id, userId, role);
  assertTransition(booking.status, BookingStatus.ACCEPTED);

  const updated = await prisma.booking.update({
    where: { id },
    data: { status: BookingStatus.ACCEPTED, acceptedAt: new Date() },
    include: bookingInclude,
  });
  await logStatus(id, booking.status, BookingStatus.ACCEPTED, userId, 'Booking accepted');

  await notifyUser(booking.customer.userId, {
    type: 'BOOKING_ACCEPTED',
    title: 'Booking accepted',
    body: `${booking.shop.name} accepted your request`,
    data: { bookingId: id },
  });

  emitBookingUpdated(updated);
  return updated;
}

export async function rejectBooking(
  id: number,
  userId: number,
  role: UserRole,
  reason?: string,
) {
  const booking = await assertOwnerBookingAccess(id, userId, role);
  assertTransition(booking.status, BookingStatus.REJECTED);

  const updated = await prisma.booking.update({
    where: { id },
    data: { status: BookingStatus.REJECTED, rejectionReason: reason },
    include: bookingInclude,
  });
  await logStatus(id, booking.status, BookingStatus.REJECTED, userId, reason || 'Rejected');

  await notifyUser(booking.customer.userId, {
    type: 'BOOKING_REJECTED',
    title: 'Booking rejected',
    body: reason || `${booking.shop.name} rejected your request`,
    data: { bookingId: id },
  });

  emitBookingUpdated(updated);
  return updated;
}

export async function assignMechanic(
  id: number,
  userId: number,
  role: UserRole,
  staffId: number,
) {
  const booking = await assertOwnerBookingAccess(id, userId, role);

  if (
    booking.status !== BookingStatus.ACCEPTED &&
    booking.status !== BookingStatus.MECHANIC_ASSIGNED
  ) {
    throw new AppError('Accept the booking before assigning a mechanic', 400);
  }

  const staff = await prisma.staff.findFirst({
    where: {
      id: staffId,
      shopId: booking.shopId,
      deletedAt: null,
      isActive: true,
    },
    include: { user: true },
  });
  if (!staff) throw new AppError('Staff not found in this shop', 404);

  const blocked: StaffAvailability[] = [
    StaffAvailability.BUSY,
    StaffAvailability.WORKING,
    StaffAvailability.ON_THE_WAY,
    StaffAvailability.ON_LEAVE,
  ];
  if (blocked.includes(staff.availability)) {
    throw new AppError('Selected mechanic is not available', 400);
  }

  const conflict = await prisma.mechanicAssignment.findFirst({
    where: {
      staffId,
      bookingId: { not: id },
      booking: { status: { in: ACTIVE_STATUSES.filter((s) => s !== BookingStatus.PENDING) } },
    },
  });
  if (conflict) throw new AppError('Mechanic already has an active assignment', 400);

  if (
    booking.vehicleType === VehicleType.CAR &&
    staff.supportedVehicles === VehicleType.BIKE
  ) {
    throw new AppError('Mechanic does not support cars', 400);
  }
  if (
    booking.vehicleType === VehicleType.BIKE &&
    staff.supportedVehicles === VehicleType.CAR
  ) {
    throw new AppError('Mechanic does not support bikes', 400);
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.mechanicAssignment.upsert({
      where: { bookingId: id },
      create: { bookingId: id, staffId },
      update: { staffId, assignedAt: new Date() },
    });

    const nextStatus = BookingStatus.MECHANIC_ASSIGNED;
    if (booking.status !== nextStatus) {
      assertTransition(booking.status, nextStatus);
    }

    await tx.staff.update({
      where: { id: staffId },
      data: { availability: StaffAvailability.BUSY },
    });

    return tx.booking.update({
      where: { id },
      data: { status: nextStatus },
      include: bookingInclude,
    });
  });

  await logStatus(
    id,
    booking.status,
    BookingStatus.MECHANIC_ASSIGNED,
    userId,
    `Assigned ${staff.user.fullName}`,
  );

  await notifyUser(booking.customer.userId, {
    type: 'MECHANIC_ASSIGNED',
    title: 'Mechanic assigned',
    body: `${staff.user.fullName} has been assigned to your booking`,
    data: { bookingId: id },
  });
  await notifyUser(staff.userId, {
    type: 'ASSIGNMENT',
    title: 'New job assigned',
    body: `You were assigned to order ${booking.orderNumber}`,
    data: { bookingId: id },
  });

  emitBookingUpdated(updated);
  return updated;
}

export async function cancelBooking(
  id: number,
  userId: number,
  role: UserRole,
  reason?: string,
) {
  let booking;
  if (role === UserRole.CUSTOMER) {
    booking = await assertCustomerBookingAccess(id, userId);
  } else {
    booking = await assertOwnerBookingAccess(id, userId, role);
  }

  assertTransition(booking.status, BookingStatus.CANCELLED);

  const updated = await prisma.$transaction(async (tx) => {
    if (booking.assignment?.staffId) {
      await tx.staff.update({
        where: { id: booking.assignment.staffId },
        data: { availability: StaffAvailability.AVAILABLE },
      });
    }
    return tx.booking.update({
      where: { id },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date(),
        cancelReason: reason,
        cancelledBy: userId,
      },
      include: bookingInclude,
    });
  });

  await logStatus(id, booking.status, BookingStatus.CANCELLED, userId, reason || 'Cancelled');

  if (role === UserRole.CUSTOMER) {
    const ownerUserId = booking.shop?.owner?.userId;
    if (ownerUserId) {
      await notifyUser(ownerUserId, {
        type: 'ORDER_CANCELLED',
        title: 'Booking cancelled',
        body: `Customer cancelled ${booking.orderNumber}`,
        data: { bookingId: id },
      });
    }
  } else {
    await notifyUser(booking.customer.userId, {
      type: 'ORDER_CANCELLED',
      title: 'Booking cancelled',
      body: `Shop cancelled ${booking.orderNumber}`,
      data: { bookingId: id },
    });
  }

  emitBookingUpdated(updated);
  return updated;
}

export async function advanceStatus(
  id: number,
  userId: number,
  role: UserRole,
  status: BookingStatus,
  note?: string,
) {
  if (status === BookingStatus.COMPLETED || status === BookingStatus.AWAITING_PAYMENT) {
    throw new AppError(
      'Use payment submit/confirm endpoints to complete a booking',
      400,
    );
  }

  const booking = await getBooking(id, userId, role);
  assertTransition(booking.status, status);

  const updated = await prisma.$transaction(async (tx) => {
    if (status === BookingStatus.ON_THE_WAY && booking.assignment?.staffId) {
      await tx.staff.update({
        where: { id: booking.assignment.staffId },
        data: { availability: StaffAvailability.ON_THE_WAY },
      });
    }
    if (status === BookingStatus.IN_PROGRESS && booking.assignment?.staffId) {
      await tx.staff.update({
        where: { id: booking.assignment.staffId },
        data: { availability: StaffAvailability.WORKING },
      });
    }
    return tx.booking.update({ where: { id }, data: { status }, include: bookingInclude });
  });

  await logStatus(id, booking.status, status, userId, note);

  const customerNotifyMap: Partial<Record<BookingStatus, { type: string; title: string; body: string }>> = {
    ON_THE_WAY: {
      type: 'MECHANIC_ON_THE_WAY',
      title: 'Mechanic on the way',
      body: 'Your mechanic has started traveling to you',
    },
    ARRIVED: {
      type: 'MECHANIC_ARRIVED',
      title: 'Mechanic arrived',
      body: 'Your mechanic has arrived',
    },
    IN_PROGRESS: {
      type: 'REPAIR_STARTED',
      title: 'Repair started',
      body: 'Work on your vehicle has started',
    },
  };

  const n = customerNotifyMap[status];
  if (n) {
    await notifyUser(booking.customer.userId, {
      type: n.type,
      title: n.title,
      body: n.body,
      data: { bookingId: id },
    });
  }

  emitBookingUpdated(updated);
  return updated;
}

/** Owner marks job done and sends bill amount. Customer must pay next. */
export async function submitPayment(
  id: number,
  userId: number,
  role: UserRole,
  input: { amount: number; notes?: string },
) {
  const booking = await assertOwnerBookingAccess(id, userId, role);
  if (booking.status !== BookingStatus.IN_PROGRESS && booking.status !== BookingStatus.AWAITING_PAYMENT) {
    throw new AppError('Bill can only be sent when job is in progress', 400);
  }
  if (!input.amount || input.amount <= 0) {
    throw new AppError('Enter a valid amount', 400);
  }

  if (booking.status === BookingStatus.IN_PROGRESS) {
    assertTransition(booking.status, BookingStatus.AWAITING_PAYMENT);
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.payment.upsert({
      where: { bookingId: id },
      create: {
        bookingId: id,
        amount: input.amount,
        status: PaymentStatus.PENDING,
        notes: input.notes,
      },
      update: {
        amount: input.amount,
        status: PaymentStatus.PENDING,
        method: null,
        notes: input.notes,
        transactionId: null,
        submittedBy: null,
        submittedAt: null,
        confirmedAt: null,
        confirmedBy: null,
        paidAt: null,
      },
    });

    return tx.booking.update({
      where: { id },
      data: {
        status: BookingStatus.AWAITING_PAYMENT,
        totalPrice: input.amount,
        subtotal: input.amount,
      },
      include: bookingInclude,
    });
  });

  await logStatus(
    id,
    booking.status,
    BookingStatus.AWAITING_PAYMENT,
    userId,
    `Bill sent: PKR ${input.amount} — waiting customer payment`,
  );

  await notifyUser(booking.customer.userId, {
    type: 'PAYMENT_SUBMITTED',
    title: 'Bill ready — please pay',
    body: `Amount PKR ${input.amount}. Submit payment in the app so the shop can verify.`,
    data: { bookingId: id },
  });

  emitBookingUpdated(updated);
  return updated;
}

/** Customer submits payment (method). Booking stays open until owner verifies. */
export async function customerSubmitPayment(
  id: number,
  userId: number,
  input: {
    method: PaymentMethod;
    transactionId?: string;
    rating?: number;
    comment?: string;
  },
) {
  const booking = await assertCustomerBookingAccess(id, userId);
  if (booking.status !== BookingStatus.AWAITING_PAYMENT) {
    throw new AppError('Booking is not awaiting payment', 400);
  }
  if (!booking.payment) {
    throw new AppError('Shop has not sent the bill amount yet', 400);
  }
  if (booking.payment.status === PaymentStatus.SUBMITTED) {
    throw new AppError('Payment already submitted — waiting shop verification', 400);
  }
  if (booking.payment.status === PaymentStatus.CONFIRMED) {
    throw new AppError('Payment already confirmed', 400);
  }
  if (!input.method) {
    throw new AppError('Select a payment method', 400);
  }
  if (input.rating != null && (input.rating < 1 || input.rating > 5)) {
    throw new AppError('Rating must be between 1 and 5', 400);
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { bookingId: id },
      data: {
        method: input.method,
        status: PaymentStatus.SUBMITTED,
        transactionId: input.transactionId || null,
        submittedBy: userId,
        submittedAt: new Date(),
        confirmedAt: null,
        confirmedBy: null,
        paidAt: null,
      },
    });

    if (input.rating) {
      const existing = await tx.review.findFirst({
        where: { bookingId: id, authorId: userId },
      });
      if (existing) {
        await tx.review.update({
          where: { id: existing.id },
          data: { rating: input.rating, comment: input.comment?.trim() || null },
        });
      } else {
        await tx.review.create({
          data: {
            bookingId: id,
            authorId: userId,
            shopId: booking.shopId,
            staffId: booking.assignment?.staffId || undefined,
            rating: input.rating,
            comment: input.comment?.trim() || undefined,
          },
        });
      }

      const shopAgg = await tx.review.aggregate({
        where: { shopId: booking.shopId, isVisible: true },
        _avg: { rating: true },
        _count: { rating: true },
      });
      await tx.shop.update({
        where: { id: booking.shopId },
        data: {
          avgRating: shopAgg._avg.rating || input.rating,
          reviewCount: shopAgg._count.rating,
        },
      });

      if (booking.assignment?.staffId) {
        const staffAgg = await tx.review.aggregate({
          where: { staffId: booking.assignment.staffId, isVisible: true },
          _avg: { rating: true },
          _count: { rating: true },
        });
        await tx.staff.update({
          where: { id: booking.assignment.staffId },
          data: {
            avgRating: staffAgg._avg.rating || input.rating,
            reviewCount: staffAgg._count.rating,
          },
        });
      }
    }

    return tx.booking.findUniqueOrThrow({
      where: { id },
      include: bookingInclude,
    });
  });

  await logStatus(
    id,
    booking.status,
    BookingStatus.AWAITING_PAYMENT,
    userId,
    `Customer submitted payment via ${input.method}${input.rating ? ` · ${input.rating}★` : ''} — awaiting owner verify`,
  );

  const ownerUserId = booking.shop?.owner?.userId;
  if (ownerUserId) {
    await notifyUser(ownerUserId, {
      type: 'PAYMENT_SUBMITTED',
      title: 'Customer submitted payment',
      body: `${booking.orderNumber}: PKR ${Number(booking.payment.amount)} via ${input.method}. Verify to complete.`,
      data: { bookingId: id },
    });
  }

  emitBookingUpdated(updated);
  return updated;
}

/** Owner verifies customer payment → COMPLETED only when received. */
export async function confirmPayment(
  id: number,
  userId: number,
  role: UserRole,
  received: boolean,
  note?: string,
) {
  const booking = await assertOwnerBookingAccess(id, userId, role);
  if (booking.status !== BookingStatus.AWAITING_PAYMENT) {
    throw new AppError('No payment awaiting confirmation', 400);
  }
  if (!booking.payment) {
    throw new AppError('No payment record found', 400);
  }

  if (!received) {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { bookingId: id },
        data: {
          status: PaymentStatus.FAILED,
          notes: note || 'Payment not received — ask customer to resubmit',
          confirmedAt: null,
          confirmedBy: null,
          paidAt: null,
        },
      });
      return tx.booking.update({
        where: { id },
        data: { status: BookingStatus.AWAITING_PAYMENT },
        include: bookingInclude,
      });
    });
    await logStatus(
      id,
      booking.status,
      BookingStatus.AWAITING_PAYMENT,
      userId,
      note || 'Owner rejected payment — waiting customer resubmit',
    );
    await notifyUser(booking.customer.userId, {
      type: 'PAYMENT_SUBMITTED',
      title: 'Payment not verified',
      body: 'Shop could not confirm your payment. Please submit again.',
      data: { bookingId: id },
    });
    emitBookingUpdated(updated);
    return updated;
  }

  if (booking.payment.status !== PaymentStatus.SUBMITTED) {
    throw new AppError('Wait until the customer submits payment before verifying', 400);
  }

  assertTransition(booking.status, BookingStatus.COMPLETED);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { bookingId: id },
      data: {
        status: PaymentStatus.CONFIRMED,
        confirmedBy: userId,
        confirmedAt: new Date(),
        paidAt: new Date(),
        notes: note || booking.payment!.notes,
      },
    });
    if (booking.assignment?.staffId) {
      await tx.staff.update({
        where: { id: booking.assignment.staffId },
        data: { availability: StaffAvailability.AVAILABLE },
      });
    }
    return tx.booking.update({
      where: { id },
      data: { status: BookingStatus.COMPLETED, completedAt: new Date() },
      include: bookingInclude,
    });
  });

  await logStatus(id, booking.status, BookingStatus.COMPLETED, userId, 'Owner verified payment — booking completed');

  await notifyUser(booking.customer.userId, {
    type: 'PAYMENT_CONFIRMED',
    title: 'Booking completed',
    body: 'Shop verified your payment. Thank you for using FindMachenic!',
    data: { bookingId: id },
  });

  emitBookingUpdated(updated);
  return updated;
}
