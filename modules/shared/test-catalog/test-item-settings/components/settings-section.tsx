"use client"

import type { FieldError as RhfFieldError } from "react-hook-form"

import { ReadonlyInput } from "@/components/readonly-input"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

/** `{ id: label }` for a select over records, the saved one kept even when it is no longer offered. */
export function optionLabels<T extends { id: number }>(
  options: readonly T[] | undefined,
  saved: T | null | undefined,
  label: (option: T) => string
): Record<string, string> {
  const labels: Record<string, string> = {}
  for (const option of options ?? []) {
    labels[String(option.id)] = label(option)
  }
  if (saved && !(String(saved.id) in labels)) {
    labels[String(saved.id)] = label(saved)
  }
  return labels
}

/**
 * The error of a whole list field (the server's `collections` or `service_items` message, or the
 * schema's own), not of one of its rows.
 */
export function listError(error: unknown): RhfFieldError | undefined {
  if (!error || typeof error !== "object") {
    return undefined
  }
  const root = "root" in error ? error.root : undefined
  if (root && typeof root === "object" && "message" in root) {
    return root as RhfFieldError
  }
  return "message" in error ? (error as RhfFieldError) : undefined
}

/**
 * A tab's card: title, a line under it, then its fields in a grid, or one under another when
 * `stacked` (a narrow side column).
 */
export function SettingsSection({
  title,
  description,
  stacked = false,
  className,
  children,
}: {
  title: string
  description?: React.ReactNode
  stacked?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        <FieldGroup
          className={cn(
            "gap-4",
            !stacked && "grid sm:grid-cols-2 lg:grid-cols-3"
          )}
        >
          {children}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

export function ReadonlyField({
  id,
  label,
  value,
  className,
}: {
  id: string
  label: string
  value: string
  className?: string
}) {
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <ReadonlyInput id={id} value={value} />
    </Field>
  )
}

/** Discard (back to the saved values) and Save, at the end of a tab, for `sh.test_item.update`. */
export function SettingsButtons({
  pending,
  dirty,
  onDiscard,
  className,
}: {
  pending: boolean
  dirty: boolean
  onDiscard: () => void
  className?: string
}) {
  return (
    <div className={cn("flex justify-end gap-2", className)}>
      <Button
        type="button"
        variant="outline"
        disabled={pending || !dirty}
        onClick={onDiscard}
      >
        Discard
      </Button>
      <Button type="submit" disabled={pending}>
        {pending ? <Spinner /> : null}
        Save
      </Button>
    </div>
  )
}
