import type { SmsPurpose, SmsStatus } from "@/modules/shared/notification/enums"

/** `GET /api/notifications/sms-logs` row (backend `SmsLogResource`). */
export type SmsLog = {
  id: number
  phone: string
  message: string
  /** An `SmsPurpose` value; a newer backend may send one this UI does not know yet. */
  purpose: string
  /** The record the SMS is about: `type` is a morph alias (`sh.billing`), `label` e.g. the invoice no. */
  subject: { type: string; id: number; label: string | null } | null
  status: SmsStatus
  /** `sms_net_bd`, or `log` when nothing was really sent. Null until sent. */
  provider: string | null
  provider_reference: string | null
  /** The provider's code (`417`…) or `INVALID_PHONE`, `SMS_PROVIDER_UNAVAILABLE`, `SEND_FAILED`. */
  error_code: string | null
  error_message: string | null
  attempts: number
  /** When it was queued. */
  created_at: string
  sent_at: string | null
  failed_at: string | null
}

/** Filters the backend allows on the SMS log. */
export type SmsLogFilters = {
  status?: SmsStatus | null
  purpose?: SmsPurpose | null
  /** `YYYY-MM-DD`, inclusive (when it was queued). */
  created_from?: string | null
  created_to?: string | null
  /** Phone or subject label, e.g. an invoice no (partial). */
  search?: string | null
}

/** Sorts the backend allows on the SMS log. */
export const smsLogSortableColumns = ["created_at"] as const
