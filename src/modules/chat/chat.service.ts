import { UserRole } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { emitToBooking, emitToUser } from '../../utils/realtime';
import { notifyUser } from '../../utils/fcm';
import { publicUrl } from '../../middleware/upload';

async function assertBookingChatAccess(bookingId: number, userId: number, role: UserRole) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      customer: true,
      shop: { include: { owner: true } },
      assignment: { include: { staff: true } },
    },
  });
  if (!booking) throw new AppError('Booking not found', 404);

  const allowed =
    role === UserRole.ADMIN ||
    booking.customer.userId === userId ||
    booking.shop.owner.userId === userId ||
    booking.assignment?.staff?.userId === userId;

  if (!allowed) throw new AppError('Not allowed to access this chat', 403);
  return booking;
}

export async function getOrCreateConversation(bookingId: number, userId: number, role: UserRole) {
  const booking = await assertBookingChatAccess(bookingId, userId, role);

  let conversation = await prisma.chatConversation.findUnique({
    where: { bookingId },
    include: {
      participants: {
        include: {
          user: {
            select: { id: true, fullName: true, profileImage: true, role: true },
          },
        },
      },
    },
  });

  if (!conversation) {
    const participantIds = new Set<number>([
      booking.customer.userId,
      booking.shop.owner.userId,
    ]);
    if (booking.assignment?.staff?.userId) {
      participantIds.add(booking.assignment.staff.userId);
    }

    conversation = await prisma.chatConversation.create({
      data: {
        bookingId,
        participants: {
          create: [...participantIds].map((uid) => ({ userId: uid })),
        },
      },
      include: {
        participants: {
          include: {
            user: {
              select: { id: true, fullName: true, profileImage: true, role: true },
            },
          },
        },
      },
    });
  } else if (booking.assignment?.staff?.userId) {
    const exists = conversation.participants.some(
      (p) => p.userId === booking.assignment!.staff!.userId,
    );
    if (!exists) {
      await prisma.chatParticipant.create({
        data: {
          conversationId: conversation.id,
          userId: booking.assignment.staff.userId,
        },
      });
      conversation = await prisma.chatConversation.findUniqueOrThrow({
        where: { bookingId },
        include: {
          participants: {
            include: {
              user: {
                select: { id: true, fullName: true, profileImage: true, role: true },
              },
            },
          },
        },
      });
    }
  }

  return conversation;
}

export async function listMessages(
  bookingId: number,
  userId: number,
  role: UserRole,
  query: { page?: number; limit?: number },
) {
  const conversation = await getOrCreateConversation(bookingId, userId, role);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
  const skip = (page - 1) * limit;

  const [total, messages] = await Promise.all([
    prisma.chatMessage.count({ where: { conversationId: conversation.id } }),
    prisma.chatMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        sender: {
          select: { id: true, fullName: true, profileImage: true, role: true },
        },
      },
    }),
  ]);

  await prisma.chatParticipant.updateMany({
    where: { conversationId: conversation.id, userId },
    data: { lastReadAt: new Date() },
  });

  return {
    conversation,
    items: messages.reverse(),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  };
}

export async function sendMessage(
  bookingId: number,
  userId: number,
  role: UserRole,
  input: { body?: string; imageFilename?: string },
) {
  if (!input.body?.trim() && !input.imageFilename) {
    throw new AppError('Message body or image is required', 400);
  }

  const conversation = await getOrCreateConversation(bookingId, userId, role);

  const message = await prisma.chatMessage.create({
    data: {
      conversationId: conversation.id,
      senderId: userId,
      body: input.body?.trim() || null,
      imageUrl: input.imageFilename ? publicUrl(input.imageFilename) : null,
    },
    include: {
      sender: {
        select: { id: true, fullName: true, profileImage: true, role: true },
      },
    },
  });

  await prisma.chatConversation.update({
    where: { id: conversation.id },
    data: { updatedAt: new Date() },
  });

  const payload = { bookingId, message };
  emitToBooking(bookingId, 'chat:message', payload);

  const recipients = conversation.participants
    .map((p) => p.userId)
    .filter((id) => id !== userId);

  for (const recipientId of recipients) {
    emitToUser(recipientId, 'chat:message', payload);
    await notifyUser(recipientId, {
      type: 'NEW_CHAT_MESSAGE',
      title: 'New message',
      body: input.body?.trim() || 'Sent an image',
      data: { bookingId, messageId: message.id },
    });
  }

  return message;
}
