import { create, type StateCreator, type StoreApi, type UseBoundStore } from 'zustand';

/**
 * Stores Zustand que voltam ao estado inicial na troca de conta
 * (plano técnico, seção 5: `resetAllStores()`).
 */
const resetters = new Set<() => void>();

export function createResettableStore<T>(initializer: StateCreator<T>): UseBoundStore<StoreApi<T>> {
  const store = create<T>()(initializer);
  const initial = store.getInitialState();
  resetters.add(() => store.setState(initial, true));
  return store;
}

export function resetAllStores(): void {
  resetters.forEach((reset) => reset());
}
