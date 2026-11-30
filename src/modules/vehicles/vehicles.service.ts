import { VehicleType } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';

async function getCustomerProfile(userId: string) {
  const profile = await prisma.customerProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError('Customer profile not found', 404);
  return profile;
}

export async function listVehicles(userId: string) {
  const customer = await getCustomerProfile(userId);
  return prisma.vehicle.findMany({
    where: { customerId: customer.id, deletedAt: null },
    orderBy: { createdAt: 'desc' },
  });
}

export async function getVehicle(userId: string, id: string) {
  const customer = await getCustomerProfile(userId);
  const vehicle = await prisma.vehicle.findFirst({
    where: { id, customerId: customer.id, deletedAt: null },
  });
  if (!vehicle) throw new AppError('Vehicle not found', 404);
  return vehicle;
}

export async function createVehicle(
  userId: string,
  data: {
    type: VehicleType;
    brand: string;
    model: string;
    year?: number;
    registration?: string;
    engineDetails?: string;
    images?: string[];
  },
) {
  const customer = await getCustomerProfile(userId);
  return prisma.vehicle.create({
    data: {
      customerId: customer.id,
      type: data.type,
      brand: data.brand.trim(),
      model: data.model.trim(),
      year: data.year,
      registration: data.registration,
      engineDetails: data.engineDetails,
      images: data.images ? JSON.stringify(data.images) : null,
    },
  });
}

export async function updateVehicle(
  userId: string,
  id: string,
  data: Partial<{
    type: VehicleType;
    brand: string;
    model: string;
    year: number | null;
    registration: string | null;
    engineDetails: string | null;
    images: string[];
  }>,
) {
  await getVehicle(userId, id);
  return prisma.vehicle.update({
    where: { id },
    data: {
      ...(data.type !== undefined ? { type: data.type } : {}),
      ...(data.brand !== undefined ? { brand: data.brand.trim() } : {}),
      ...(data.model !== undefined ? { model: data.model.trim() } : {}),
      ...(data.year !== undefined ? { year: data.year } : {}),
      ...(data.registration !== undefined ? { registration: data.registration } : {}),
      ...(data.engineDetails !== undefined ? { engineDetails: data.engineDetails } : {}),
      ...(data.images !== undefined ? { images: JSON.stringify(data.images) } : {}),
    },
  });
}

export async function deleteVehicle(userId: string, id: string) {
  await getVehicle(userId, id);
  await prisma.vehicle.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
  return { message: 'Vehicle deleted' };
}
