import { ApiError } from './errors.js';

// SQLSTATE → безопасный ApiError. Текст драйвера наружу не отдаём.
export function toApiError(error) {
  if (error instanceof ApiError) return error;
  const code = error?.code;
  if (code === '23503') {
    return new ApiError(400, 'VALIDATION_ERROR', 'Данные не прошли проверку.', { categoryId: 'Указана неизвестная категория.' });
  }
  if (code === '23502' || code === '23514' || code === '22001') {
    return new ApiError(400, 'VALIDATION_ERROR', 'Данные не прошли проверку.');
  }
  if (code === '57P01' || (typeof code === 'string' && code.startsWith('08'))) {
    return new ApiError(503, 'DATABASE_UNAVAILABLE', 'База данных недоступна.');
  }
  return new ApiError(500, 'INTERNAL_ERROR', 'Внутренняя ошибка API.');
}

// Обёртка для store: любая ошибка pg превращается в ApiError.
export async function withDbErrors(action) {
  try {
    return await action();
  } catch (error) {
    throw toApiError(error);
  }
}