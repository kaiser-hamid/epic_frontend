"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch,
  type UseFormSetError,
} from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import {
  CheckboxControl,
  DecimalControl,
  EnumControl,
  NumberControl,
  TextControl,
} from "@/components/form-controls"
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
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { cn } from "@/lib/utils"
import { genderLabels } from "@/modules/shared/patient/enums"
import {
  consumableRoleLabels,
  discountGroupLabels,
  needleRequirementLabels,
  TestItemKind,
  testItemKindLabels,
  testTypeLabels,
} from "@/modules/shared/test-catalog/enums"
import {
  useContainerOptions,
  useCreateTestItem,
  useReservedCodeOptions,
  useTestItemDepartmentOptions,
  useUpdateTestItem,
} from "@/modules/shared/test-catalog/test-items/queries"
import {
  emptyTestItem,
  testItemFormField,
  testItemSchema,
  testItemValues,
  type TestItemOutput,
  type TestItemValues,
} from "@/modules/shared/test-catalog/test-items/schemas"
import type { TestItemRecord } from "@/modules/shared/test-catalog/test-items/types"

export const testItemListHref = "/diagnostic/configuration/test-items"

/** `{ id: label }` for a select over records, the saved one kept even when it is no longer offered. */
function optionLabels<T extends { id: number }>(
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

function ReadonlyField({
  id,
  label,
  value,
}: {
  id: string
  label: string
  value: string
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <ReadonlyInput id={id} value={value} />
    </Field>
  )
}

/**
 * The kinds a new item can be added as. Consumables are kept in their own panel and the urgent
 * delivery charges are fixed items; saved ones of those kinds still open here to edit.
 */
const newItemKindLabels = {
  [TestItemKind.Exam]: testItemKindLabels[TestItemKind.Exam],
  [TestItemKind.Service]: testItemKindLabels[TestItemKind.Service],
}

/**
 * Own discount and Discount Not Allowed, one setting kept in step (the backend does the same on
 * save): ticking the box sets the own discount to 0 (whatever was typed), unticking clears it, and
 * an own discount of 0 ticks the box while any other value unticks it.
 */
function DiscountFields() {
  const { setValue } = useFormContext<TestItemValues>()
  const discountPercent = useWatch<TestItemValues, "discount_percent">({
    name: "discount_percent",
  })
  const discountNotAllowed = useWatch<TestItemValues, "discount_not_allowed">({
    name: "discount_not_allowed",
  })

  useEffect(() => {
    const isZero = discountPercent === 0
    if (discountNotAllowed !== isZero) {
      setValue("discount_not_allowed", isZero, { shouldDirty: true })
    }
  }, [discountPercent, discountNotAllowed, setValue])

  return (
    <>
      <DecimalControl
        name="discount_percent"
        label="Own discount"
        unit="%"
        max={100}
      />
      <CheckboxControl
        name="discount_not_allowed"
        label="Discount Not Allowed"
        className="col-span-full"
        onCheckedChange={(checked) =>
          setValue("discount_percent", checked ? 0 : undefined, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
      />
    </>
  )
}

/** Field grid of a section by its width on the page: three quarters, one quarter or full. */
const sectionColumns = {
  wide: "sm:grid-cols-2 lg:grid-cols-3",
  narrow: "grid-cols-1",
  full: "sm:grid-cols-2 lg:grid-cols-4",
} as const

function Section({
  title,
  description,
  width = "full",
  className,
  children,
}: {
  title: string
  description?: string
  width?: keyof typeof sectionColumns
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
        <FieldGroup className={cn("grid gap-4", sectionColumns[width])}>
          {children}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

/**
 * "Use a reserved code" under Active, and, once ticked, the department's free reserved codes
 * (`BC100`…). Unticked, the backend generates the code. Unticking or picking another department
 * clears the chosen code, as it belongs to one department.
 */
function ReservedCodeFields() {
  const { setValue, clearErrors } = useFormContext<TestItemValues>()
  const useReservedCode = useWatch<TestItemValues, "use_reserved_code">({
    name: "use_reserved_code",
  })
  const departmentId = Number(
    useWatch<TestItemValues, "department_id">({ name: "department_id" }) || 0
  )
  const options = useReservedCodeOptions(departmentId, useReservedCode)
  const codeLabels = useMemo(
    () =>
      Object.fromEntries(
        (options.data ?? []).map((option) => [option.code, option.code])
      ),
    [options.data]
  )
  const shownDepartment = useRef(departmentId)

  useEffect(() => {
    if (shownDepartment.current !== departmentId) {
      shownDepartment.current = departmentId
      setValue("code", "")
    }
  }, [departmentId, setValue])

  function placeholder(): string {
    if (departmentId === 0) {
      return "Select the department first"
    }
    if (options.isPending) {
      return "Loading…"
    }
    return options.data?.length ? "Select the code" : "No reserved code left"
  }

  return (
    <>
      <CheckboxControl
        name="is_active"
        label="Active"
        className="col-span-full"
      />
      <CheckboxControl
        name="use_reserved_code"
        label="Use a reserved code"
        className="col-span-full"
        onCheckedChange={(checked) => {
          if (!checked) {
            setValue("code", "")
            clearErrors("code")
          }
        }}
      />
      {useReservedCode ? (
        <EnumControl
          name="code"
          label="Code"
          required
          searchable
          labels={codeLabels}
          placeholder={placeholder()}
          disabled={departmentId === 0}
        />
      ) : null}
    </>
  )
}

/**
 * The exam's fields in the order they are filled, in sections; the kind decides which of the
 * Delivery & collection, Urgent lines and Consumable sections show. On add the code is generated
 * unless a reserved one is picked; on edit (`record`) code, kind and department are read-only,
 * as they never change.
 */
function TestItemFields({ record }: { record: TestItemRecord | null }) {
  const kind = useWatch<TestItemValues, "kind">({ name: "kind" })
  const departments = useTestItemDepartmentOptions()
  const containers = useContainerOptions()
  const departmentLabels = useMemo(
    () =>
      optionLabels(
        departments.data,
        record?.department,
        (department) =>
          `${department.name} (${department.code}) · ${testTypeLabels[department.test_type]}`
      ),
    [departments.data, record?.department]
  )
  const containerLabels = useMemo(
    () =>
      optionLabels(
        containers.data,
        record?.container,
        (container) => `${container.name} (${container.code})`
      ),
    [containers.data, record?.container]
  )

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-4">
        <Section title="Exam" width="wide" className="lg:col-span-3">
          {record ? (
            <ReadonlyField id="code" label="Code" value={record.code} />
          ) : null}
          <TextControl
            name="name"
            label="Name"
            required
            className="sm:col-span-2"
          />
          <TextControl name="short_name" label="Short name" />
          {record ? (
            <ReadonlyField
              id="kind"
              label="Kind"
              value={testItemKindLabels[record.kind]}
            />
          ) : (
            <EnumControl
              name="kind"
              label="Kind"
              required
              labels={newItemKindLabels}
            />
          )}
          {record ? (
            <>
              <ReadonlyField
                id="department_id"
                label="Department"
                value={`${record.department.name} (${record.department.code}) · ${testTypeLabels[record.department.test_type]}`}
              />
              <CheckboxControl
                name="is_active"
                label="Active"
                className="col-span-full"
              />
            </>
          ) : (
            <>
              <EnumControl
                name="department_id"
                label="Department"
                required
                searchable
                labels={departmentLabels}
                placeholder={
                  departments.isPending ? "Loading…" : "Select the department"
                }
              />
              <ReservedCodeFields />
            </>
          )}
        </Section>

        <Section title="Pricing" width="narrow">
          <DecimalControl
            name="rate"
            label="Rate"
            unit="Tk"
            required
            max={1_000_000}
          />
          <DecimalControl
            name="old_rate"
            label="Old rate"
            unit="Tk"
            max={1_000_000}
          />
          <EnumControl
            name="discount_group"
            label="Discount group"
            optional
            labels={discountGroupLabels}
            placeholder="Never discounted by a policy"
          />
          <DiscountFields />
        </Section>
      </div>

      {kind === TestItemKind.Exam ? (
        <Section
          title="Delivery & collection"
          description="When the report is ready, and the needles and tubes Add Vacuette puts on the bill."
        >
          <NumberControl
            name="normal_delivery_hours"
            label="Normal delivery"
            unit="HH"
            max={8760}
          />
          <NumberControl
            name="urgent_delivery_hours"
            label="Urgent delivery"
            unit="HH"
            max={8760}
          />
          <EnumControl
            name="gender"
            label="Only for gender"
            optional
            labels={genderLabels}
            placeholder="Any gender"
          />
          <EnumControl
            name="container_item_id"
            label="Container"
            optional
            searchable
            labels={containerLabels}
            placeholder={containers.isPending ? "Loading…" : "No container"}
          />
          <EnumControl
            name="needle"
            label="Needle"
            required
            labels={needleRequirementLabels}
          />
          <NumberControl
            name="collection_count"
            label="Collections"
            required
            max={10}
          />
          <CheckboxControl
            name="collect_individually"
            label="Collect in its own container"
            className="col-span-full"
          />
        </Section>
      ) : null}

      {kind === TestItemKind.UrgentDelivery ? (
        <Section
          title="Urgent lines"
          description="How many urgent exam lines this charge allows on a bill."
        >
          <NumberControl
            name="urgent_min_lines"
            label="Minimum lines"
            required
            max={99}
          />
          <NumberControl
            name="urgent_max_lines"
            label="Maximum lines"
            max={99}
          />
        </Section>
      ) : null}

      {kind === TestItemKind.Consumable ? (
        <Section title="Consumable">
          <EnumControl
            name="consumable_role"
            label="Role"
            required
            labels={consumableRoleLabels}
            placeholder="Select the role"
          />
        </Section>
      ) : null}
    </>
  )
}

function FormButtons({
  submitLabel,
  pending,
  disabled,
}: {
  submitLabel: string
  pending: boolean
  disabled: boolean
}) {
  return (
    <div className="flex justify-end gap-2">
      <Button variant="outline" asChild>
        <Link href={testItemListHref}>Cancel</Link>
      </Button>
      <Button type="submit" disabled={disabled}>
        {pending ? <Spinner /> : null}
        {submitLabel}
      </Button>
    </div>
  )
}

/** Backend errors onto the form, `discount_rate_bp` onto its percent field. */
function showFailure(error: Error, setError: UseFormSetError<TestItemValues>) {
  const setFormError: UseFormSetError<TestItemValues> = (
    name,
    error,
    options
  ) => setError(testItemFormField(name), error, options)
  if (!applyServerErrors(error, setFormError)) {
    toast.error(errorMessage(error))
  }
}

/**
 * New exam (any test item kind). One idempotency key per form, so a resubmission returns the
 * item already saved. On success the list opens, the toast naming the generated code.
 */
export function CreateTestItemForm() {
  const router = useRouter()
  const createTestItem = useCreateTestItem()
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const form = useForm<TestItemValues, unknown, TestItemOutput>({
    resolver: zodResolver(testItemSchema),
    defaultValues: emptyTestItem,
  })

  function onSubmit(values: TestItemOutput) {
    if (createTestItem.isPending || createTestItem.isSuccess) {
      return
    }
    createTestItem.mutate(
      { values, idempotencyKey },
      {
        onSuccess: (saved) => {
          toast.success(`Added: ${saved.code} · ${saved.name}`)
          router.push(testItemListHref)
        },
        onError: (error) => showFailure(error, form.setError),
      }
    )
  }

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex max-w-7xl flex-col gap-4"
      >
        <TestItemFields record={null} />
        <FormButtons
          submitLabel="Add exam"
          pending={createTestItem.isPending}
          disabled={createTestItem.isPending || createTestItem.isSuccess}
        />
      </Form>
    </FormProvider>
  )
}

/** Same form as a new exam; code and kind are read-only. Sends every field (PUT). */
export function EditTestItemForm({ record }: { record: TestItemRecord }) {
  const router = useRouter()
  const updateTestItem = useUpdateTestItem()
  const form = useForm<TestItemValues, unknown, TestItemOutput>({
    resolver: zodResolver(testItemSchema),
    defaultValues: testItemValues(record),
  })

  function onSubmit(values: TestItemOutput) {
    if (updateTestItem.isPending || updateTestItem.isSuccess) {
      return
    }
    if (!form.formState.isDirty) {
      router.push(testItemListHref)
      return
    }
    updateTestItem.mutate(
      { id: record.id, values },
      {
        onSuccess: (saved) => {
          toast.success(`Saved: ${saved.code} · ${saved.name}`)
          router.push(testItemListHref)
        },
        onError: (error) => showFailure(error, form.setError),
      }
    )
  }

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex max-w-7xl flex-col gap-4"
      >
        <TestItemFields record={record} />
        <FormButtons
          submitLabel="Save"
          pending={updateTestItem.isPending}
          disabled={updateTestItem.isPending || updateTestItem.isSuccess}
        />
      </Form>
    </FormProvider>
  )
}
