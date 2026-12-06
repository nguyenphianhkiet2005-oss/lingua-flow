"use client";

import { useCallback, useMemo, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";

const STORAGE_EVENT = "linguaflow:storage";

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STORAGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORAGE_EVENT, onStoreChange);
  };
}

export default function usePersistentState<T>(
  key: string,
  initialValue: T,
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const getSnapshot = useCallback(() => window.localStorage.getItem(key), [key]);
  const getServerSnapshot = useCallback(() => undefined, []);
  const storedValue = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const value = useMemo(() => {
    if (storedValue == null) return initialValue;
    try {
      return JSON.parse(storedValue) as T;
    } catch (error) {
      console.error(`Unable to load LinguaFlow demo data for "${key}".`, error);
      return initialValue;
    }
  }, [initialValue, key, storedValue]);

  const setValue = useCallback<Dispatch<SetStateAction<T>>>((action) => {
    try {
      const currentRaw = window.localStorage.getItem(key);
      let currentValue = initialValue;
      if (currentRaw !== null) {
        try {
          currentValue = JSON.parse(currentRaw) as T;
        } catch (error) {
          console.error(`Unable to parse LinguaFlow demo data for "${key}" before updating it.`, error);
        }
      }
      const nextValue = typeof action === "function"
        ? (action as (previous: T) => T)(currentValue)
        : action;
      window.localStorage.setItem(key, JSON.stringify(nextValue));
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch (error) {
      console.error(`Unable to save LinguaFlow demo data for "${key}".`, error);
    }
  }, [initialValue, key]);

  return [value, setValue, storedValue !== undefined];
}
