import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { publicUrl } from '../../middleware/upload';
import { haversineKm } from '../../utils/geo';

async function getOwnerProfileId(userId: string) {
  const profile = await prisma.shopOwnerProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError('Shop owner profile not found', 404);
  return profile;
}

async function assertShopOwnership(shopId: string, userId: string, role: UserRole) {
  const shop = await prisma.shop.findFirst({
    where: { id: shopId, deletedAt: null },
    include: { owner: true },
  });
  if (!shop) throw new AppError('Shop not found', 404);
  if (role !== UserRole.ADMIN && shop.owner.userId !== userId) {
    throw new AppError('You can only manage your own shops', 403);
  }
  return shop;
}

const shopInclude = {
  hours: { orderBy: { dayOfWeek: 'asc' as const } },
  holidays: { orderBy: { date: 'asc' as const } },
  staff: {
    where: { deletedAt: null },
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
  owner: {
    include: {
      user: {
        select: { id: true, fullName: true, phone: true, email: true, verification: true },
      },
    },
  },
  _count: { select: { services: true, packages: true, reviews: true } },
};

export async function createShop(
  userId: string,
  data: {
    name: string;
    description?: string;
    phone: string;
    whatsapp?: string;
    email?: string;
    address: string;
    city: string;
    area?: string;
    postalCode?: string;
    latitude: number;
    longitude: number;
    openingTime?: string;
    closingTime?: string;
    supportsCars?: boolean;
    supportsBikes?: boolean;
    isOpen?: boolean;
  },
) {
  const owner = await getOwnerProfileId(userId);

  const shop = await prisma.shop.create({
    data: {
      ownerId: owner.id,
      name: data.name.trim(),
      description: data.description,
      phone: data.phone.trim(),
      whatsapp: data.whatsapp,
      email: data.email,
      address: data.address.trim(),
      city: data.city.trim(),
      area: data.area,
      postalCode: data.postalCode,
      latitude: data.latitude,
      longitude: data.longitude,
      openingTime: data.openingTime || '09:00',
      closingTime: data.closingTime || '18:00',
      supportsCars: data.supportsCars ?? true,
      supportsBikes: data.supportsBikes ?? true,
      isOpen: data.isOpen ?? false,
      hours: {
        create: Array.from({ length: 7 }, (_, dayOfWeek) => ({
          dayOfWeek,
          openTime: data.openingTime || '09:00',
          closeTime: data.closingTime || '18:00',
          isClosed: dayOfWeek === 0,
        })),
      },
    },
    include: shopInclude,
  });

  return shop;
}

export async function listMyShops(userId: string) {
  const owner = await getOwnerProfileId(userId);
  return prisma.shop.findMany({
    where: { ownerId: owner.id, deletedAt: null },
    include: shopInclude,
    orderBy: { createdAt: 'desc' },
  });
}

export async function listPublicShops(query: {
  city?: string;
  search?: string;
  page?: number;
  limit?: number;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  vehicleType?: 'CAR' | 'BIKE';
  openOnly?: boolean;
  minRating?: number;
}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;
  const hasLocation =
    query.lat !== undefined &&
    query.lng !== undefined &&
    !Number.isNaN(query.lat) &&
    !Number.isNaN(query.lng);
  const radiusKm = query.radiusKm ?? 25;

  const where: Prisma.ShopWhereInput = {
    deletedAt: null,
    isActive: true,
    ...(query.openOnly ? { isOpen: true } : {}),
    ...(query.city ? { city: { contains: query.city } } : {}),
    ...(query.vehicleType === 'CAR' ? { supportsCars: true } : {}),
    ...(query.vehicleType === 'BIKE' ? { supportsBikes: true } : {}),
    ...(query.minRating ? { avgRating: { gte: query.minRating } } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search } },
            { city: { contains: query.search } },
            { area: { contains: query.search } },
            { address: { contains: query.search } },
          ],
        }
      : {}),
  };

  // When sorting by distance we fetch a wider pool then filter/sort in memory
  const fetchTake = hasLocation ? Math.min(300, limit * 10) : limit;
  const fetchSkip = hasLocation ? 0 : skip;

  const [totalRaw, rows] = await Promise.all([
    prisma.shop.count({ where }),
    prisma.shop.findMany({
      where,
      skip: fetchSkip,
      take: fetchTake,
      orderBy: hasLocation
        ? [{ createdAt: 'desc' }]
        : [{ avgRating: 'desc' }, { createdAt: 'desc' }],
      include: {
        hours: true,
        staff: {
          where: {
            deletedAt: null,
            isActive: true,
            availability: { in: ['AVAILABLE', 'ON_THE_WAY', 'WORKING'] },
          },
          select: {
            id: true,
            availability: true,
            specialization: true,
            supportedVehicles: true,
            avgRating: true,
            user: { select: { fullName: true, profileImage: true, verification: true } },
          },
          take: 5,
        },
        owner: {
          include: {
            user: { select: { fullName: true, verification: true } },
          },
        },
        _count: { select: { staff: true, services: true, reviews: true } },
      },
    }),
  ]);

  let items = rows.map((shop) => {
    const lat = Number(shop.latitude);
    const lng = Number(shop.longitude);
    const distanceKm =
      hasLocation && query.lat !== undefined && query.lng !== undefined
        ? Number(haversineKm(query.lat, query.lng, lat, lng).toFixed(2))
        : null;
    return { ...shop, distanceKm };
  });

  if (hasLocation) {
    items = items
      .filter((s) => s.distanceKm !== null && s.distanceKm <= radiusKm)
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    const total = items.length;
    items = items.slice(skip, skip + limit);
    return {
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
      center: { latitude: query.lat, longitude: query.lng },
      radiusKm,
    };
  }

  return {
    items,
    pagination: { page, limit, total: totalRaw, pages: Math.ceil(totalRaw / limit) || 1 },
    center: null,
    radiusKm: null,
  };
}

