type ApiErrorLike = {
  error?: string;
  message?: string;
};

function normalizeTextError(raw: string, fallback: string) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return fallback;
  }

  if (trimmed.startsWith("<!DOCTYPE") || trimmed.startsWith("<html")) {
    return fallback;
  }

  return trimmed;
}

export async function readApiResponse<T extends Record<string, unknown>>(
  response: Response,
  fallbackError: string,
): Promise<T & ApiErrorLike> {
  const raw = await response.text();
  if (!raw) {
    return {} as T & ApiErrorLike;
  }

  try {
    return JSON.parse(raw) as T & ApiErrorLike;
  } catch {
    return {
      error: normalizeTextError(raw, fallbackError),
    } as T & ApiErrorLike;
  }
}

export function getApiErrorMessage(
  payload: ApiErrorLike | null | undefined,
  fallbackError: string,
) {
  if (typeof payload?.error === "string" && payload.error.trim()) {
    return payload.error.trim();
  }

  if (typeof payload?.message === "string" && payload.message.trim()) {
    return payload.message.trim();
  }

  return fallbackError;
}
