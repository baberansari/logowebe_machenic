import { Server as SocketServer } from 'socket.io';

export function getIO(): SocketServer | null {
  return (global as unknown as { io?: SocketServer }).io || null;
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  getIO()?.to(`user:${userId}`).emit(event, payload);
}

export function emitToBooking(bookingId: string, event: string, payload: unknown) {
  getIO()?.to(`booking:${bookingId}`).emit(event, payload);
}

export function emitBookingUpdated(booking: { id: string; customer?: { userId?: string }; shop?: { owner?: { userId?: string } } }) {
  const payload = { bookingId: booking.id, booking };
  emitToBooking(booking.id, 'booking:updated', payload);
  if (booking.customer?.userId) emitToUser(booking.customer.userId, 'booking:updated', payload);
  if (booking.shop?.owner?.userId) emitToUser(booking.shop.owner.userId, 'booking:updated', payload);
}
