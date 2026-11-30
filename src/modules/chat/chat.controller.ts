import { Request, Response, NextFunction } from 'express';
import * as chatService from './chat.service';
import { ok, created } from '../../utils/apiResponse';
import { AppError } from '../../utils/AppError';

export async function getMessages(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await chatService.listMessages(
      Number(req.params.bookingId),
      req.user!.id,
      req.user!.role,
      {
        page: Number(req.query.page),
        limit: Number(req.query.limit),
      },
    );
    return ok(res, result);
  } catch (err) {
    return next(err);
  }
}

export async function send(req: Request, res: Response, next: NextFunction) {
  try {
    const message = await chatService.sendMessage(
      Number(req.params.bookingId),
      req.user!.id,
      req.user!.role,
      {
        body: req.body.body,
        imageFilename: req.file?.filename,
      },
    );
    return created(res, message, 'Message sent');
  } catch (err) {
    return next(err);
  }
}

export async function ensure(req: Request, res: Response, next: NextFunction) {
  try {
    const conversation = await chatService.getOrCreateConversation(
      Number(req.params.bookingId),
      req.user!.id,
      req.user!.role,
    );
    return ok(res, conversation);
  } catch (err) {
    return next(err);
  }
}
