"use client"

import type { ComponentProps, KeyboardEvent } from "react"

/** Fields that Enter moves between, in DOM order. Buttons are not stops. */
const FIELD_SELECTOR = [
  "input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset])",
  "select",
  "textarea",
  "[role=combobox]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=switch]",
].join(",")

function isFieldStop(element: Element): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    !element.matches(
      ":disabled, [readonly], [aria-disabled=true], [tabindex='-1'], [data-enter-skip]"
    ) &&
    !element.closest("[inert], fieldset:disabled") &&
    (element.checkVisibility?.() ?? true)
  )
}

/**
 * Focuses the first field after `from` in DOM order, skipping fields inside `from` (so a
 * section can be stepped past). Returns false when there is none.
 */
export function focusNextField(from: Element): boolean {
  const form = from.closest("form")
  if (!form) {
    return false
  }

  const next = Array.from(form.querySelectorAll(FIELD_SELECTOR))
    .filter(isFieldStop)
    .find((element) => {
      const position = from.compareDocumentPosition(element)
      return (
        (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
        (position & Node.DOCUMENT_POSITION_CONTAINED_BY) === 0
      )
    })
  if (!next) {
    return false
  }

  next.focus()
  if (next instanceof HTMLInputElement) {
    next.select()
  }
  return true
}

/**
 * Enter moves focus to the next field; on the last field it submits.
 * Disabled and read-only fields are skipped, and so are fields marked `data-enter-skip` (still
 * Tab stops: Enter passes them by, the mouse and Tab still reach them). Checkboxes, radios and switches are fields
 * too (Space toggles them). Left to the browser/component: Enter in a textarea (new line), on a button,
 * inside a portal (open select, combobox list, popover), on an expanded
 * combobox, or under `data-enter-key="native"`.
 */
export function handleEnterKeyNavigation(
  event: KeyboardEvent<HTMLFormElement>
) {
  if (
    event.key !== "Enter" ||
    event.nativeEvent.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  ) {
    return
  }

  const form = event.currentTarget
  const target = event.target
  if (
    !(target instanceof HTMLElement) ||
    !form.contains(target) ||
    target instanceof HTMLTextAreaElement ||
    // Checkbox, radio and switch buttons are fields: Enter moves on, Space toggles.
    (target instanceof HTMLButtonElement && !target.matches(FIELD_SELECTOR)) ||
    target.getAttribute("aria-expanded") === "true" ||
    target.closest("[data-enter-key=native]")
  ) {
    return
  }

  if (!target.matches(FIELD_SELECTOR) || !isFieldStop(target)) {
    return
  }

  event.preventDefault()

  if (focusNextField(target)) {
    return
  }

  const submitter = Array.from(form.elements).find(
    (element): element is HTMLButtonElement | HTMLInputElement =>
      (element instanceof HTMLButtonElement ||
        element instanceof HTMLInputElement) &&
      element.type === "submit"
  )
  if (submitter?.disabled) {
    return
  }
  form.requestSubmit(submitter)
}

/**
 * Use instead of `<form>` so every form gets Enter-to-next-field behavior and no browser
 * autofill.
 */
export function Form({ onKeyDownCapture, ...props }: ComponentProps<"form">) {
  return (
    <form
      noValidate
      autoComplete="off"
      onKeyDownCapture={(event) => {
        onKeyDownCapture?.(event)
        handleEnterKeyNavigation(event)
      }}
      {...props}
    />
  )
}
