"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo } from "react"
import {
  FormProvider,
  useForm,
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
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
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
  description,
}: {
  id: string
  label: string
  value: string
  description?: string
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <ReadonlyInput id={id} value={value} />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        <FieldGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {children}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

/**
 * The exam's fields in the order they are filled, in sections; the kind decides which of the
 * Delivery & collection, Urgent lines and Consumable sections show. Code and kind are typed on
 * add and shown read-only on edit (`record`), as they never change.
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
      <Section title="Exam">
        {record ? (
          <ReadonlyField
            id="code"
            label="Code"
            value={record.code}
            description="Cannot be changed."
          />
        ) : (
          <TextControl name="code" label="Code" required />
        )}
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
            description="Cannot be changed."
          />
        ) : (
          <EnumControl
            name="kind"
            label="Kind"
            required
            labels={testItemKindLabels}
          />
        )}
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
        <CheckboxControl name="is_active" label="Active (can be billed)" />
      </Section>

      <Section title="Pricing">
        <DecimalControl
          name="rate"
          label="Rate (Tk)"
          required
          max={1_000_000}
        />
        <DecimalControl
          name="old_rate"
          label="Old rate (Tk)"
          max={1_000_000}
          description="For reference only; never priced."
        />
        <DecimalControl
          name="vat_percent"
          label="VAT (%)"
          max={100}
          description="Stored only; bills do not apply VAT yet."
        />
        <EnumControl
          name="discount_group"
          label="Discount group"
          optional
          labels={discountGroupLabels}
          placeholder="Never discounted by a policy"
          description="The discount table column it is discounted under."
        />
        <DecimalControl
          name="discount_percent"
          label="Own discount (%)"
          max={100}
          description="Overrides the bill's policy. Empty follows the policy; 0 is never discounted."
        />
      </Section>

      {kind === TestItemKind.Exam ? (
        <Section
          title="Delivery & collection"
          description="When the report is ready, and the needles and tubes Add Vacuette puts on the bill."
        >
          <NumberControl
            name="normal_delivery_hours"
            label="Normal delivery (hours)"
            max={8760}
            description="Empty = no delivery time."
          />
          <NumberControl
            name="urgent_delivery_hours"
            label="Urgent delivery (hours)"
            max={8760}
            description="Empty = the normal hours."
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
            description="2 for a timed test drawn again later."
          />
          <CheckboxControl
            name="collect_individually"
            label="Collect in its own container"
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
            description="Empty = no upper limit."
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
            description="Only one active item can be the needle, and one the child needle."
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

/** Backend errors onto the form, `vat_rate_bp` / `discount_rate_bp` onto their percent fields. */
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

/** New exam (any test item kind). On success the list opens. */
export function CreateTestItemForm() {
  const router = useRouter()
  const createTestItem = useCreateTestItem()
  const form = useForm<TestItemValues, unknown, TestItemOutput>({
    resolver: zodResolver(testItemSchema),
    defaultValues: emptyTestItem,
  })

  function onSubmit(values: TestItemOutput) {
    if (createTestItem.isPending || createTestItem.isSuccess) {
      return
    }
    createTestItem.mutate(values, {
      onSuccess: (saved) => {
        toast.success(`Added: ${saved.code} · ${saved.name}`)
        router.push(testItemListHref)
      },
      onError: (error) => showFailure(error, form.setError),
    })
  }

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex max-w-5xl flex-col gap-4"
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
        className="flex max-w-5xl flex-col gap-4"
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
