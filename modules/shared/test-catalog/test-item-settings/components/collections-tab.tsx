"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowDownIcon, ArrowUpIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { FormProvider, useFieldArray, useForm } from "react-hook-form"
import { toast } from "sonner"

import { AutocompleteInput } from "@/components/autocomplete-input"
import { Form } from "@/components/form"
import { CheckboxControl, NumberControl } from "@/components/form-controls"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"
import { useTestItemLookup } from "@/modules/shared/test-catalog/queries"
import {
  listError,
  SettingsButtons,
} from "@/modules/shared/test-catalog/test-item-settings/components/settings-section"
import { testItemSettingsErrorMessages } from "@/modules/shared/test-catalog/test-item-settings/error-messages"
import { useUpdateCollections } from "@/modules/shared/test-catalog/test-item-settings/queries"
import {
  collectionsSchema,
  collectionsValues,
  MAX_COLLECTIONS,
  MAX_SEQUENCE,
  type CollectionRow,
  type CollectionsValues,
} from "@/modules/shared/test-catalog/test-item-settings/schemas"
import type { TestItemSettings } from "@/modules/shared/test-catalog/test-item-settings/types"
import type { TestItem } from "@/modules/shared/test-catalog/types"

function examOption(item: TestItem) {
  return (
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
  )
}

/**
 * Sample Collections (legacy "Extra Exam" tab): what the exam is collected as, in order. Each
 * active row is drawn at its sequence (legacy SCN: 1 = the first draw, 2, 3… later draws, up to
 * the exam's Number of Collection Time on Vacuette & Needle; a bill's exams at one sequence share a
 * needle), with its exam's tubes, in its own tube when ticked (legacy SCI). Listing other exams
 * makes this exam a group (panel, e.g. GTT) that still prints one report; listing only itself sets
 * when it is drawn (e.g. 2 hours after breakfast at 2). An exam may be listed again at another
 * sequence, but a group cannot be listed. An inactive row is kept but ignored. Saving replaces the
 * list; an empty list makes the exam a single exam again, drawn at each of its collection times.
 */
