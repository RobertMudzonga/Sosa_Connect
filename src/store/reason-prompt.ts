import { create } from 'zustand';

/**
 * High-impact admin actions need a reason. The API answers 428 REASON_REQUIRED with what the
 * action will do; the api client calls ask(), <ReasonPrompt/> shows the confirmation, and the
 * request is retried with the reason (or dropped if the admin backs out).
 */
interface ReasonPromptState {
  open: boolean;
  effect: string;
  title: string;
  resolve: ((reason: string | null) => void) | null;
  ask: (effect: string, title?: string) => Promise<string | null>;
  answer: (reason: string | null) => void;
}

export const useReasonPrompt = create<ReasonPromptState>((set, get) => ({
  open: false,
  effect: '',
  title: '',
  resolve: null,
  ask: (effect, title = 'Confirm this change') =>
    new Promise((resolve) => {
      get().resolve?.(null); // only one prompt at a time
      set({ open: true, effect, title, resolve });
    }),
  answer: (reason) => {
    get().resolve?.(reason);
    set({ open: false, resolve: null });
  },
}));
