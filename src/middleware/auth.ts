import { NextFunction, Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { verifyToken } from '../utils/jwt';
import { fail } from '../utils/apiResponse';
import { prisma } from '../config/database';
import { AccountStatus } from '@prisma/client';

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return fail(res, 'Authentication required', 401);
    }

    const token = header.slice(7);
    const payload = verifyToken(token);

    const user = await prisma.user.findFirst({
      where: {
        id: payload.id,
        deletedAt: null,
        accountStatus: { not: AccountStatus.DELETED },
      },
    });

    if (!user) {
      return fail(res, 'User not found or deactivated', 401);
    }

    if (user.accountStatus === AccountStatus.SUSPENDED) {
      return fail(res, 'Account is suspended', 403);
    }

    if (user.accountStatus === AccountStatus.INACTIVE) {
      return fail(res, 'Account is inactive', 403);
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    };

    return next();
  } catch {
    return fail(res, 'Invalid or expired token', 401);
  }
}

export function authorize(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return fail(res, 'Authentication required', 401);
    }
    if (roles.length && !roles.includes(req.user.role)) {
      return fail(res, 'You do not have permission to perform this action', 403);
    }
    return next();
  };
}
