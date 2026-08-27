import { create } from 'zustand'
import { nowIso } from '@/domain/time'

interface UiState {
  nowIso: string
  tick: () => void
  siderOpen: boolean
  setSiderOpen: (open: boolean) => void
}

export const useUiStore = create<UiState>((set) => ({
  nowIso: nowIso(),
  tick: () => set({ nowIso: nowIso() }),
  siderOpen: false,
  setSiderOpen: (open) => set({ siderOpen: open }),
}))
