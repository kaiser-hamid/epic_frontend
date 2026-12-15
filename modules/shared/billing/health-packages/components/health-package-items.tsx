"use client"

import { SyringeIcon, TriangleAlertIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { useFormContext, useWatch, type UseFormReturn } from "react-hook-form"
import { toast } from "sonner"

import { AutocompleteInput } from "@/components/autocomplete-input"
import { Money } from "@/components/money"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { errorMessage } from "@/lib/api-error"
import { cn } from "@/lib/utils"
import { healthPackageErrorMessages } from "@/modules/shared/billing/health-packages/error-messages"
import { useHealthPackageCollectionItems } from "@/modules/shared/billing/health-packages/queries"
import {
  examsKey,
  isVacuetteCurrent,
  type HealthPackageOutput,
  type HealthPackageValues,
} from "@/modules/shared/billing/health-packages/schemas"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"
import { useTestItemLookup } from "@/modules/shared/test-catalog/queries"
import type { TestItem } from "@/modules/shared/test-catalog/types"

function examOption(item: TestItem) {
  return (
    <div className="flex w-full items-center gap-3">
      <div className="flex min-w-0 flex-col">
        <span className="truncate">
          <span className="font-medium">{item.code}</span> · {item.name}
        </span>
        {item.department_name ? (
          <span className="text-xs text-muted-foreground">
            {item.department_name}
          </span>
        ) : null}
      </div>
      <Money
        paisa={item.rate}
        className="ml-auto text-xs text-muted-foreground tabular-nums"
      />
    </div>
  )
}

/** A line saved with the package may since have been deactivated in the catalog. */
function isInactive(item: TestItem): boolean {
  return "is_active" in item && item.is_active === false
}

/**
 * Add Vacuette for the package form: puts the needle and tubes its exams need (an adult's needle)
 * in place of those it has, and remembers which exams they are for (`vacuette_for`). `onAdded`
 * runs once they are in.
 */
export function usePackageVacuette(
  form: UseFormReturn<HealthPackageValues, unknown, HealthPackageOutput>
) {
  const collectionItems = useHealthPackageCollectionItems()

  function add(onAdded?: () => void) {
    const exams = form.getValues("exams")
    if (exams.length === 0) {
      toast.error("Add an exam first.")
      return
    }
    collectionItems.mutate(
      exams.map((exam) => exam.id),
      {
        onSuccess: (items) => {
          form.setValue("vacuette", items, { shouldDirty: true })
          form.setValue("vacuette_for", examsKey(exams))
          form.clearErrors("vacuette")
          onAdded?.()
          toast.success(
            items.length === 0
              ? "These exams need no needle or tube."
              : "Vacuette added. Check the total, then save."
          )
        },
        onError: (error) => {
          toast.error(errorMessage(error, healthPackageErrorMessages))
        },
      }
    )
  }

  return { add, pending: collectionItems.isPending }
}

export type PackageVacuette = ReturnType<typeof usePackageVacuette>

/**
 * A section of the form: its title (and a line under it), then an action: at the far right, or
 * right after the title (`beside`).
 */
function SectionHeader({
  title,
  description,
  beside = false,
  children,
}: {
  title: string
  description?: React.ReactNode
  beside?: boolean
  children?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap gap-3",
        beside ? "items-center gap-x-4" : "items-end justify-between"
      )}
    >
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base font-semibold">{title}</h2>
        {description}
      </div>
      {children}
    </div>
  )
}

function EmptyRow({
  colSpan,
  children,
}: {
  colSpan: number
  children: React.ReactNode
}) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell
        colSpan={colSpan}
        className="py-6 text-center text-muted-foreground"
      >
        {children}
      </TableCell>
    </TableRow>
  )
}

/**
 * The package's exams. The search on the right finds the catalog's active exams by code or name
 * on Enter; a picked exam joins the table and the field clears for the next one. Picking or
 * removing an exam leaves the needle and tubes as they are (see `HealthPackageVacuetteSection`).
 * Rates are today's.
 */
