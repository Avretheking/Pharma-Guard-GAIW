/**
 * High-performance client-side storage cache with TTL & Memory fallback
 */

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

class AppCache {
  private memoryCache: Map<string, CacheEntry<any>> = new Map();

  /**
   * Set item in memory and localStorage with TTL (Time To Live in ms, default 15 minutes)
   */
  set<T>(key: string, value: T, ttlMs: number = 15 * 60 * 1000): void {
    const entry: CacheEntry<T> = {
      data: value,
      timestamp: Date.now() + ttlMs,
    };
    this.memoryCache.set(key, entry);

    try {
      localStorage.setItem(`app_cache_${key}`, JSON.stringify(entry));
    } catch (e) {
      // Ignore quota exceeded or private mode errors
    }
  }

  /**
   * Get item if valid and not expired
   */
  get<T>(key: string): T | null {
    // Check memory first for ultra-fast access
    const memEntry = this.memoryCache.get(key);
    if (memEntry) {
      if (Date.now() < memEntry.timestamp) {
        return memEntry.data as T;
      }
      this.memoryCache.delete(key);
    }

    // Fallback to localStorage
    try {
      const raw = localStorage.getItem(`app_cache_${key}`);
      if (!raw) return null;

      const entry: CacheEntry<T> = JSON.parse(raw);
      if (Date.now() < entry.timestamp) {
        this.memoryCache.set(key, entry);
        return entry.data;
      }

      localStorage.removeItem(`app_cache_${key}`);
    } catch (e) {
      // Handle parsing failure
    }

    return null;
  }

  /**
   * Clear a specific cache key
   */
  remove(key: string): void {
    this.memoryCache.delete(key);
    try {
      localStorage.removeItem(`app_cache_${key}`);
    } catch (e) {}
  }

  /**
   * Clear all app caches
   */
  clear(): void {
    this.memoryCache.clear();
    try {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith('app_cache_')) {
          localStorage.removeItem(k);
        }
      });
    } catch (e) {}
  }
}

export const appCache = new AppCache();
