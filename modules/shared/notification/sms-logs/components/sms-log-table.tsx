"use client"

import { SearchIcon } from "lucide-react"
import Link from "next/link"
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"
import { useEffect, useState } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
import { DateFilter } from "@/components/list-filters"
import { Badge } from "@/components/ui/badge"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card"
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import {
  SmsPurpose,
  smsPurposeLabel,
  smsPurposeLabels,
  SmsStatus,
  smsStatusLabels,
} from "@/modules/shared/notification/enums"
import { SmsStatusBadge } from "@/modules/shared/notification/sms-logs/components/sms-status-badge"
import { useSmsLogs } from "@/modules/shared/notification/sms-logs/queries"
import {
  smsLogSortableColumns,
  type SmsLog,
} from "@/modules/shared/notification/sms-logs/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

const ALL = "all"

/** The `log` driver writes SMS to the server log instead of sending them. */
const LOG_PROVIDER = "log"

const helper = dataTableColumnHelper<SmsLog>()

const columns = helper.columns([
  helper.accessor("created_at", {
    header: "Queued",
    cell: (info) => <DateTime value={info.getValue()} />,
  }),
  helper.accessor("phone", {
    header: "Phone",
    cell: (info) => <span className="font-medium">{info.getValue()}</span>,
  }),
  helper.accessor("purpose", {
    header: "Purpose",
    cell: (info) => smsPurposeLabel(info.getValue()),
  }),
  helper.display({
    id: "subject",
    header: "Reference",
    cell: ({ row }) => <SubjectCell subject={row.original.subject} />,
  }),
  helper.accessor("message", {
    header: "Message",
    cell: (info) => <MessageCell message={info.getValue()} />,
  }),
  helper.accessor("status", {
    header: "Status",
    cell: ({ row }) => <StatusCell sms={row.original} />,
  }),
  helper.accessor("provider", {
    header: "Provider",
    cell: (info) => {
      const provider = info.getValue()
      if (provider === LOG_PROVIDER) {
        return <Badge variant="outline">Log only (not sent)</Badge>
      }
      return provider ?? "—"
    },
  }),
  helper.accessor("sent_at", {
    header: "Sent",
    cell: (info) => {
      const sentAt = info.getValue()
      return sentAt ? <DateTime value={sentAt} /> : "—"
    },
  }),
])

/**
 * SMS log: every SMS of the session branch, newest first, with whether it was sent or why
 * it failed. Queued rows refresh on their own until they settle.
 */
export function SmsLogTable() {
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams({
    defaultSort: "-created_at",
  })
  const [filters, setFilters] = useQueryStates(
    {
      search: parseAsString,
      status: parseAsStringLiteral(Object.values(SmsStatus)),
      purpose: parseAsStringLiteral(Object.values(SmsPurpose)),
      from: parseAsString.withDefault(""),
      to: parseAsString.withDefault(""),
    },
    { history: "replace" }
  )

  const [searchInput, setSearchInput] = useState(filters.search ?? "")
  const debouncedSearch = useDebouncedValue(searchInput)

  useEffect(() => {
    const search = debouncedSearch.trim() || null
    if (search !== filters.search) {
      setFilters({ search })
      resetPage()
    }
  }, [debouncedSearch, filters.search, setFilters, resetPage])

  const query = useSmsLogs({
    filter: {
      search: filters.search,
      status: filters.status,
      purpose: filters.purpose,
      created_from: filters.from || null,
      created_to: filters.to || null,
    },
    sort,
    page,
    per_page: perPage,
  })

  function update(next: Parameters<typeof setFilters>[0]) {
    setFilters(next)
    resetPage()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field className="w-64">
          <FieldLabel htmlFor="filter_search">Search</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              id="filter_search"
              placeholder="Phone or invoice no"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </InputGroup>
        </Field>
        <Field className="w-40">
          <FieldLabel htmlFor="filter_status">Status</FieldLabel>
          <Select
            value={filters.status ?? ALL}
            onValueChange={(value) =>
              update({
                status:
                  Object.values(SmsStatus).find((status) => status === value) ??
                  null,
              })
            }
          >
            <SelectTrigger id="filter_status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {Object.values(SmsStatus).map((status) => (
                <SelectItem key={status} value={status}>
                  {smsStatusLabels[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field className="w-44">
          <FieldLabel htmlFor="filter_purpose">Purpose</FieldLabel>
          <Select
            value={filters.purpose ?? ALL}
            onValueChange={(value) =>
              update({
                purpose:
                  Object.values(SmsPurpose).find(
                    (purpose) => purpose === value
                  ) ?? null,
              })
            }
          >
            <SelectTrigger id="filter_purpose">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All purposes</SelectItem>
              {Object.values(SmsPurpose).map((purpose) => (
                <SelectItem key={purpose} value={purpose}>
                  {smsPurposeLabels[purpose]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <DateFilter
          id="filter_from"
          label="Queued from"
          value={filters.from}
          clearable
          onCommit={(from) => update({ from })}
        />
        <DateFilter
          id="filter_to"
          label="Queued to"
          value={filters.to}
          clearable
          onCommit={(to) => update({ to })}
        />
      </div>

      <DataTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        sort={sort}
        onSortChange={setSort}
        sortableColumns={smsLogSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No SMS"
      />
    </div>
  )
}

/**
 * The status. A failed SMS shows why on hover (error code as the title, the details below); a
 * queued one notes that it is waiting to retry after a provider outage.
 */
function StatusCell({ sms }: { sms: SmsLog }) {
  const reason = [sms.error_code, sms.error_message].filter(Boolean).join(" · ")

  if (
    sms.status === SmsStatus.Failed &&
    (sms.error_code || sms.error_message)
  ) {
    return (
      <HoverCard openDelay={150} closeDelay={100}>
        <HoverCardTrigger asChild>
          <span
            tabIndex={0}
            className="inline-flex cursor-help rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SmsStatusBadge status={sms.status} />
          </span>
        </HoverCardTrigger>
        <HoverCardContent align="start" className="gap-1">
          <div className="font-medium text-destructive">
            {sms.error_code ?? "Failed"}
          </div>
          {sms.error_message ? (
            <p className="text-muted-foreground">{sms.error_message}</p>
          ) : null}
        </HoverCardContent>
      </HoverCard>
    )
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <SmsStatusBadge status={sms.status} />
      {sms.status === SmsStatus.Queued && sms.error_code ? (
        <span className="text-xs text-muted-foreground">
          Retrying (try {sms.attempts}): {reason}
        </span>
      ) : null}
    </div>
  )
}

/** A bill links to its invoice for staff who may view invoices; anything else shows its label. */
function SubjectCell({ subject }: { subject: SmsLog["subject"] }) {
  const canViewInvoices = useCan(SharedPermission.BillingView)

  if (!subject) {
    return "—"
  }

  const label = subject.label ?? `#${subject.id}`

  if (subject.type === "sh.billing" && canViewInvoices) {
    return (
      <Link
        href={`/billing/invoices/${subject.id}`}
        className="font-medium underline-offset-4 hover:underline"
      >
        {label}
      </Link>
    )
  }

  return label
}

/** One line in the table; the whole text on hover. */
function MessageCell({ message }: { message: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="block max-w-xs truncate">{message}</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-sm whitespace-pre-wrap">
        {message}
      </TooltipContent>
    </Tooltip>
  )
}
