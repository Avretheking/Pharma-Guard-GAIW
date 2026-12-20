import { describe, it, expect, beforeEach, vi } from 'vitest';
import { appCache } from './appCache';

describe('appCache utility', () => {
  beforeEach(() => {
    appCache.clear();
    localStorage.clear();
  });

  it('should store and retrieve values from cache', () => {
    appCache.set('patient_101', { name: 'Sarah Connor', age: 34 });
    const cached = appCache.get<{ name: string; age: number }>('patient_101');
    expect(cached).toEqual({ name: 'Sarah Connor', age: 34 });
  });

  it('should return null for non-existent keys', () => {
    const cached = appCache.get('unknown_key');
    expect(cached).toBeNull();
  });

  it('should respect TTL expiration', () => {
    vi.useFakeTimers();
    // Cache for 1000ms
    appCache.set('temp_token', 'xyz-123', 1000);

    expect(appCache.get('temp_token')).toBe('xyz-123');

    // Advance time past TTL
    vi.advanceTimersByTime(1500);

    expect(appCache.get('temp_token')).toBeNull();
    vi.useRealTimers();
  });

  it('should remove specific keys', () => {
    appCache.set('key1', 'val1');
    appCache.set('key2', 'val2');

    appCache.remove('key1');
    expect(appCache.get('key1')).toBeNull();
    expect(appCache.get('key2')).toBe('val2');
  });

  it('should clear all cache entries', () => {
    appCache.set('keyA', 'valA');
    appCache.set('keyB', 'valB');

    appCache.clear();
    expect(appCache.get('keyA')).toBeNull();
    expect(appCache.get('keyB')).toBeNull();
  });
});
