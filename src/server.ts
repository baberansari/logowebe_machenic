import http from 'http';
import { Server as SocketServer } from 'socket.io';
import app from './app';
import { env } from './config/env';
import { prisma } from './config/database';
import { verifyToken } from './utils/jwt';

async function bootstrap() {
  await prisma.$connect();

  const server = http.createServer(app);
  const io = new SocketServer(server, {
    cors: { origin: env.corsOrigin === '*' ? '*' : env.corsOrigin.split(',') },
  });

  io.use((socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string) ||
        (socket.handshake.headers.authorization || '').replace('Bearer ', '');
      if (!token) return next();
      const payload = verifyToken(token);
      (socket as unknown as { userId?: string }).userId = payload.id;
      return next();
    } catch {
      return next();
    }
  });

  io.on('connection', (socket) => {
    const userId = (socket as unknown as { userId?: string }).userId;
    if (userId) socket.join(`user:${userId}`);

    socket.on('join:user', (id: string) => {
      if (id) socket.join(`user:${id}`);
    });

    socket.on('join:booking', (bookingId: string) => {
      if (bookingId) socket.join(`booking:${bookingId}`);
    });

    socket.on('leave:booking', (bookingId: string) => {
      if (bookingId) socket.leave(`booking:${bookingId}`);
    });

    socket.on('disconnect', () => {
      // no-op
    });
  });

  (global as unknown as { io: SocketServer }).io = io;

  server.listen(env.port, '0.0.0.0', () => {
    console.log(`FindMachenic API listening on http://0.0.0.0:${env.port}`);
    console.log(`LAN access: http://192.168.18.28:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
