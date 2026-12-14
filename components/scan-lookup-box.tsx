"use client"

import { ScanBarcodeIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Form } from "@/components/form"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"

/** A lookup mutation taking the scanned text (an invoice no, a sample no, …). */
export type ScanLookup<TView> = {
  isPending: boolean
  mutate: (
    scanned: string,
    options: {
      onSuccess: (view: TView) => void
      onError: (error: unknown) => void
    }
  ) => void
}

/**
 * Scan box of the screens that open a record by its number (Blood Bank work lists, Billing
 * post-order forms): Enter (typed, or a scanner's suffix) runs `lookup`; there is no button.
 * `onFound` gets the view and the scanned text; `notFoundCodes` are shown under the input (unless
 * `showNotFound` is false, when the screen shows its own message) and call `onNotFound` (the
 * screen unloads its record). A validation error also shows under the
 * input; any other error is a toast. `errorText` turns an API error into the screen's message.
 * The text is selected after each answer, so the next scan replaces it. `initialValue` fills the box
 * on mount (the number a screen opened from its URL).
 */
export function ScanLookupBox<TView>({
  scanRef,
  title,
  lookup,
  errorText,
  onFound,
  onNotFound,
  notFoundCodes,
  showNotFound = true,
  label,
  inputId = "scan_invoice_no",
  initialValue = "",
}: {
  scanRef: React.RefObject<HTMLInputElement | null>
  title: string
  lookup: ScanLookup<TView>
  errorText: (error: unknown) => string
  onFound: (view: TView, scanned: string) => void
  onNotFound: () => void
  notFoundCodes: readonly string[]
  showNotFound?: boolean
  label: string
  inputId?: string
  initialValue?: string
}) {
  const [scanned, setScanned] = useState(initialValue)
  const [lookupError, setLookupError] = useState<string | null>(null)

  function selectScan() {
    scanRef.current?.select()
  }

  function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = scanned.trim()
    if (value === "" || lookup.isPending) {
      return
    }

    lookup.mutate(value, {
      onSuccess: (view) => {
        setLookupError(null)
        onFound(view, value)
        selectScan()
      },
      onError: (error) => {
        if (notFoundCodes.some((code) => hasErrorCode(error, code))) {
          onNotFound()
          setLookupError(showNotFound ? errorText(error) : null)
        } else if (hasErrorCode(error, ErrorCode.ValidationFailed)) {
          setLookupError(errorText(error))
        } else {
          toast.error(errorText(error))
        }
        selectScan()
      },
    })
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <Field data-invalid={lookupError !== null}>
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <ScanBarcodeIcon />
              </InputGroupAddon>
              <InputGroupInput
                id={inputId}
                ref={scanRef}
                value={scanned}
                onChange={(event) => {
                  setScanned(event.target.value)
                  setLookupError(null)
                }}
                placeholder="Scan or type, then Enter"
                spellCheck={false}
                maxLength={30}
                aria-invalid={lookupError !== null}
                aria-busy={lookup.isPending}
              />
              {lookup.isPending ? (
                <InputGroupAddon align="inline-end">
                  <Spinner />
                </InputGroupAddon>
              ) : null}
            </InputGroup>
            {lookupError ? <FieldError>{lookupError}</FieldError> : null}
          </Field>
        </Form>
      </CardContent>
    </Card>
  )
}
