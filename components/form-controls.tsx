"use client"

import {
  Controller,
  useFormContext,
  useFormState,
  type FieldPathByValue,
  type FieldValues,
} from "react-hook-form"

import { ChoiceGroup } from "@/components/choice-group"
import { DateInput } from "@/components/date-input"
import { EnumSelect } from "@/components/enum-select"
import { SearchableSelect } from "@/components/searchable-select"
import {
  DecimalInput,
  NumberInput,
  toWholeNumber,
} from "@/components/number-input"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { RequiredMark } from "@/components/required-mark"
import { cn } from "@/lib/utils"
import { ageFromDob, dobFromAge } from "@/lib/age-dob"

/**
 * Labelled `Field` + `Controller` pairs for the registration forms (bill entry, Add donor).
 * Must render inside a `FormProvider`; field paths are not checked against its values type.
 * The input id is the field path, so labels stay unique across repeated rows.
 */

type Values = FieldValues

type NumberPath = FieldPathByValue<Values, number | undefined>

/**
 * Where a control's label sits: above the input (`top`), or left of it (`start`). `start` is for
 * a section laid out with `labelGridClass`: each control fills one label column and one input
 * column of it (a subgrid), so the labels of a column line up, right-aligned. A control spans more
 * with its `className` (`col-span-6`: the whole row, its input to the end). A label sits 4px from
 * its input (the subgrid's gap), a field 8px from the next (the section's).
 *
 * `inline` puts the label left of the input within the control's own cell (any grid or width):
 * for fields of equal width, each holding its label (see `inlineLayout`).
 */
export type LabelPosition = "top" | "start" | "inline"

/** A section of `labelPosition="start"` controls, three label + input pairs a row. */
export const labelGridClass =
  "grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1.5"

/**
 * A label beside its input: right-aligned at the end of its column, against the input, and
 * level with a one-line (28px) control. For labels laid out outside `ControlField` too.
 */
export const sideLabelClass =
  "h-7 justify-self-end justify-end text-right whitespace-nowrap"

const startLayout = {
  field: "col-span-2 grid grid-cols-subgrid items-center gap-x-1 gap-y-0.5",
  label: sideLabelClass,
  /** The input, its description and error: from the input column to the end of the span. */
  body: "col-start-2 col-end-[-1] min-w-0 *:w-full",
}

/**
 * A label and its input side by side in one cell, the input taking the rest of the width. For
 * fields laid out outside `ControlField` too: `field` on the `Field`, `label` on its label, `body`
 * on what follows (the input, its error).
 */
export const inlineLayout = {
  field: "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-1 gap-y-0.5",
  label: "h-7 whitespace-nowrap",
  body: "col-start-2 min-w-0 *:w-full",
}

/**
 * A control's `Field`: the label (above or beside, see `LabelPosition`), the input (`children`),
 * the description and the error.
 */
export function ControlField({
  label,
  htmlFor,
  required,
  hideLabel,
  labelPosition = "top",
  description,
  error,
  invalid,
  className,
  children,
}: {
  label: React.ReactNode
  htmlFor: string
  required?: boolean
  hideLabel?: boolean
  labelPosition?: LabelPosition
  description?: string
  error: { message?: string } | undefined
  invalid: boolean
  className?: string
  children: React.ReactNode
}) {
  const layout =
    labelPosition === "start"
      ? startLayout
      : labelPosition === "inline"
        ? inlineLayout
        : undefined

  return (
    <Field data-invalid={invalid} className={cn(layout?.field, className)}>
      <FieldLabel
        htmlFor={htmlFor}
        className={cn(layout?.label, hideLabel && "sr-only")}
      >
        {label}
        {required ? <RequiredMark /> : null}
      </FieldLabel>
      {layout ? <div className={layout.body}>{children}</div> : children}
      {description ? (
        <FieldDescription className={layout?.body}>
          {description}
        </FieldDescription>
      ) : null}
      <FieldError errors={[error]} className={layout?.body} />
    </Field>
  )
}

