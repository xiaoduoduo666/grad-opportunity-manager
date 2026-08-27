import { create } from 'zustand'
import { EMPTY_FILTERS, type OpportunityFilters, type SortKey } from '@/domain/filters'
import type { OpportunityCategory, OpportunityStatus, Priority } from '@/domain/enums'

type FilterPatch = Partial<OpportunityFilters>

interface FilterStore extends OpportunityFilters {
  setFilters: (patch: FilterPatch) => void
  setSort: (sort: SortKey) => void
  reset: () => void
}

export const useFilterStore = create<FilterStore>((set) => ({
  ...EMPTY_FILTERS,
  setFilters: (patch) => set(patch),
  setSort: (sort) => set({ sort }),
  reset: () => set(EMPTY_FILTERS),
}))

export type { OpportunityCategory, OpportunityStatus, Priority }
