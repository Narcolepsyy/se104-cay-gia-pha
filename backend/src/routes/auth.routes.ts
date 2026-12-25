import { Router } from 'express';
import { requireAuth, requirePermission } from '../middleware/auth.middleware.js';
import {
  changePasswordSchema,
  createAccountSchema,
  createRoleSchema,
  listAccountsQuerySchema,
  loginSchema,
  registerSchema,
  updateAccountSchema,
  updateAccountStatusSchema,
  updateRolePermissionsSchema,
} from '../schemas/auth.schema.js';
import * as authService from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/errors.js';
import {
  assertAllowed,
  assertLoginAllowed,
  clearLoginFailures,
  recordAttempt,
} from '../utils/loginThrottle.js';
import { sendOk } from '../utils/response.js';

export const authRouter = Router();

// Public Auth endpoints
authRouter.post(
  '/auth/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const throttleKey = `${req.ip}|${body.tenDangNhap.toLowerCase()}`;
    assertLoginAllowed(throttleKey);
    try {
      const result = await authService.login(body.tenDangNhap, body.matKhau);
      clearLoginFailures(throttleKey);
      sendOk(res, 'Đăng nhập thành công.', result);
    } catch (err) {
      if (err instanceof AppError && err.status === 401) recordAttempt(throttleKey);
      throw err;
    }
  })
);

const REGISTRATIONS_PER_WINDOW = 20;

authRouter.post(
  '/auth/register',
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    const throttleKey = `register|${req.ip}`;
    assertAllowed(throttleKey, 'Đăng ký quá nhiều lần.', REGISTRATIONS_PER_WINDOW);
    const result = await authService.register(body);
    recordAttempt(throttleKey);
    sendOk(res, `Chào ${body.hoTenHienThi}, tài khoản "${body.tenDangNhap}" đã sẵn sàng.`, result, 201);
  })
);

authRouter.post(
  '/auth/guest',
  asyncHandler(async (_req, res) => {
    const result = await authService.loginAsGuest();
    sendOk(res, 'Đã đăng nhập chế độ Khách tra cứu.', result);
  })
);

// Authenticated session endpoints
authRouter.get(
  '/auth/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await authService.getMe(req.auth!.tenDangNhap);
    sendOk(res, 'Lấy thông tin phiên đăng nhập thành công.', result);
  })
);

authRouter.post(
  '/auth/refresh',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await authService.refreshSession(req.auth!.tenDangNhap);
    sendOk(res, 'Làm mới phiên đăng nhập thành công.', result);
  })
);

const handleChangePassword = asyncHandler(async (req, res) => {
  const body = changePasswordSchema.parse(req.body);
  const result = await authService.changePassword(
    req.auth!.tenDangNhap,
    body.matKhauCu,
    body.matKhauMoi
  );
  sendOk(res, 'Đã đổi mật khẩu thành công.', result);
});

authRouter.put('/auth/change-password', requireAuth, handleChangePassword);
authRouter.post('/auth/change-password', requireAuth, handleChangePassword);

// Accounts CRUD (RBAC: tai-khoan)
authRouter.get(
  '/accounts',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (req, res) => {
    const query = listAccountsQuerySchema.parse(req.query);
    const accounts = await authService.listAccounts(query);
    sendOk(res, 'Lấy danh sách tài khoản thành công.', accounts);
  })
);

authRouter.get(
  '/accounts/:username',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (req, res) => {
    const account = await authService.getAccountByUsername(String(req.params.username));
    sendOk(res, 'Lấy chi tiết tài khoản thành công.', account);
  })
);

authRouter.post(
  '/accounts',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (req, res) => {
    const body = createAccountSchema.parse(req.body);
    const created = await authService.createAccount(body, req.auth!);
    sendOk(res, `Đã tạo tài khoản "${created.tenDangNhap}".`, created, 201);
  })
);

authRouter.put(
  '/accounts/:username',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (req, res) => {
    const username = String(req.params.username);
    const body = updateAccountSchema.parse(req.body);
    const updated = await authService.updateAccount(username, body, req.auth!);
    sendOk(res, `Đã cập nhật tài khoản "${updated.tenDangNhap}".`, updated);
  })
);

authRouter.patch(
  '/accounts/:username/status',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (req, res) => {
    const username = String(req.params.username);
    const body = updateAccountStatusSchema.parse(req.body);
    const updated = await authService.updateAccountStatus(
      username,
      body.trangThai,
      req.auth!
    );
    sendOk(
      res,
      body.trangThai === 'Khóa'
        ? `Đã khóa tài khoản "${updated.tenDangNhap}".`
        : `Đã mở khóa tài khoản "${updated.tenDangNhap}".`,
      updated
    );
  })
);

authRouter.delete(
  '/accounts/:username',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (req, res) => {
    const username = String(req.params.username);
    const deleted = await authService.deleteAccount(username, req.auth!.tenDangNhap);
    sendOk(res, `Đã xóa tài khoản "${deleted.tenDangNhap}".`, deleted);
  })
);

// Roles & Permission Matrix (RBAC: tai-khoan)
authRouter.get(
  '/roles',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (_req, res) => {
    const matrix = await authService.listRolesMatrix();
    sendOk(res, 'Lấy ma trận phân quyền thành công.', matrix);
  })
);

authRouter.post(
  '/roles',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (req, res) => {
    const body = createRoleSchema.parse(req.body);
    const result = await authService.createRole(body);
    sendOk(res, `Đã tạo nhóm quyền "${result.role.tenNhomQuyen}".`, result, 201);
  })
);

authRouter.get(
  '/roles/:id/permissions',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (req, res) => {
    const result = await authService.getRolePermissions(String(req.params.id));
    sendOk(res, 'Lấy danh sách quyền của nhóm người dùng thành công.', result);
  })
);

authRouter.put(
  '/roles/:id/permissions',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (req, res) => {
    const body = updateRolePermissionsSchema.parse(req.body);
    const result = await authService.updateRolePermissions(
      String(req.params.id),
      body.permissions
    );
    sendOk(res, 'Đã cập nhật ma trận phân quyền thành công.', result);
  })
);
