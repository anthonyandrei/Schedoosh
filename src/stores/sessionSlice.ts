import type { Slice } from "./useGlobalStore";
export interface SessionSlice {
  isSessionModalOpen: boolean;
  setSessionModalOpen: (open: boolean) => void;
}
export const createSessionSlice: Slice<SessionSlice> = (set) => ({
  isSessionModalOpen: false,
  setSessionModalOpen: (open) => set({ isSessionModalOpen: open }),
});
