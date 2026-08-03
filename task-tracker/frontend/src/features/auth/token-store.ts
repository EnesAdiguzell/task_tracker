const REFRESH_STORAGE_KEY = 'tt.refresh_token';

type Subscriber = (accessToken: string | null) => void;

class TokenStore {
  private accessToken: string | null = null;
  private subscribers = new Set<Subscriber>();

  setAccessToken(token: string | null): void {
    this.accessToken = token;
    for (const cb of this.subscribers) cb(token);
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  setRefreshToken(token: string | null): void {
    if (token === null) {
      try {
        localStorage.removeItem(REFRESH_STORAGE_KEY);
      } catch {
        // Sessiz geç
      }
      return;
    }
    try {
      localStorage.setItem(REFRESH_STORAGE_KEY, token);
    } catch {
      // Sessiz geç
    }
  }

  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(REFRESH_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  clear(): void {
    this.setAccessToken(null);
    this.setRefreshToken(null);
  }

  subscribe(cb: Subscriber): () => void {
    this.subscribers.add(cb);
    return () => this.subscribers.delete(cb);
  }
}

export const tokenStore = new TokenStore();
