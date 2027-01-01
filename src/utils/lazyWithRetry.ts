import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const RETRY_DELAY_MS = 250;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Wraps React.lazy with one automatic retry for transient dynamic-import fetch failures
 * (for example, right after a dev server restart or brief network interruption).
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstError) {
      await wait(RETRY_DELAY_MS);
      try {
        return await importer();
      } catch {
        throw firstError;
      }
    }
  });
}
