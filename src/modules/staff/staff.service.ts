import {
  BookingStatus,
  Prisma,
  StaffAvailability,
  UserRole,
  VehicleType,
  VerificationStatus,
} from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { hashPassword } from '../../utils/password';
import { publicUrl } from '../../middleware/upload';

const ACTIVE_ASSIGNMENT_STATUSES: BookingStatus[] = [
  BookingStatus.MECHANIC_ASSIGNED,
  BookingStatus.ON_THE_WAY,
  BookingStatus.ARRIVED,
  BookingStatus.IN_PROGRESS,
];

const staffInclude = {
  user: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      profileImage: true,
      verification: true,
      accountStatus: true,
    },
  },
  shop: {
    select: {
      id: true,
      name: true,
      city: true,
      isOpen: true,
      isActive: true,
    },
  },
  assignments: {
    where: {
      booking: {
        status: {
          in: ACTIVE_ASSIGNMENT_STATUSES,
        },
      },
    },
    include: {
      booking: {
        select: { id: true, orderNumber: true, status: true },
      },
    },
    take: 1,
  },
} satisfies Prisma.StaffInclude;

async function assertOwnerOfShop(shopId: string, userId: string, role: UserRole) {
  const shop = await prisma.shop.findFirst({
    where: { id: shopId, deletedAt: null },
    include: { owner: true },
  });
  if (!shop) throw new AppError('Shop not found', 404);
  if (role !== UserRole.ADMIN && shop.owner.userId !== userId) {
    throw new AppError('You can only manage staff for your own shops', 403);
  }
  return shop;
}

async function assertStaffAccess(staffId: string, userId: string, role: UserRole) {
  const staff = await prisma.staff.findFirst({
    where: { id: staffId, deletedAt: null },
    include: staffInclude,
  });
  if (!staff) throw new AppError('Staff member not found', 404);

  const shop = await prisma.shop.findFirst({
    where: { id: staff.shopId },
    include: { owner: true },
  });
  if (!shop) throw new AppError('Shop not found', 404);

  if (role === UserRole.ADMIN) return staff;
  if (role === UserRole.STAFF && staff.userId === userId) return staff;
  if (role === UserRole.SHOP_OWNER && shop.owner.userId === userId) return staff;

  throw new AppError('You do not have permission to manage this staff member', 403);
}

export async function createStaff(
  actorId: string,
  role: UserRole,
  input: {
    shopId: string;
    fullName: string;
    email: string;
    phone: string;
    password?: string;
    specialization?: string;
    experienceYears?: number;
    supportedVehicles?: VehicleType;
    skills?: string;
    availability?: StaffAvailability;
  },
) {
  await assertOwnerOfShop(input.shopId, actorId, role);

  const email = input.email.toLowerCase().trim();
  const phone = input.phone.trim();

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { phone }], deletedAt: null },
  });
  if (existing) {
    if (existing.email === email) throw new AppError('Email already registered', 409);
    throw new AppError('Phone already registered', 409);
  }

  const passwordHash = await hashPassword(input.password || 'Mechanic@123');

  const staff = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        fullName: input.fullName.trim(),
        email,
        phone,
        passwordHash,
        role: UserRole.STAFF,
        verification: VerificationStatus.PENDING,
      },
    });

    return tx.staff.create({
      data: {
        userId: user.id,
        shopId: input.shopId,
        specialization: input.specialization,
        experienceYears: input.experienceYears ?? 0,
        supportedVehicles: input.supportedVehicles ?? VehicleType.BOTH,
        skills: input.skills,
        availability: input.availability ?? StaffAvailability.OFFLINE,
      },
      include: staffInclude,
    });
  });

  return staff;
}

export async function listStaffByShop(shopId: string, actorId: string, role: UserRole) {
  if (role === UserRole.SHOP_OWNER || role === UserRole.ADMIN) {
    await assertOwnerOfShop(shopId, actorId, role);
  }

  return prisma.staff.findMany({
    where: { shopId, deletedAt: null },
    include: staffInclude,
    orderBy: { createdAt: 'desc' },
  });
}

export async function listMyStaff(actorId: string) {
  const owner = await prisma.shopOwnerProfile.findUnique({ where: { userId: actorId } });
  if (!owner) throw new AppError('Shop owner profile not found', 404);

  return prisma.staff.findMany({
    where: {
      deletedAt: null,
      shop: { ownerId: owner.id, deletedAt: null },
    },
    include: staffInclude,
    orderBy: { createdAt: 'desc' },
  });
}

