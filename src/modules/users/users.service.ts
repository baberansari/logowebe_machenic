import { AccountStatus, Prisma, UserRole } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { sanitizeUser } from '../../utils/sanitizeUser';
import { publicUrl } from '../../middleware/upload';

export async function listUsers(query: {
  role?: UserRole;
  page?: number;
  limit?: number;
  search?: string;
}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    ...(query.role ? { role: query.role } : {}),
    ...(query.search
      ? {
          OR: [
            { fullName: { contains: query.search } },
            { email: { contains: query.search } },
            { phone: { contains: query.search } },
          ],
        }
      : {}),
  };

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        customerProfile: true,
        shopOwnerProfile: true,
        staffProfile: true,
      },
    }),
  ]);

  return {
    items: users.map(sanitizeUser),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function getUserById(id: string) {
  const user = await prisma.user.findFirst({
    where: { id, deletedAt: null },
    include: {
      customerProfile: { include: { vehicles: { where: { deletedAt: null } } } },
      shopOwnerProfile: { include: { shops: { where: { deletedAt: null } } } },
      staffProfile: { include: { shop: true } },
    },
  });

  if (!user) throw new AppError('User not found', 404);
  return sanitizeUser(user);
}

export async function updateProfile(
  userId: string,
  data: {
    fullName?: string;
    phone?: string;
    address?: string;
    city?: string;
    area?: string;
    postalCode?: string;
    latitude?: number;
    longitude?: number;
  },
) {
  if (data.phone) {
    const taken = await prisma.user.findFirst({
      where: { phone: data.phone, id: { not: userId }, deletedAt: null },
    });
    if (taken) throw new AppError('Phone number already in use', 409);
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.city !== undefined ? { city: data.city } : {}),
      ...(data.area !== undefined ? { area: data.area } : {}),
      ...(data.postalCode !== undefined ? { postalCode: data.postalCode } : {}),
      ...(data.latitude !== undefined ? { latitude: data.latitude } : {}),
      ...(data.longitude !== undefined ? { longitude: data.longitude } : {}),
    },
    include: {
      customerProfile: true,
      shopOwnerProfile: true,
      staffProfile: true,
    },
  });

  return sanitizeUser(user);
}

export async function updateProfileImage(userId: string, filename: string) {
  const url = publicUrl(filename);
  const user = await prisma.user.update({
    where: { id: userId },
    data: { profileImage: url },
  });
  return sanitizeUser(user);
}

export async function updateAccountStatus(id: string, accountStatus: AccountStatus) {
  const user = await prisma.user.findFirst({ where: { id, deletedAt: null } });
  if (!user) throw new AppError('User not found', 404);
  if (user.role === UserRole.ADMIN) {
    throw new AppError('Cannot change admin account status this way', 403);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { accountStatus },
  });
  return sanitizeUser(updated);
}

export async function deleteAccount(userId: string) {
  const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
  if (!user) throw new AppError('User not found', 404);

  await prisma.user.update({
    where: { id: userId },
    data: {
      deletedAt: new Date(),
      accountStatus: AccountStatus.DELETED,
      email: `deleted_${Date.now()}_${user.email}`,
      phone: `deleted_${Date.now()}_${user.phone}`,
    },
  });

  return { message: 'Account deleted successfully' };
}
