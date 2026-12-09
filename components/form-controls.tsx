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

type ControlProps = {
  label: string
  /** Keeps the label for screen readers only (repeated rows). */
  hideLabel?: boolean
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
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldLabel htmlFor={name} className={cn(hideLabel && "sr-only")}>
            {label}
            {required ? <RequiredMark /> : null}
          </FieldLabel>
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
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldLabel htmlFor={name}>
            {label}
            {required ? <RequiredMark /> : null}
          </FieldLabel>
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
          {description ? (
            <FieldDescription>{description}</FieldDescription>
          ) : null}
          <FieldError errors={[fieldState.error]} />
        </Field>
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
  children,
}: {
  unit: string | undefined
  children: (inputProps: Partial<typeof unitInputProps>) => React.ReactNode
}) {
  if (!unit) {
    return children({})
  }
  return (
    <InputGroup>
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
}: ControlProps & {
  name: NumberPath
  max?: number
  /** Shown after the input ("HH"). */
  unit?: string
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
          <WithUnit unit={unit}>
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
 * after the input ("Tk", "%"). Empty is `undefined`.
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
}: ControlProps & {
  name: NumberPath
  max?: number
  /** Shown after the input ("Tk", "%"). */
  unit?: string
  decimals?: number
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
                onChange={field.onChange}
                onBlur={field.onBlur}
                max={max}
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
  disabled,
  className,
}: {
  names: { years: NumberPath; months: NumberPath; days: NumberPath }
  dobName?: FieldPathByValue<Values, string>
  label?: string
  required?: boolean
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
    <Field data-invalid={errors.some(Boolean)} className={className}>
      <FieldLabel htmlFor={names.years}>
        {label}
        {required ? <RequiredMark /> : null}
      </FieldLabel>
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
      <FieldError errors={[errors.find(Boolean)]} />
    </Field>
  )
}

export function EnumControl<T extends string>({
  name,
  label,
  required,
  hideLabel,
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
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldLabel htmlFor={name} className={cn(hideLabel && "sr-only")}>
            {label}
            {required ? <RequiredMark /> : null}
          </FieldLabel>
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
          {description ? (
            <FieldDescription>{description}</FieldDescription>
          ) : null}
          <FieldError errors={[fieldState.error]} />
        </Field>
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
