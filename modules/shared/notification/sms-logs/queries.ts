"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { SmsStatus } from "@/modules/shared/notification/enums"
import {
  listSmsLogs,
  type SmsLogListParams,
} from "@/modules/shared/notification/sms-logs/api"

/** How often the list refreshes while an SMS on the page is still queued. */
const QUEUED_REFRESH_MS = 5000

export const smsLogKeys = {
  all: ["shared", "sms-logs"] as const,
  lists: () => [...smsLogKeys.all, "list"] as const,
  list: (params: SmsLogListParams) => [...smsLogKeys.lists(), params] as const,
}

/** Refreshes every few seconds while any SMS shown is still queued, so it turns sent or failed. */
export function useSmsLogs(params: SmsLogListParams) {
  return useQuery({
    queryKey: smsLogKeys.list(params),
    queryFn: () => listSmsLogs(params),
    placeholderData: keepPreviousData,
    refetchInterval: (query) =>
      query.state.data?.data.some((sms) => sms.status === SmsStatus.Queued)
        ? QUEUED_REFRESH_MS
        : false,
  })
}
