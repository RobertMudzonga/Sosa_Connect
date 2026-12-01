import { create } from 'zustand';

/** Admin console view preferences (this session only) */
interface ConsoleState {
  /** USD = reporting currency; NATIVE = what the buyer paid in (ZiG shown with the USD value) */
  currency: 'USD' | 'ZWG';
  setCurrency: (c: 'USD' | 'ZWG') => void;
  navOpen: boolean;
  setNavOpen: (o: boolean) => void;
  /** Order shown in the slide-over, from anywhere in the console */
  orderId: string | null;
  openOrder: (id: string | null) => void;
}

export const useConsoleStore = create<ConsoleState>((set) => ({
  currency: 'USD',
  setCurrency: (currency) => set({ currency }),
  navOpen: false,
  setNavOpen: (navOpen) => set({ navOpen }),
  orderId: null,
  openOrder: (orderId) => set({ orderId }),
}));
