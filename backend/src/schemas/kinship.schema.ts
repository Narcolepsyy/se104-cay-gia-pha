import { z } from 'zod';

export const resolveKinshipSchema = z.object({
  memberAId: z.string().trim().min(1, 'Vui lòng chọn thành viên A.'),
  memberBId: z.string().trim().min(1, 'Vui lòng chọn thành viên B.'),
});
