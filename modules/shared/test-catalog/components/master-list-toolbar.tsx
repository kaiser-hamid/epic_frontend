"use client"

import { PlusIcon, SearchIcon } from "lucide-react"
import { parseAsBoolean, parseAsString, useQueryStates } from "nuqs"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useFilterInput } from "@/hooks/use-filter-input"

const ALL = "all"
const ACTIVE = "active"
const INACTIVE = "inactive"

/**
 * The search and status filters of an exam setup list (Sample Types, Collection Times, Report
 * Groups), kept in the URL. `resetPage` runs on every change.
 */
export function useMasterListFilters(resetPage: () => void) {
  const [filters, setFilters] = useQueryStates(
    { search: parseAsString, active: parseAsBoolean },
    { history: "replace" }
  )
  const searchInputProps = useFilterInput(filters.search, (search) => {
    setFilters({ search })
    resetPage()
  })

  return {
    filter: { search: filters.search, is_active: filters.active },
    searchInputProps,
    status: filters.active === null ? ALL : filters.active ? ACTIVE : INACTIVE,
    setStatus: (value: string) => {
      setFilters({ active: value === ALL ? null : value === ACTIVE })
      resetPage()
    },
  }
}

export type MasterListFilters = ReturnType<typeof useMasterListFilters>

/** Search box, status select and, for permitted users, the Add button. */
export function MasterListToolbar({
  filters,
  searchPlaceholder,
  addLabel,
  onAdd,
}: {
  filters: MasterListFilters
  searchPlaceholder: string
  addLabel: string
  /** Absent without the create permission. */
  onAdd?: () => void
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Field className="w-64">
        <FieldLabel htmlFor="filter_search">Search</FieldLabel>
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            id="filter_search"
            placeholder={searchPlaceholder}
            {...filters.searchInputProps}
          />
        </InputGroup>
      </Field>
      <Field className="w-40">
        <FieldLabel htmlFor="filter_status">Status</FieldLabel>
        <Select value={filters.status} onValueChange={filters.setStatus}>
          <SelectTrigger id="filter_status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            <SelectItem value={ACTIVE}>Active</SelectItem>
            <SelectItem value={INACTIVE}>Inactive</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      {onAdd ? (
        <Button className="ml-auto" onClick={onAdd}>
          <PlusIcon data-icon="inline-start" />
          {addLabel}
        </Button>
      ) : null}
    </div>
  )
}

export function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge variant="success">Active</Badge>
  ) : (
    <Badge variant="destructive">Inactive</Badge>
  )
}
