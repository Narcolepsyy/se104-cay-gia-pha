import { z, ZodIssueCode } from 'zod';

/** Thông báo mặc định của zod là tiếng Anh; các lược đồ không ghi thông báo riêng sẽ dùng bản này. */
z.setErrorMap((issue, ctx) => {
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      if (issue.received === 'undefined' || issue.received === 'null') {
        return { message: 'Vui lòng nhập thông tin này.' };
      }
      if (issue.expected === 'integer') return { message: 'Vui lòng nhập số nguyên.' };
      if (issue.expected === 'number') return { message: 'Vui lòng nhập số.' };
      return { message: 'Giá trị không hợp lệ.' };
    case ZodIssueCode.too_small:
      if (issue.type !== 'number') return { message: 'Vui lòng nhập thông tin này.' };
      return { message: `Giá trị nhỏ nhất là ${issue.minimum}.` };
    case ZodIssueCode.too_big:
      return {
        message:
          issue.type === 'string'
            ? `Tối đa ${issue.maximum} ký tự.`
            : `Giá trị lớn nhất là ${issue.maximum}.`,
      };
    case ZodIssueCode.custom:
      return { message: ctx.defaultError };
    default:
      return { message: 'Giá trị không hợp lệ.' };
  }
});
