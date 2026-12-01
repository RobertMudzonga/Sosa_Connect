import { create } from 'zustand';

/** Seller workspace context: which branch the owner is looking at (null = all branches) */
interface WorkspaceState {
  branchId: string | null;
  setBranchId: (id: string | null) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  branchId: null,
  setBranchId: (branchId) => set({ branchId }),
}));
