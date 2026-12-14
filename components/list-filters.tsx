"use client"

import { ScanBarcodeIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { DateInput } from "@/components/date-input"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { useFilterInput } from "@/hooks/use-filter-input"

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Exact-match text filter for list screens that also takes barcode scans: applied on Enter (a
 * scanner's suffix) or when the input is left, then selected on Enter so the next scan
 * replaces it. `autoFocus` focuses it once the page shows (the attribute alone is unreliable
 * behind the permission gate and Suspense).
 */
export function ScanFilter({
  id,
  label,
  value,
  onCommit,
  autoFocus = false,
}: {
  id: string
  label: string
  value: string | null
  onCommit: (value: string | null) => void
  autoFocus?: boolean
}) {
  const inputProps = useFilterInput(value, onCommit)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus()
    }
  }, [autoFocus])

  return (
    <Field className="w-48">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupAddon>
          <ScanBarcodeIcon />
        </InputGroupAddon>
        <InputGroupInput
          id={id}
          ref={inputRef}
          {...inputProps}
          onKeyDown={(event) => {
            inputProps.onKeyDown(event)
            if (event.key === "Enter") {
              event.currentTarget.select()
            }
          }}
          placeholder="Scan or type"
          spellCheck={false}
        />
      </InputGroup>
    </Field>
  )
}

/**
 * Date filter (`YYYY-MM-DD`) that only reaches the URL once a full date is typed or picked.
 * Leaving it half-typed puts the applied date back; emptying it clears the filter only when
 * `clearable` ("" then means no date). `max` is the last pickable day (default today).
 */
export function DateFilter({
  id,
  label,
  value,
  disabled = false,
  clearable = false,
  max,
  onCommit,
}: {
  id: string
  label: string
  value: string
  disabled?: boolean
  clearable?: boolean
  max?: Date
  onCommit: (value: string) => void
}) {
  const [text, setText] = useState(value)

  return (
    <Field className="w-44">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <DateInput
        id={id}
        value={text}
        disabled={disabled}
        max={max}
        onChange={(next) => {
          setText(next)
          if (
            (ISO_DATE.test(next) || (clearable && next === "")) &&
            next !== value
          ) {
            onCommit(next)
          }
        }}
        onBlur={() => {
          if (!ISO_DATE.test(text) && !(clearable && text === "")) {
            setText(value)
          }
        }}
      />
    </Field>
  )
}