export function HealthPackageExamsSection() {
  const { control, setValue, getFieldState, formState } =
    useFormContext<HealthPackageValues>()
  const exams = useWatch({ control, name: "exams" })
  const [text, setText] = useState("")
  const [search, setSearch] = useState("")
  const lookup = useTestItemLookup(
    search,
    exams.map((exam) => exam.id),
    undefined,
    TestItemKind.Exam
  )
  const examsError = getFieldState("exams", formState).error

  function changeExams(next: TestItem[]) {
    setValue("exams", next, { shouldDirty: true, shouldValidate: true })
  }

  function pick(option: TestItem) {
    setText("")
    setSearch("")
    changeExams([...exams, option])
  }

  return (
    <section className="flex flex-col gap-3">
      <SectionHeader title="Exams" beside>
        <Field className="w-full max-w-sm" data-invalid={!!examsError}>
          <FieldLabel htmlFor="add_exam" className="sr-only">
            Add exam
          </FieldLabel>
          <AutocompleteInput
            id="add_exam"
            placeholder="Add exam: code or name, then Enter"
            aria-invalid={!!examsError}
            value={text}
            onValueChange={setText}
            onSearch={(term) =>
              term === search ? void lookup.refetch() : setSearch(term)
            }
            items={lookup.data}
            loading={lookup.isFetching && !lookup.data}
            error={lookup.isError}
            getKey={(option) => String(option.id)}
            renderItem={examOption}
            listClassName="w-96"
            onSelect={pick}
          />
        </Field>
      </SectionHeader>

      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-28">Code</TableHead>
              <TableHead>Exam</TableHead>
              <TableHead>Department</TableHead>
              <TableHead className="w-32 text-right">Amount</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Remove</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {exams.length === 0 ? (
              <EmptyRow colSpan={5}>No exam yet. Search one above.</EmptyRow>
            ) : null}
            {exams.map((exam) => (
              <TableRow key={exam.id}>
                <TableCell className="text-muted-foreground">
                  {exam.code}
                </TableCell>
                <TableCell className="font-medium">
                  <span className="flex items-center gap-2">
                    {exam.name}
                    {isInactive(exam) ? (
                      <Badge variant="destructive">Inactive</Badge>
                    ) : null}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {exam.department_name ?? "—"}
                </TableCell>
                <TableCell className="text-right">
                  <Money paisa={exam.rate} />
                </TableCell>
                <TableCell>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${exam.name}`}
                    onClick={() =>
                      changeExams(exams.filter(({ id }) => id !== exam.id))
                    }
                  >
                    <XIcon />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <FieldError errors={[examsError]} />
    </section>
  )
}

/** The line under "Needles & tubes": whether they match the exams as they are now. */
function VacuetteStatus({
  examCount,
  itemCount,
  current,
  everAdded,
  pending,
}: {
  examCount: number
  itemCount: number
  current: boolean
  everAdded: boolean
  pending: boolean
}) {
  if (pending || examCount === 0) {
    return null
  }
  if (!current) {
    return (
      <p className="flex items-center gap-2 text-sm text-warning">
        <TriangleAlertIcon className="size-4 shrink-0" />
        {everAdded
          ? "The exams changed since the vacuette was added. Press Add Vacuette."
          : "Not added yet. Press Add Vacuette."}
      </p>
    )
  }
  return itemCount === 0 ? (
    <p className="text-sm text-muted-foreground">
      These exams need no needle or tube.
    </p>
  ) : null
}

/**
 * The needle and tubes the exams need. Add Vacuette (on the right) replaces them with the ones
 * the exams need now; the line under the title says whether they still match the exams.
 */
export function HealthPackageVacuetteSection({
  vacuette: addVacuette,
}: {
  vacuette: PackageVacuette
}) {
  const { control } = useFormContext<HealthPackageValues>()
  const exams = useWatch({ control, name: "exams" })
  const vacuette = useWatch({ control, name: "vacuette" })
  const vacuetteFor = useWatch({ control, name: "vacuette_for" })
  const current = isVacuetteCurrent({ exams, vacuette_for: vacuetteFor })

  return (
    <section className="flex flex-col gap-3">
      <SectionHeader
        title="Needles & tubes"
        description={
          <VacuetteStatus
            examCount={exams.length}
            itemCount={vacuette.length}
            current={current}
            everAdded={vacuetteFor !== "" || vacuette.length > 0}
            pending={addVacuette.pending}
          />
        }
      >
        <Button
          type="button"
          variant="outline"
          disabled={exams.length === 0 || addVacuette.pending}
          onClick={() => addVacuette.add()}
        >
          {addVacuette.pending ? (
            <Spinner />
          ) : (
            <SyringeIcon data-icon="inline-start" />
          )}
          Add Vacuette
        </Button>
      </SectionHeader>

      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-28">Code</TableHead>
              <TableHead>Item</TableHead>
              <TableHead className="w-32 text-right">Amount</TableHead>
              {/* Lines the amounts up with the exams' (their remove column). */}
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {vacuette.length === 0 ? (
              <EmptyRow colSpan={4}>No needle or tube.</EmptyRow>
            ) : null}
            {vacuette.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="text-muted-foreground">
                  {item.code}
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-2">
                    {item.name}
                    {item.quantity > 1 ? (
                      <span className="text-muted-foreground">
                        × {item.quantity}
                      </span>
                    ) : null}
                    {isInactive(item) ? (
                      <Badge variant="destructive">Inactive</Badge>
                    ) : null}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <Money paisa={item.rate * item.quantity} />
                </TableCell>
                <TableCell />
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