type ControlProps = {
  label: string
  /** Keeps the label for screen readers only (repeated rows). */
  hideLabel?: boolean
  /** Above the input (default) or beside it; see `LabelPosition`. */
  labelPosition?: LabelPosition
  /** Adds the red asterisk; validation lives in the schema. */
  required?: boolean
  description?: string
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function TextControl({
  name,
  label,
  required,
  hideLabel,
  labelPosition,
  description,
  placeholder,
  disabled,
  className,
  type = "text",
}: ControlProps & {
  name: FieldPathByValue<Values, string>
  type?: "text" | "password"
}) {
  const { control } = useFormContext<Values>()

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <ControlField
          label={label}
          htmlFor={name}
          required={required}
          hideLabel={hideLabel}
          labelPosition={labelPosition}
          description={description}
          error={fieldState.error}
          invalid={fieldState.invalid}
          className={className}
        >
          <Input
            id={name}
            type={type}
            ref={field.ref}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            placeholder={placeholder}
            disabled={disabled}
            aria-invalid={fieldState.invalid}
          />
        </ControlField>
      )}
    />
  )
}

/**
 * Bangladeshi mobile number (`01`, 3–9, then 8 digits). Digits only; the format itself is checked
 * by the schema and the backend.
 */
export function MobileControl({
  name,
  label,
  required,
  description,
  placeholder = "01*********",
  disabled,
  className,
}: Omit<ControlProps, "hideLabel"> & {
  name: FieldPathByValue<Values, string>
}) {
  const { control } = useFormContext<Values>()

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldLabel htmlFor={name}>
            {label}
            {required ? <RequiredMark /> : null}
          </FieldLabel>
          <Input
            id={name}
            type="tel"
            inputMode="numeric"
            maxLength={11}
            name={field.name}
            ref={field.ref}
            value={field.value}
            onChange={(event) =>
              field.onChange(event.target.value.replace(/\D/g, ""))
            }
            onBlur={field.onBlur}
            placeholder={placeholder}
            disabled={disabled}
            aria-invalid={fieldState.invalid}
          />
          {description ? (
            <FieldDescription>{description}</FieldDescription>
          ) : null}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}

/**
 * Plain date (`YYYY-MM-DD`): typed `dd/MM/yyyy` or picked from a calendar. With `ageNames`,
 * a complete date also fills those age fields (see `age-dob.ts`).
 */
export function DateControl({
  name,
  label,
  required,
  labelPosition,
  description,
  disabled,
  className,
  ageNames,
}: Omit<ControlProps, "hideLabel" | "placeholder"> & {
  name: FieldPathByValue<Values, string>
  ageNames?: { years: NumberPath; months?: NumberPath; days?: NumberPath }
}) {
  const { control, setValue } = useFormContext<Values>()

  function fillAge(dob: string) {
    const age = ageNames ? ageFromDob(dob) : null
    if (!ageNames || !age) {
      return
    }
    const options = { shouldDirty: true, shouldValidate: true }
    setValue(ageNames.years, age.years, options)
    if (ageNames.months) {
      setValue(ageNames.months, age.months, options)
    }
    if (ageNames.days) {
      setValue(ageNames.days, age.days, options)
    }
  }

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <ControlField
          label={label}
          htmlFor={name}
          required={required}
          labelPosition={labelPosition}
          description={description}
          error={fieldState.error}
          invalid={fieldState.invalid}
          className={className}
        >
          <DateInput
            id={name}
            name={field.name}
            ref={field.ref}
            value={field.value}
            onChange={(next) => {
              field.onChange(next)
              fillAge(next)
            }}
            onBlur={field.onBlur}
            disabled={disabled}
            invalid={fieldState.invalid}
          />
        </ControlField>
      )}
    />
  )
}

/** Turns `Input` into an input group's control (the classes of `InputGroupInput`). */
const unitInputProps = {
  "data-slot": "input-group-control",
  className:
    "flex-1 rounded-none border-0 bg-transparent shadow-none ring-0 focus-visible:ring-0 disabled:bg-transparent aria-invalid:ring-0 dark:bg-transparent dark:disabled:bg-transparent",
}

/** The input with its unit after it ("Tk", "%"), or the bare input when there is no unit. */
function WithUnit({
  unit,
  className,
  children,
}: {
  unit: string | undefined
  /** On the input group's box (with a unit); without one, pass it to the input yourself. */
  className?: string
  children: (inputProps: Partial<typeof unitInputProps>) => React.ReactNode
}) {
  if (!unit) {
    return children({})
  }
  return (
    <InputGroup className={className}>
      {children(unitInputProps)}
      <InputGroupAddon align="inline-end">{unit}</InputGroupAddon>
    </InputGroup>
  )
}

