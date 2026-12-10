"use client"

import { useState, type ChangeEvent, type KeyboardEvent } from "react"

/**
 * Props for a list screen's text filter (search, invoice no) that is applied only when the user
 * presses Enter or leaves the input, never while typing, so the list is not fetched per
 * keystroke. `onCommit` gets the trimmed text (`null` when empty), only when it differs from the
 * applied `value`. The input follows `value` when it changes elsewhere (URL, back button).
 */
export function useFilterInput(
  value: string | null,
  onCommit: (next: string | null) => void
) {
  const [text, setText] = useState(value ?? "")
  const [applied, setApplied] = useState(value)

  if (applied !== value) {
    setApplied(value)
    setText(value ?? "")
  }

  function commit() {
    const next = text.trim() || null
    if (next !== value) {
      onCommit(next)
    }
  }

  return {
    value: text,
    onChange: (event: ChangeEvent<HTMLInputElement>) =>
      setText(event.target.value),
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        event.preventDefault()
        commit()
      }
    },
    onBlur: commit,
  }
}
