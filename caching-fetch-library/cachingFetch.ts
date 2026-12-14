import { useEffect, useSyncExternalStore } from 'react';

type UseCachingFetch = (url: string) => {
  isLoading: boolean;
  data: unknown;
  error: Error | null;
};

type CacheEntry = {
  data: unknown | null;
  isLoading: boolean;
  error: Error | null;
};

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
let cacheEpoch = 0;

const emptyEntry = (): CacheEntry => ({
  data: null,
  isLoading: true,
  error: null,
});

const getEntry = (url: string): CacheEntry => {
  const existing = cache.get(url);
  if (existing) return existing;

  const entry = emptyEntry();
  cache.set(url, entry);
  return entry;
};

const publish = (url: string, entry: CacheEntry): void => {
  cache.set(url, entry);
  listeners.forEach((listener) => listener());
};

const fetchUrl = (url: string): Promise<void> => {
  const existingRequest = inFlight.get(url);
  if (existingRequest) return existingRequest;

  const entry = getEntry(url);
  const epoch = cacheEpoch;

  const request = (async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(
          `Fetch failed: ${response.status} ${response.statusText}`.trim(),
        );
      }

      const data: unknown = await response.json();
      if (cacheEpoch === epoch && cache.get(url) === entry) {
        publish(url, { data, isLoading: false, error: null });
      }
    } catch (caught) {
      const error =
        caught instanceof Error ? caught : new Error(String(caught));
      if (cacheEpoch === epoch && cache.get(url) === entry) {
        publish(url, { data: null, isLoading: false, error });
      }
    } finally {
      if (cacheEpoch === epoch) inFlight.delete(url);
    }
  })();

  inFlight.set(url, request);
  return request;
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * 1. Implement a caching fetch hook. The hook should return an object with the following properties:
 * - isLoading: a boolean that is true when the fetch is in progress and false otherwise
 * - data: the data returned from the fetch, or null if the fetch has not completed
 * - error: an error object if the fetch fails, or null if the fetch is successful
 *
 * This hook is called three times on the client:
 *  - 1 in App.tsx
 *  - 2 in Person.tsx
 *  - 3 in Name.tsx
 *
 * Acceptance Criteria:
 * 1. The application at /appWithoutSSRData should properly render, with JavaScript enabled, you should see a list of people.
 * 2. You should only see 1 network request in the browser's network tab when visiting the /appWithoutSSRData route.
 * 3. You have not changed any code outside of this file to achieve this.
 * 4. This file passes a type-check.
 *
 */
export const useCachingFetch: UseCachingFetch = (url) => {
  const entry = useSyncExternalStore(
    subscribe,
    () => getEntry(url),
    () => getEntry(url),
  );

  useEffect(() => {
    if (entry.isLoading && entry.error === null && entry.data === null) {
      void fetchUrl(url);
    }
  }, [url, entry]);

  return {
    data: entry.data,
    isLoading: entry.isLoading,
    error: entry.error,
  };
};

/**
 * 2. Implement a preloading caching fetch function. The function should fetch the data.
 *
 * This function will be called once on the server before any rendering occurs.
 *
 * Any subsequent call to useCachingFetch should result in the returned data being available immediately.
 * Meaning that the page should be completely serverside rendered on /appWithSSRData
 *
 * Acceptance Criteria:
 * 1. The application at /appWithSSRData should properly render, with JavaScript disabled, you should see a list of people.
 * 2. You have not changed any code outside of this file to achieve this.
 * 3. This file passes a type-check.
 *
 */
export const preloadCachingFetch = async (url: string): Promise<void> => {
  const entry = getEntry(url);
  if (entry.data !== null || entry.error !== null) return;
  await fetchUrl(url);
};

/**
 * 3.1 Implement a serializeCache function that serializes the cache to a string.
 * 3.2 Implement an initializeCache function that initializes the cache from a serialized cache string.
 *
 * Together, these two functions will help the framework transfer your cache to the browser.
 *
 * The framework will call `serializeCache` on the server to serialize the cache to a string and inject it into the dom.
 * The framework will then call `initializeCache` on the browser with the serialized cache string to initialize the cache.
 *
 * Acceptance Criteria:
 * 1. The application at /appWithSSRData should properly render, with JavaScript enabled, you should see a list of people.
 * 2. You should not see any network calls to the people API when visiting the /appWithSSRData route.
 * 3. You have not changed any code outside of this file to achieve this.
 * 4. This file passes a type-check.
 *
 */
export const serializeCache = (): string => {
  const entries: Array<[string, unknown]> = [];
  cache.forEach((entry, url) => {
    if (entry.data !== null && entry.error === null) {
      entries.push([url, entry.data]);
    }
  });

  return encodeURIComponent(JSON.stringify(entries)).replace(/'/g, '%27');
};

export const initializeCache = (serializedCache: string): void => {
  wipeCache();

  try {
    const entries: unknown = JSON.parse(decodeURIComponent(serializedCache));
    if (!Array.isArray(entries)) return;

    for (const item of entries) {
      if (
        Array.isArray(item) &&
        typeof item[0] === 'string' &&
        item.length === 2
      ) {
        cache.set(item[0], {
          data: item[1],
          isLoading: false,
          error: null,
        });
      }
    }
  } catch {
    // Ignore malformed cache transfer data and leave an empty cache.
  }

  listeners.forEach((listener) => listener());
};

export const wipeCache = (): void => {
  cacheEpoch += 1;
  cache.clear();
  inFlight.clear();
  listeners.forEach((listener) => listener());
};