export function CollectionsTab({
  settings,
  canUpdate,
}: {
  settings: TestItemSettings
  canUpdate: boolean
}) {
  const maxSequence = settings.vacuette.collection_times
  const form = useForm<CollectionsValues>({
    resolver: zodResolver(collectionsSchema(maxSequence)),
    defaultValues: collectionsValues(settings),
  })
  const rows = useFieldArray({ control: form.control, name: "collections" })
  const update = useUpdateCollections()
  const [text, setText] = useState("")
  const [search, setSearch] = useState("")
  const lookup = useTestItemLookup(search, [], undefined, TestItemKind.Exam)
  const full = rows.fields.length >= MAX_COLLECTIONS

  function pick(item: TestItem) {
    setText("")
    setSearch("")
    const row: CollectionRow = {
      part_item_id: item.id,
      code: item.code,
      name: item.name,
      part_is_active: true,
      sample_type: null,
      tubes: [],
      sequence: 1,
      own_tube: false,
      is_active: true,
    }
    rows.append(row, { shouldFocus: false })
  }

  function onSubmit(values: CollectionsValues) {
    update.mutate(
      { id: settings.id, values },
      {
        onSuccess: (saved) => {
          form.reset(collectionsValues(saved))
          toast.success(
            saved.collections.length > 0
              ? `${saved.code}: ${saved.counts.sample_collections} sample collections saved`
              : `${saved.code} is a single exam again`
          )
        },
        onError: (error) => {
          if (!applyServerErrors(error, form.setError)) {
            toast.error(errorMessage(error, testItemSettingsErrorMessages))
          }
        },
      }
    )
  }

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <Card>
          <CardHeader>
            <CardTitle>Sample Collections</CardTitle>
            <CardDescription>
              {maxSequence === null ? (
                <>
                  Nothing is collected: Number of Collection Time is empty on
                  Vacuette &amp; Needle, so this exam has no sample collections.
                </>
              ) : (
                <>
                  What this exam is collected as. Each active row is drawn at
                  its sequence, 1 (the first draw) to {maxSequence} (Number of
                  Collection Time on Vacuette &amp; Needle), with its
                  exam&apos;s tubes; other exams listed here make it a group
                  that prints one report.
                </>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {canUpdate && maxSequence !== null ? (
              <Field className="w-full max-w-sm">
                <FieldLabel htmlFor="add_collection" className="sr-only">
                  Add sample collection
                </FieldLabel>
                <AutocompleteInput
                  id="add_collection"
                  placeholder="Add exam: code or name, then Enter"
                  disabled={full}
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
            ) : null}

            <div className="overflow-hidden rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>Exam</TableHead>
                    <TableHead>Sample · tubes</TableHead>
                    <TableHead className="w-28">Sequence</TableHead>
                    <TableHead className="w-32">Own tube</TableHead>
                    <TableHead className="w-28">Active</TableHead>
                    {canUpdate ? (
                      <TableHead className="w-28">
                        <span className="sr-only">Order and remove</span>
                      </TableHead>
                    ) : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.fields.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={canUpdate ? 7 : 6}
                        className="py-6 text-center text-muted-foreground"
                      >
                        {maxSequence === null
                          ? "Nothing to collect."
                          : "No sample collections: a single exam, collected as itself at each of its collection times."}
                      </TableCell>
                    </TableRow>
                  ) : null}
                  {rows.fields.map((row, index) => (
                    <TableRow key={row.id}>
                      <TableCell className="text-muted-foreground tabular-nums">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <span className="flex items-center gap-2">
                            <span className="text-muted-foreground">
                              {row.code}
                            </span>
                            <span className="font-medium">{row.name}</span>
                            {row.part_item_id === settings.id ? (
                              <Badge variant="secondary">This exam</Badge>
                            ) : null}
                            {row.part_is_active ? null : (
                              <Badge variant="destructive">Inactive exam</Badge>
                            )}
                          </span>
                          <FieldError
                            errors={[
                              form.getFieldState(
                                `collections.${index}.part_item_id`,
                                form.formState
                              ).error,
                            ]}
                          />
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {[row.sample_type, row.tubes.join(", ")]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </TableCell>
                      <TableCell>
                        <NumberControl
                          name={`collections.${index}.sequence`}
                          label={`Sequence of row ${index + 1}`}
                          hideLabel
                          max={maxSequence ?? MAX_SEQUENCE}
                          disabled={!canUpdate}
                        />
                      </TableCell>
                      <TableCell>
                        <CheckboxControl
                          name={`collections.${index}.own_tube`}
                          label="Own tube"
                          disabled={!canUpdate}
                        />
                      </TableCell>
                      <TableCell>
                        <CheckboxControl
                          name={`collections.${index}.is_active`}
                          label="Active"
                          disabled={!canUpdate}
                        />
                      </TableCell>
                      {canUpdate ? (
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Move ${row.name} up`}
                              disabled={index === 0}
                              onClick={() => rows.move(index, index - 1)}
                            >
                              <ArrowUpIcon />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Move ${row.name} down`}
                              disabled={index === rows.fields.length - 1}
                              onClick={() => rows.move(index, index + 1)}
                            >
                              <ArrowDownIcon />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Remove ${row.name}`}
                              onClick={() => rows.remove(index)}
                            >
                              <XIcon />
                            </Button>
                          </div>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <FieldError
              errors={[
                listError(
                  form.getFieldState("collections", form.formState).error
                ),
              ]}
            />
            <p className="text-sm text-muted-foreground">
              {settings.counts.sample_collections} sample collections ·{" "}
              {settings.counts.labels} labels ·{" "}
              {settings.counts.collection_times} collection times (as saved).
              Sequence is the legacy SCN, own tube the SCI. A new exam&apos;s
              sample type and tubes show once saved.
            </p>
          </CardContent>
        </Card>
        {canUpdate ? (
          <SettingsButtons
            pending={update.isPending}
            dirty={form.formState.isDirty}
            onDiscard={() => form.reset(collectionsValues(settings))}
          />
        ) : null}
      </Form>
    </FormProvider>
  )
}
