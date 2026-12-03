import { apiClient } from "@/lib/api-client"
import type { ListParams, PaginatedResponse } from "@/lib/api-types"
import type {
  SmsLog,
  SmsLogFilters,
} from "@/modules/shared/notification/sms-logs/types"

const basePath = "/api/notifications"

export type SmsLogListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: SmsLogFilters
}

/** The session branch's SMS, newest first by default. */
export async function listSmsLogs(
  params: SmsLogListParams
): Promise<PaginatedResponse<SmsLog>> {
  const response = await apiClient.get<PaginatedResponse<SmsLog>>(
    `${basePath}/sms-logs`,
    { params }
  )
  return response.data
}
