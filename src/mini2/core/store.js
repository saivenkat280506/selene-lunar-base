/**
 * Minimal dependency-free store (useSyncExternalStore compatible).
 *
 * Mini 4 owns the global mission state, but Mini 2 needs its own lightweight
 * slice for site discovery, canister tracking and prompt state. Keeping it
 * local avoids a hard dependency on a specific state library and keeps the
 * module drop-in friendly.
 */

import { useSyncExternalStore, useCallback } from 'react';

export function createStore(initialState) {
  let state = typeof initialState === 'function' ? initialState() : initialState;
  const listeners = new Set();

  const getState = () => state;

  const setState = (partial) => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    if (next === state || next == null) return;
    state = { ...state, ...next };
    listeners.forEach((fn) => fn());
  };

  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const getSnapshot = () => state;

  return { getState, setState, subscribe, getSnapshot };
}

/** React binding for a store created with {@link createStore}. */
export function useStore(store, selector = (s) => s) {
  const getSnapshot = useCallback(
    () => selector(store.getState()),
    [store, selector]
  );
  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}

export default createStore;
