"use client"

import { ScanLookupBox, type ScanLookup } from "@/components/scan-lookup-box"

/** The `CASE_NOT_FOUND` code the invoice lookups answer with when no case matches. */
const CASE_NOT_FOUND = "CASE_NOT_FOUND"

type ScanView = { case: { id: number } }

/**
 * Invoice scan box shared by the Sample Collection, Donor Examination, Donor Serology and
 * Blood Collection screens (`ScanLookupBox` for a case): Enter looks the invoice up.
 * `errorText` turns an API error into the screen's own message. `label` names what can be
 * scanned (the serology screen also takes a sample no). `notFoundCodes` are shown under the
 * input and unload the case; `onCaseChange` also gets the found view and the scanned value.
 * The case no replaces the invoice no once the vendor billing system is retired (the backend
 * lookup takes `case_no` then).
 */
export function InvoiceScanBox<TView extends ScanView>({
  scanRef,
  title,
  lookup,
  errorText,
  onCaseChange,
  label = "Invoice no",
  notFoundCodes = [CASE_NOT_FOUND],
}: {
  scanRef: React.RefObject<HTMLInputElement | null>
  title: string
  lookup: ScanLookup<TView>
  errorText: (error: unknown) => string
  onCaseChange: (
    caseId: number | null,
    found?: { view: TView; scanned: string }
  ) => void
  label?: string
  notFoundCodes?: readonly string[]
}) {
  return (
    <ScanLookupBox
      scanRef={scanRef}
      title={title}
      lookup={lookup}
      errorText={errorText}
      label={label}
      notFoundCodes={notFoundCodes}
      onFound={(view, scanned) => onCaseChange(view.case.id, { view, scanned })}
      onNotFound={() => onCaseChange(null)}
    />
  )
}
