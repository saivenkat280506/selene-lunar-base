/**
 * SELENE — First Light · React bindings for the mission store (mini 4)
 * ---------------------------------------------------------------------------
 * The provider owns the store instance, keeps the fallback clock ticking and
 * mirrors the operating system's reduced-motion preference into mission state.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import { createEventBus, type EventBus } from './events';
import { createNullAdapter, type MissionHostAdapter } from './adapters';
import { createMissionStore, tickLocalClock, type MissionStore } from './store';
import type { MissionState } from './types';

const MissionStoreContext = createContext<MissionStore | null>(null);

export interface MissionProviderProps {
  children: ReactNode;
  /** Pre-built store. When omitted, one is created with the props below. */
  store?: MissionStore;
  /** Shared bus. Defaults to the store's own bus. */
  bus?: EventBus;
  /** Host adapter for player intent (start / skip / replay / panel changes). */
  adapter?: MissionHostAdapter;
  /** Initial mission state overrides. */
  initialState?: Partial<MissionState>;
  /** Set false to keep the local clock frozen (useful for screenshot tests). */
  runLocalClock?: boolean;
}

/**
 * Provides the mission store to the HUD tree.
 *
 * <MissionProvider adapter={hostAdapter}>
 *   <MissionHUD />
 * </MissionProvider>
 */
export function MissionProvider({
  children,
  store: providedStore,
  bus: providedBus,
  adapter,
  initialState,
  runLocalClock = true,
}: MissionProviderProps) {
  const storeRef = useRef<MissionStore | null>(providedStore ?? null);
  if (storeRef.current === null) {
    const bus = providedBus ?? createEventBus();
    storeRef.current = createMissionStore({
      bus,
      adapter: adapter ?? createNullAdapter(),
      initialState,
    });
  }
  const store = storeRef.current;

  // Keep the adapter in sync if the host swaps it after mount.
  useEffect(() => {
    if (adapter) {
      (store as { adapter: MissionHostAdapter }).adapter = adapter;
    }
  }, [adapter, store]);

  // Reduced motion: mirror the OS preference into mission state so panels and
  // meters can render statically. The HUD reads the flag straight from the
  // store, so no local React state is needed.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => store.setReducedMotion(query.matches);
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [store]);

  // Fallback clock: runs only while the session is running and no host clock
  // has taken over.
  useEffect(() => {
    if (!runLocalClock) return;
    const id = window.setInterval(() => {
      tickLocalClock(store);
    }, 1000);
    return () => window.clearInterval(id);
  }, [store, runLocalClock]);

  return (
    <MissionStoreContext.Provider value={store}>{children}</MissionStoreContext.Provider>
  );
}

/** Returns the mission store. Throws when used outside a MissionProvider. */
export function useMissionStore(): MissionStore {
  const store = useContext(MissionStoreContext);
  if (!store) {
    throw new Error('useMissionStore must be used inside <MissionProvider>.');
  }
  return store;
}

/** Returns the whole mission state. Re-renders on any change. */
export function useMissionState(): MissionState {
  const store = useMissionStore();
  const getState = useCallback(() => store.getState(), [store]);
  return useSyncExternalStore(store.subscribe, getState, getState);
}

/**
 * Subscribes to a slice of the mission state.
 *
 * The selector runs on every store change but the component only re-renders
 * when the selected value actually changes, which keeps the HUD cheap while
 * telemetry streams in.
 */
export function useMissionSelector<T>(
  selector: (state: MissionState) => T,
  isEqual: (a: T, b: T) => boolean = Object.is,
): T {
  const store = useMissionStore();
  const selectorRef = useRef(selector);
  const equalRef = useRef(isEqual);
  selectorRef.current = selector;
  equalRef.current = isEqual;

  const cache = useRef<{ state: MissionState; value: T } | null>(null);

  const getSnapshot = useCallback(() => {
    const state = store.getState();
    const cached = cache.current;
    if (cached && cached.state === state) return cached.value;
    const value = selectorRef.current(state);
    if (cached && equalRef.current(cached.value, value)) {
      cache.current = { state, value: cached.value };
      return cached.value;
    }
    cache.current = { state, value };
    return value;
  }, [store]);

  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}