export async function getShopById(id: string) {
  const shop = await prisma.shop.findFirst({
    where: { id, deletedAt: null },
    include: {
      ...shopInclude,
      services: { where: { deletedAt: null, isActive: true } },
      packages: { where: { deletedAt: null, isActive: true }, include: { services: true } },
    },
  });
  if (!shop) throw new AppError('Shop not found', 404);
  return shop;
}

export async function updateShop(
  shopId: string,
  userId: string,
  role: UserRole,
  data: Record<string, unknown>,
) {
  await assertShopOwnership(shopId, userId, role);

  const allowed = [
    'name',
    'description',
    'phone',
    'whatsapp',
    'email',
    'address',
    'city',
    'area',
    'postalCode',
    'latitude',
    'longitude',
    'openingTime',
    'closingTime',
    'supportsCars',
    'supportsBikes',
    'isActive',
    'isOpen',
  ] as const;

  const updateData: Prisma.ShopUpdateInput = {};
  for (const key of allowed) {
    if (data[key] !== undefined) {
      (updateData as Record<string, unknown>)[key] = data[key];
    }
  }

  return prisma.shop.update({
    where: { id: shopId },
    data: updateData,
    include: shopInclude,
  });
}

export async function setShopOpen(
  shopId: string,
  userId: string,
  role: UserRole,
  isOpen: boolean,
) {
  await assertShopOwnership(shopId, userId, role);
  return prisma.shop.update({
    where: { id: shopId },
    data: { isOpen },
    include: shopInclude,
  });
}

export async function deleteShop(shopId: string, userId: string, role: UserRole) {
  await assertShopOwnership(shopId, userId, role);
  await prisma.shop.update({
    where: { id: shopId },
    data: { deletedAt: new Date(), isActive: false, isOpen: false },
  });
  return { message: 'Shop deleted successfully' };
}

export async function uploadShopImage(
  shopId: string,
  userId: string,
  role: UserRole,
  field: 'logo' | 'coverImage',
  filename: string,
) {
  await assertShopOwnership(shopId, userId, role);
  const url = publicUrl(filename);
  return prisma.shop.update({
    where: { id: shopId },
    data: { [field]: url },
    include: shopInclude,
  });
}

export async function setShopHours(
  shopId: string,
  userId: string,
  role: UserRole,
  hours: Array<{ dayOfWeek: number; openTime: string; closeTime: string; isClosed?: boolean }>,
) {
  await assertShopOwnership(shopId, userId, role);

  await prisma.$transaction(async (tx) => {
    await tx.shopHour.deleteMany({ where: { shopId } });
    await tx.shopHour.createMany({
      data: hours.map((h) => ({
        shopId,
        dayOfWeek: h.dayOfWeek,
        openTime: h.openTime,
        closeTime: h.closeTime,
        isClosed: h.isClosed ?? false,
      })),
    });
  });

  return getShopById(shopId);
}

export async function addHoliday(
  shopId: string,
  userId: string,
  role: UserRole,
  date: string,
  reason?: string,
) {
  await assertShopOwnership(shopId, userId, role);
  const holiday = await prisma.shopHoliday.create({
    data: {
      shopId,
      date: new Date(date),
      reason,
    },
  });
  return holiday;
}

export async function removeHoliday(
  shopId: string,
  holidayId: string,
  userId: string,
  role: UserRole,
) {
  await assertShopOwnership(shopId, userId, role);
  const holiday = await prisma.shopHoliday.findFirst({ where: { id: holidayId, shopId } });
  if (!holiday) throw new AppError('Holiday not found', 404);
  await prisma.shopHoliday.delete({ where: { id: holidayId } });
  return { message: 'Holiday removed' };
}