export async function getStaffById(id: string, actorId: string, role: UserRole) {
  return assertStaffAccess(id, actorId, role);
}

export async function updateStaff(
  id: string,
  actorId: string,
  role: UserRole,
  data: {
    fullName?: string;
    phone?: string;
    specialization?: string;
    experienceYears?: number;
    supportedVehicles?: VehicleType;
    skills?: string;
    isActive?: boolean;
    shopId?: string;
  },
) {
  const staff = await assertStaffAccess(id, actorId, role);

  if (data.shopId && data.shopId !== staff.shopId) {
    await assertOwnerOfShop(data.shopId, actorId, role);
  }

  if (data.phone) {
    const taken = await prisma.user.findFirst({
      where: { phone: data.phone, id: { not: staff.userId }, deletedAt: null },
    });
    if (taken) throw new AppError('Phone already in use', 409);
  }

  await prisma.$transaction(async (tx) => {
    if (data.fullName || data.phone) {
      await tx.user.update({
        where: { id: staff.userId },
        data: {
          ...(data.fullName ? { fullName: data.fullName } : {}),
          ...(data.phone ? { phone: data.phone } : {}),
        },
      });
    }

    await tx.staff.update({
      where: { id },
      data: {
        ...(data.specialization !== undefined ? { specialization: data.specialization } : {}),
        ...(data.experienceYears !== undefined ? { experienceYears: data.experienceYears } : {}),
        ...(data.supportedVehicles !== undefined
          ? { supportedVehicles: data.supportedVehicles }
          : {}),
        ...(data.skills !== undefined ? { skills: data.skills } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.shopId !== undefined ? { shopId: data.shopId } : {}),
      },
    });
  });

  return prisma.staff.findUniqueOrThrow({ where: { id }, include: staffInclude });
}

export async function setAvailability(
  id: string,
  actorId: string,
  role: UserRole,
  availability: StaffAvailability,
) {
  await assertStaffAccess(id, actorId, role);
  return prisma.staff.update({
    where: { id },
    data: { availability },
    include: staffInclude,
  });
}

export async function deleteStaff(id: string, actorId: string, role: UserRole) {
  const staff = await assertStaffAccess(id, actorId, role);

  const activeAssignment = await prisma.mechanicAssignment.findFirst({
    where: {
      staffId: id,
      booking: {
        status: { in: ACTIVE_ASSIGNMENT_STATUSES },
      },
    },
  });
  if (activeAssignment) {
    throw new AppError('Cannot delete staff with an active assignment', 400);
  }

  const email = staff.user.email;
  const phone = staff.user.phone;

  await prisma.$transaction(async (tx) => {
    await tx.staff.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
        availability: StaffAvailability.OFFLINE,
      },
    });
    await tx.user.update({
      where: { id: staff.userId },
      data: {
        deletedAt: new Date(),
        accountStatus: 'DELETED',
        email: `deleted_${Date.now()}_${email}`,
        phone: `deleted_${Date.now()}_${phone}`,
      },
    });
  });

  return { message: 'Staff member deleted' };
}

export async function uploadStaffAvatar(
  id: string,
  actorId: string,
  role: UserRole,
  filename: string,
) {
  const staff = await assertStaffAccess(id, actorId, role);
  const url = publicUrl(filename);
  await prisma.user.update({
    where: { id: staff.userId },
    data: { profileImage: url },
  });
  return prisma.staff.findUniqueOrThrow({ where: { id }, include: staffInclude });
}

export async function listAvailableForShop(
  shopId: string,
  actorId: string,
  role: UserRole,
  vehicleType?: VehicleType,
) {
  await assertOwnerOfShop(shopId, actorId, role);

  const where: Prisma.StaffWhereInput = {
    shopId,
    deletedAt: null,
    isActive: true,
    availability: StaffAvailability.AVAILABLE,
    assignments: {
      none: {
        booking: {
          status: { in: ACTIVE_ASSIGNMENT_STATUSES },
        },
      },
    },
  };

  if (vehicleType === VehicleType.CAR || vehicleType === VehicleType.BIKE) {
    where.OR = [
      { supportedVehicles: vehicleType },
      { supportedVehicles: VehicleType.BOTH },
    ];
  }

  return prisma.staff.findMany({
    where,
    include: staffInclude,
    orderBy: { avgRating: 'desc' },
  });
}
