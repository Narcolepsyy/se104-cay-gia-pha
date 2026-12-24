import { z } from 'zod';

export const MAX_NAME_LENGTH = 100;

/** Chữ cái (kể cả dấu), khoảng trắng, dấu nháy, gạch nối và dấu chấm: "H'Hen Niê", "Tôn-Nữ". */
const PERSON_NAME = /^\p{L}[\p{L}\p{M}\s'’.-]*$/u;
const HAS_LETTER = /\p{L}/u;

export const personName = z
  .string({ required_error: 'Vui lòng nhập họ và tên.' })
  .trim()
  .min(1, 'Vui lòng nhập họ và tên.')
  .max(MAX_NAME_LENGTH, `Họ và tên tối đa ${MAX_NAME_LENGTH} ký tự.`)
  .regex(PERSON_NAME, 'Họ và tên chỉ gồm chữ cái, khoảng trắng, dấu nháy, dấu chấm hoặc gạch nối.');

/** Tên gọi tự do (tên cây, tên sự kiện, tên hiển thị): có ít nhất một chữ cái, không chứa thẻ. */
export const titleText = (label: string, max: number) =>
  z
    .string({ required_error: `Vui lòng nhập ${label.toLocaleLowerCase('vi')}.` })
    .trim()
    .min(1, `Vui lòng nhập ${label.toLocaleLowerCase('vi')}.`)
    .max(max, `${label} tối đa ${max} ký tự.`)
    .regex(HAS_LETTER, `${label} phải có ít nhất một chữ cái.`)
    .regex(/^[^<>]*$/, `${label} không được chứa ký tự < hoặc >.`);
