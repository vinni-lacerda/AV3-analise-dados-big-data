export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://127.0.0.1:8000';

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function readApiResponse<T>(response: Response): Promise<T> {
  const body = await response.text();
  let payload: any;
  try {
    payload = body ? JSON.parse(body) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail = payload?.detail;
    const message = typeof detail === 'string'
      ? detail
      : detail
        ? JSON.stringify(detail)
        : `A API respondeu com o status HTTP ${response.status}.`;
    throw new Error(message);
  }

  if (payload === null) {
    throw new Error('A API retornou uma resposta vazia ou inválida.');
  }
  return payload as T;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof TypeError) {
    return 'Não foi possível conectar à API. Verifique se o backend está em execução e tente novamente.';
  }
  return error instanceof Error ? error.message : fallback;
}