export function NumberControl({
  name,
  label,
  required,
  hideLabel,
  description,
  placeholder,
  disabled,
  className,
  max,
  unit,
  dobName,
  inputClassName,
}: ControlProps & {
  name: NumberPath
  max?: number
  /** Shown after the input ("HH"). */
  unit?: string
  /** On the input's box (its height, background), with or without a unit. */
  inputClassName?: string
  /** Years-only age: also sets this date-of-birth field to match (see `age-dob.ts`). */
  dobName?: FieldPathByValue<Values, string>
}) {
  const { control, setValue } = useFormContext<Values>()

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldLabel htmlFor={name} className={cn(hideLabel && "sr-only")}>
            {label}
            {required ? <RequiredMark /> : null}
          </FieldLabel>
          <WithUnit unit={unit} className={inputClassName}>
            {(inputProps) => (
              <NumberInput
                {...inputProps}
                id={name}
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={(next) => {
                  field.onChange(next)
                  if (dobName) {
                    setValue(dobName, dobFromAge({ years: next }), {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                }}
                onBlur={field.onBlur}
                max={max}
                placeholder={placeholder}
                disabled={disabled}
                aria-invalid={fieldState.invalid}
                className={cn(inputProps.className, !unit && inputClassName)}
              />
            )}
          </WithUnit>
          {description ? (
            <FieldDescription>{description}</FieldDescription>
          ) : null}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}

/**
 * A number with up to `decimals` decimal places (taka and paisa, a percent), its unit shown
 * after the input ("Tk", "%"). Empty is `undefined`, or `null` with `emptyAsNull`.
 */
export function DecimalControl({
  name,
  label,
  required,
  hideLabel,
  description,
  placeholder,
  disabled,
  className,
  max,
  unit,
  decimals = 2,
  emptyAsNull = false,
  refuseAboveMax = false,
}: ControlProps & {
  name: FieldPathByValue<Values, number | null | undefined>
  max?: number
  /** Shown after the input ("Tk", "%"). */
  unit?: string
  decimals?: number
  /**
   * Empty is `null`. Needed when a field may be emptied and has a saved value: react-hook-form
   * reads an `undefined` field as its default, so clearing it would bring the saved value back.
   */
  emptyAsNull?: boolean
  /** Typing past `max` is refused instead of reported on submit. */
  refuseAboveMax?: boolean
}) {
  const { control } = useFormContext<Values>()

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldLabel htmlFor={name} className={cn(hideLabel && "sr-only")}>
            {label}
            {required ? <RequiredMark /> : null}
          </FieldLabel>
          <WithUnit unit={unit}>
            {(inputProps) => (
              <DecimalInput
                {...inputProps}
                id={name}
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={(next) =>
                  field.onChange(emptyAsNull ? (next ?? null) : next)
                }
                onBlur={field.onBlur}
                max={max}
                refuseAboveMax={refuseAboveMax}
                decimals={decimals}
                placeholder={placeholder}
                disabled={disabled}
                aria-invalid={fieldState.invalid}
              />
            )}
          </WithUnit>
          {description ? (
            <FieldDescription>{description}</FieldDescription>
          ) : null}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}

/**
 * Years, months and days side by side under one label, with one error line. With `dobName`,
 * typing years, years + months or years + months + days also sets that date of birth.
 */
export function AgeControl({
  names,
  dobName,
  label = "Age",
  required,
  labelPosition,
  disabled,
  className,
}: {
  names: { years: NumberPath; months: NumberPath; days: NumberPath }
  dobName?: FieldPathByValue<Values, string>
  label?: string
  required?: boolean
  labelPosition?: LabelPosition
  disabled?: boolean
  className?: string
}) {
  const { control, getFieldState, getValues, setValue } =
    useFormContext<Values>()
  const formState = useFormState({
    control,
    name: [names.years, names.months, names.days],
  })
  const parts = [
    {
      key: "years",
      name: names.years,
      unit: "Y",
      unitLabel: "years",
      max: 150,
    },
    {
      key: "months",
      name: names.months,
      unit: "M",
      unitLabel: "months",
      max: 11,
    },
    { key: "days", name: names.days, unit: "D", unitLabel: "days", max: 31 },
  ] as const
  const errors = parts.map((part) => getFieldState(part.name, formState).error)

  return (
    <ControlField
      label={label}
      htmlFor={names.years}
      required={required}
      labelPosition={labelPosition}
      error={errors.find(Boolean)}
      invalid={errors.some(Boolean)}
      className={className}
    >
      <div className="flex gap-1.5">
        {parts.map((part) => (
          <Controller
            key={part.name}
            name={part.name}
            control={control}
            render={({ field, fieldState }) => (
              <InputGroup className="min-w-0 flex-1">
                <InputGroupInput
                  type="text"
                  inputMode="numeric"
                  maxLength={String(part.max).length}
                  id={part.name}
                  name={field.name}
                  ref={field.ref}
                  value={field.value ?? ""}
                  onChange={(event) => {
                    const next = toWholeNumber(event.target.value)
                    field.onChange(next)
                    if (dobName) {
                      const age = {
                        years: getValues(names.years),
                        months: getValues(names.months),
                        days: getValues(names.days),
                        [part.key]: next,
                      }
                      setValue(dobName, dobFromAge(age), {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  }}
                  onBlur={field.onBlur}
                  disabled={disabled}
                  aria-label={`${label} (${part.unitLabel})`}
                  aria-invalid={fieldState.invalid}
                />
                <InputGroupAddon align="inline-end">
                  {part.unit}
                </InputGroupAddon>
              </InputGroup>
            )}
          />
        ))}
      </div>
    </ControlField>
  )
}

export function EnumControl<T extends string>({
  name,
  label,
  required,
  hideLabel,
  labelPosition,
  description,
  placeholder,
  disabled,
  className,
  labels,
  optional = false,
  searchable = false,
}: ControlProps & {
  name: FieldPathByValue<Values, T | "">
  labels: Record<T, string>
  optional?: boolean
  /** A select with a search box, for long option lists. */
  searchable?: boolean
}) {
  const Select = searchable ? SearchableSelect : EnumSelect
  const { control } = useFormContext<Values>()

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <ControlField
          label={label}
          htmlFor={name}
          required={required}
          hideLabel={hideLabel}
          labelPosition={labelPosition}
          description={description}
          error={fieldState.error}
          invalid={fieldState.invalid}
          className={className}
        >
          <Select
            id={name}
            // `name` only admits `T | ""` paths; TS cannot resolve that through the generic.
            value={field.value as T | ""}
            onChange={field.onChange}
            onBlur={field.onBlur}
            labels={labels}
            placeholder={placeholder}
            optional={optional}
            disabled={disabled}
            invalid={fieldState.invalid}
          />
        </ControlField>
      )}
    />
  )
}

const NOT_ASKED = "not_asked"

const yesNoOptions = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: NOT_ASKED, label: "Not asked" },
] as const

/** Yes / No / Not asked for a `boolean | null` field (null = not asked). */
export function YesNoControl({
  name,
  label,
  disabled,
  className,
}: Omit<ControlProps, "hideLabel" | "placeholder" | "description"> & {
  name: FieldPathByValue<Values, boolean | null>
}) {
  const { control } = useFormContext<Values>()
  const labelId = `${name}_label`

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldTitle id={labelId}>{label}</FieldTitle>
          <ChoiceGroup
            id={name}
            ref={field.ref}
            value={
              field.value === true
                ? "yes"
                : field.value === false
                  ? "no"
                  : NOT_ASKED
            }
            onChange={(next) =>
              field.onChange(next === NOT_ASKED ? null : next === "yes")
            }
            onBlur={field.onBlur}
            options={yesNoOptions}
            disabled={disabled}
            invalid={fieldState.invalid}
            aria-labelledby={labelId}
          />
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}

export function CheckboxControl({
  name,
  label,
  disabled,
  className,
  onCheckedChange,
}: Omit<ControlProps, "hideLabel" | "placeholder" | "description"> & {
  name: FieldPathByValue<Values, boolean>
  onCheckedChange?: (checked: boolean) => void
}) {
  const { control } = useFormContext<Values>()

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field
          orientation="horizontal"
          data-invalid={fieldState.invalid}
          className={className}
        >
          <Checkbox
            id={name}
            ref={field.ref}
            checked={field.value}
            onCheckedChange={(checked) => {
              field.onChange(checked === true)
              onCheckedChange?.(checked === true)
            }}
            onBlur={field.onBlur}
            disabled={disabled}
            aria-invalid={fieldState.invalid}
          />
          <FieldLabel htmlFor={name} className="font-normal">
            {label}
          </FieldLabel>
        </Field>
      )}
    />
  )
}
