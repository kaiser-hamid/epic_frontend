"use client"

import { useState } from "react"

import { Input } from "@/components/ui/input"

type NumberInputProps = Omit<
  React.ComponentProps<typeof Input>,
  "type" | "value" | "onChange" | "min" | "max"
> & {
  value: number | null | undefined
  /** `undefined` when the input is empty. */
  onChange: (value: number | undefined) => void
  /** Only limits how many digits can be typed; zod checks the range. */
  max?: number
}

/** Typed text → whole number: drops anything but digits; empty is `undefined`. */
export function toWholeNumber(text: string): number | undefined {
  const digits = text.replace(/\D/g, "")
  return digits === "" ? undefined : Number(digits)
}

/**
 * Whole-number input for react-hook-form. A text input, so the mouse wheel and arrow keys
 * never change the value; anything but digits is dropped as it is typed. Empty stays
 * `undefined`, so zod reports "required" instead of NaN.
 */
export function NumberInput({
  value,
  onChange,
  max,
  ...props
}: NumberInputProps) {
  return (
    <Input
      type="text"
      inputMode="numeric"
      maxLength={max === undefined ? undefined : String(max).length}
      value={value ?? ""}
      onChange={(event) => onChange(toWholeNumber(event.target.value))}
      {...props}
    />
  )
}

/**
 * Typed text → a number with up to `decimals` decimal places: drops anything but digits and the
 * first dot, and the digits past `decimals`. Returns the cleaned text too, so "12." can stay on
 * screen while the value is 12.
 */
export function toDecimal(
  text: string,
  decimals: number
): { text: string; value: number | undefined } {
  const [whole = "", ...rest] = text.replace(/[^\d.]/g, "").split(".")
  const fraction = rest.join("").slice(0, decimals)
  const cleaned =
    rest.length > 0 && decimals > 0 ? `${whole}.${fraction}` : whole
  return {
    text: cleaned,
    value: whole === "" && fraction === "" ? undefined : Number(cleaned),
  }
}

/**
 * Like `NumberInput`, but takes up to `decimals` decimal places (a percent such as 12.35, or taka
 * and paisa). The typed text is kept while it means the same number, so "12." or "12.50" stay as
 * typed; a value set from outside (the server's answer) replaces it.
 */
export function DecimalInput({
  value,
  onChange,
  decimals = 2,
  max,
  refuseAboveMax = false,
  ...props
}: Omit<NumberInputProps, "max"> & {
  decimals?: number
  max?: number
  /** A keystroke that would make the number exceed `max` is ignored (a percent up to 100). */
  refuseAboveMax?: boolean
}) {
  const [text, setText] = useState(
    value === undefined || value === null ? "" : String(value)
  )
  const shown =
    toDecimal(text, decimals).value === (value ?? undefined)
      ? text
      : (value ?? "").toString()

  return (
    <Input
      type="text"
      inputMode="decimal"
      maxLength={
        max === undefined ? undefined : String(max).length + decimals + 1
      }
      value={shown}
      onChange={(event) => {
        const next = toDecimal(event.target.value, decimals)
        if (
          refuseAboveMax &&
          max !== undefined &&
          next.value !== undefined &&
          next.value > max
        ) {
          return
        }
        setText(next.text)
        onChange(next.value)
      }}
      {...props}
    />
  )
}
