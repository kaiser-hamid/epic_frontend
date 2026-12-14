"use client"

import { parseAsString, useQueryState } from "nuqs"
import { useEffect, useEffectEvent, useRef } from "react"
import { toast } from "sonner"

import { ScanLookupBox } from "@/components/scan-lookup-box"
import { hasErrorCode } from "@/lib/api-error"
import {
  InvoiceErrorCode,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import { useFindInvoiceByNumber } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"

/**
 * "Find invoice" of the Billing post-order screens, keeping the open invoice in the URL
 * (`?invoice_no=`): a found invoice writes its number, an unknown one clears it, and opening the
 * page with a number (a reload, a shared link, Make Discount) looks it up at once. `onFound` and
 * `onNotFound` are the screen's own load and unload, whichever way the lookup started.
 */
export function InvoiceScanBox({
  scanRef,
  onFound,
  onNotFound,
  showNotFound,
}: {
  scanRef: React.RefObject<HTMLInputElement | null>
  onFound: (invoice: Invoice) => void
  onNotFound: () => void
  showNotFound?: boolean
}) {
  const lookup = useFindInvoiceByNumber()
  const [invoiceNo, setInvoiceNo] = useQueryState(
    "invoice_no",
    parseAsString.withOptions({ history: "replace" })
  )
  // The number last looked up, so writing it to the URL does not look it up again.
  const opened = useRef<string | null>(null)
  const { mutate: find } = lookup

  const openFromUrl = useEffectEvent((number: string) => {
    find(number, {
      onSuccess: (found) => onFound(found),
      onError: (error) => {
        const notFound = hasErrorCode(error, InvoiceErrorCode.InvoiceNotFound)
        if (notFound) {
          onNotFound()
          void setInvoiceNo(null)
        }
        // A screen with its own not-found message (`showNotFound` false) shows it instead.
        if (!notFound || showNotFound !== false) {
          toast.error(invoiceErrorText(error))
        }
      },
    })
  })

  useEffect(() => {
    if (invoiceNo && invoiceNo !== opened.current) {
      opened.current = invoiceNo
      openFromUrl(invoiceNo)
    }
  }, [invoiceNo])

  return (
    <ScanLookupBox
      scanRef={scanRef}
      title="Find invoice"
      label="Invoice no"
      lookup={lookup}
      errorText={invoiceErrorText}
      notFoundCodes={[InvoiceErrorCode.InvoiceNotFound]}
      showNotFound={showNotFound}
      initialValue={invoiceNo ?? ""}
      onFound={(found) => {
        opened.current = found.invoice_no
        void setInvoiceNo(found.invoice_no)
        onFound(found)
      }}
      onNotFound={() => {
        opened.current = null
        void setInvoiceNo(null)
        onNotFound()
      }}
    />
  )
}
