interface AppEnv {
  readonly API_BASE_URL: string;
}

function readEnv(): AppEnv {
  const apiBase = import.meta.env.VITE_API_BASE_URL;
  if (typeof apiBase !== 'string' || apiBase.length === 0) {
    throw new Error('VITE_API_BASE_URL must be set');
  }
  return { API_BASE_URL: apiBase };
}

export const env: AppEnv = Object.freeze(readEnv());
