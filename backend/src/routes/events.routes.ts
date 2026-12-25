import { Router } from 'express';
import {
  requireAuth,
  requirePermission,
  requireTreeAccess,
  requireTreeMember,
  requireWritePermission,
} from '../middleware/auth.middleware.js';
import {
  createEventSchema,
  listEventsQuerySchema,
  scanLongevitySchema,
  upcomingEventsQuerySchema,
  updateEventSchema,
} from '../schemas/events.schema.js';
import * as eventsService from '../services/events.service.js';
import { formatDateVn } from '../utils/dates.js';
import { hidesLivingDetails } from '../services/access.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';

export const eventsRouter = Router();

// Register static sub-routes BEFORE /:eventId
eventsRouter.get(
  '/trees/:treeId/events/upcoming',
  requireAuth,
  requirePermission('su-kien'),
  requireTreeMember,
  asyncHandler(async (req, res) => {
    const query = upcomingEventsQuerySchema.parse(req.query);
    const result = await eventsService.getUpcomingEvents(
      String(req.params.treeId),
      query,
      hidesLivingDetails(res.locals.access)
    );
    sendOk(res, 'Lấy danh sách nhắc giỗ và mừng thọ sắp tới thành công.', result);
  })
);

eventsRouter.post(
  '/trees/:treeId/events/scan-longevity',
  requireAuth,
  requireWritePermission('su-kien'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const body = scanLongevitySchema.parse(req.body ?? {});
    const result = await eventsService.scanLongevityEvents(String(req.params.treeId), body.year);
    const msg =
      result.missedCount > 0
        ? `Lễ mừng thọ năm ${result.year} tổ chức vào mùng 4 Tết (${formatDateVn(result.celebrationDate)}), ngày này đã qua nên không lập lịch nữa. Hãy chọn năm ${result.year + 1} để lập lịch trước.`
        : result.createdCount === 0
          ? `Đã rà soát năm ${result.year}: tất cả các cụ chạm mốc tuổi mừng thọ đều đã có trong danh sách.`
          : `Đã phát hiện và khởi tạo tự động ${result.createdCount} sự kiện Mừng thọ cho năm ${result.year}.`;
    sendOk(res, msg, result);
  })
);

eventsRouter.get(
  '/trees/:treeId/events',
  requireAuth,
  requirePermission('su-kien'),
  requireTreeMember,
  asyncHandler(async (req, res) => {
    const query = listEventsQuerySchema.parse(req.query);
    const result = await eventsService.listEvents(
      String(req.params.treeId),
      query,
      hidesLivingDetails(res.locals.access)
    );
    sendOk(res, 'Lấy danh sách sự kiện dòng họ thành công.', result);
  })
);

eventsRouter.post(
  '/trees/:treeId/events',
  requireAuth,
  requireWritePermission('su-kien'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const body = createEventSchema.parse(req.body);
    const created = await eventsService.createEvent(String(req.params.treeId), body);
    sendOk(res, `Đã thêm sự kiện "${created.tenSuKien}" vào lịch dòng họ.`, created, 201);
  })
);

eventsRouter.put(
  '/trees/:treeId/events/:eventId',
  requireAuth,
  requireWritePermission('su-kien'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const body = updateEventSchema.parse(req.body);
    const updated = await eventsService.updateEvent(
      String(req.params.treeId),
      String(req.params.eventId),
      body
    );
    sendOk(res, 'Đã cập nhật thông tin sự kiện dòng họ.', updated);
  })
);

eventsRouter.delete(
  '/trees/:treeId/events/:eventId',
  requireAuth,
  requireWritePermission('su-kien'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const deleted = await eventsService.deleteEvent(
      String(req.params.treeId),
      String(req.params.eventId)
    );
    sendOk(res, 'Đã xóa sự kiện khỏi lịch dòng họ.', deleted);
  })
);
