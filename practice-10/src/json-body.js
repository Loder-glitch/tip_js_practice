import { ApiError } from './errors.js';

const MAX_BODY_BYTES = 16 * 1024;

/**
 * Читает тело запроса, проверяет Content-Type и размер, разбирает JSON.
 * Возвращает разобранное значение (может быть null, числом, массивом и т.д.
 * — предметную проверку делает validateTaskInput).
 */
export async function readJsonBody(req) {
  const contentType = req.headers['content-type'] ?? '';
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Тело запроса должно иметь Content-Type application/json.');
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Тело запроса слишком велико.');
    }
    chunks.push(chunk);
  }

  const text = Buffer.concat(chunks).toString('utf8');
  if (text.trim() === '') {
    throw new ApiError(400, 'INVALID_JSON', 'Тело запроса пустое.');
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Тело запроса содержит некорректный JSON.');
  }
}