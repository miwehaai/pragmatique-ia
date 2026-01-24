import { create } from "zustand";

interface ServerStartupState {
  shouldShow: boolean;
  triggerShow: () => void;
  hide: () => void;
}

// Simple store to trigger the ServerStartupDialog from anywhere
export const useServerStartupStore = create<ServerStartupState>((set) => ({
  shouldShow: false,
  triggerShow: () => set({ shouldShow: true }),
  hide: () => set({ shouldShow: false }),
}));
