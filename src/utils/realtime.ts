import { Server as SocketServer } from 'socket.io';

export function getIO(): SocketServer | null {
  return (global as unknown as { io?: SocketServer }).io || null;
}

export function emitToUser(userId: number, event: string, payload: unknown) {
  getIO()?.to(`user:${userId}`).emit(event, payload);
}

export function emitToBooking(bookingId: number, event: string, payload: unknown) {
  getIO()?.to(`booking:${bookingId}`).emit(event, payload);
}

export function emitBookingUpdated(booking: { id: number; customer?: { userId?: number }; shop?: { owner?: { userId?: number } } }) {
  const payload = { bookingId: booking.id, booking };
  emitToBooking(booking.id, 'booking:updated', payload);
  if (booking.customer?.userId) emitToUser(booking.customer.userId, 'booking:updated', payload);
  if (booking.shop?.owner?.userId) emitToUser(booking.shop.owner.userId, 'booking:updated', payload);
}
