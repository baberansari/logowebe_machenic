import { AccountStatus, UserRole } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { hashPassword, comparePassword } from '../../utils/password';
import { signToken } from '../../utils/jwt';
import { sanitizeUser } from '../../utils/sanitizeUser';

interface RegisterInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: 'CUSTOMER' | 'SHOP_OWNER';
  address?: string;
  city?: string;
  area?: string;
  postalCode?: string;
}

interface LoginInput {
  email: string;
  password: string;
  fcmToken?: string;
}

export async function registerUser(input: RegisterInput) {
  const email = input.email.toLowerCase().trim();
  const phone = input.phone.trim();

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email }, { phone }],
      deletedAt: null,
    },
  });

  if (existing) {
    if (existing.email === email) throw new AppError('Email is already registered', 409);
    throw new AppError('Phone number is already registered', 409);
  }

  const passwordHash = await hashPassword(input.password);
  const role = input.role as UserRole;

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName: input.fullName.trim(),
        email,
        phone,
        passwordHash,
        role,
        address: input.address,
        city: input.city,
        area: input.area,
        postalCode: input.postalCode,
      },
    });

    if (role === UserRole.CUSTOMER) {
      await tx.customerProfile.create({ data: { userId: created.id } });
    } else if (role === UserRole.SHOP_OWNER) {
      await tx.shopOwnerProfile.create({ data: { userId: created.id } });
    }

    return created;
  });

  const token = signToken({
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
  });

  return { user: sanitizeUser(user), token };
}

export async function loginUser(input: LoginInput) {
  const email = input.email.toLowerCase().trim();

  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    include: {
      customerProfile: true,
      shopOwnerProfile: true,
      staffProfile: true,
    },
  });

  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  if (user.accountStatus === AccountStatus.SUSPENDED) {
    throw new AppError('Account is suspended. Contact support.', 403);
  }

  if (user.accountStatus === AccountStatus.INACTIVE) {
    throw new AppError('Account is inactive', 403);
  }

  if (user.accountStatus === AccountStatus.DELETED) {
    throw new AppError('Account not found', 401);
  }

  const valid = await comparePassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      lastLoginAt: new Date(),
      ...(input.fcmToken ? { fcmToken: input.fcmToken } : {}),
    },
  });

  const token = signToken({
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
  });

  return { user: sanitizeUser(user), token };
}

export async function updateFcmToken(userId: number, fcmToken: string) {
  const token = (fcmToken || '').trim();
  if (!token) throw new AppError('fcmToken is required', 400);

  const user = await prisma.user.update({
    where: { id: userId },
    data: { fcmToken: token },
  });
  return sanitizeUser(user);
}

export async function getMe(userId: number) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: {
      customerProfile: true,
      shopOwnerProfile: { include: { shops: { where: { deletedAt: null } } } },
      staffProfile: { include: { shop: true } },
    },
  });

  if (!user) throw new AppError('User not found', 404);
  return sanitizeUser(user);
}

export async function changePassword(
  userId: number,
  currentPassword: string,
  newPassword: string,
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.deletedAt) throw new AppError('User not found', 404);

  const valid = await comparePassword(currentPassword, user.passwordHash);
  if (!valid) throw new AppError('Current password is incorrect', 400);

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });

  return { message: 'Password updated successfully' };
}
