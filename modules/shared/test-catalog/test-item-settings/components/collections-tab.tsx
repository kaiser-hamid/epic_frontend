"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowDownIcon, ArrowUpIcon, XIcon } from "lucide-react"
import { useMemo, useState } from "react"
import {
  FormProvider,
  useFieldArray,
  useForm,
  type FieldError as RhfFieldError,
} from "react-hook-form"
import { toast } from "sonner"

import { AutocompleteInput } from "@/components/autocomplete-input"
import { Form } from "@/components/form"
import { CheckboxControl, EnumControl } from "@/components/form-controls"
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
  optionLabels,
  SettingsButtons,
} from "@/modules/shared/test-catalog/test-item-settings/components/settings-section"
import { testItemSettingsErrorMessages } from "@/modules/shared/test-catalog/test-item-settings/error-messages"
import {
  useCollectionTimeOptions,
  useUpdateCollections,
} from "@/modules/shared/test-catalog/test-item-settings/queries"
import {
  collectionsSchema,
  collectionsValues,
  MAX_COLLECTIONS,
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

/** The list's own error (e.g. the exam is a sample collection of another panel). */
function listError(error: unknown): RhfFieldError | undefined {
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
 * Sample Collections (legacy "Extra Exam" tab): the exams a panel is collected as, in order. Each
 * row is one tube and one label, at its collection time (none = the first draw); the panel
 * still prints one report. An exam may be listed again at a later time, the panel itself
 * included, but a listed exam cannot have sample collections of its own. Saving replaces the
 * list; an empty list makes the exam a single exam again.
 */
export function CollectionsTab({
  settings,
  canUpdate,
}: {
  settings: TestItemSettings
  canUpdate: boolean
}) {
  const form = useForm<CollectionsValues>({
    resolver: zodResolver(collectionsSchema),
    defaultValues: collectionsValues(settings),
  })
  const rows = useFieldArray({ control: form.control, name: "collections" })
  const collectionTimes = useCollectionTimeOptions()
  const update = useUpdateCollections()
  const [text, setText] = useState("")
  const [search, setSearch] = useState("")
  const lookup = useTestItemLookup(search, [], undefined, TestItemKind.Exam)
  const savedTimes = useMemo(
    () =>
      settings.collections.flatMap((collection) =>
        collection.collection_time ? [collection.collection_time] : []
      ),
    [settings.collections]
  )
  const collectionTimeLabels = useMemo(() => {
    const labels = optionLabels(
      collectionTimes.data,
      null,
      (option) => option.name
    )
    for (const saved of savedTimes) {
      labels[String(saved.id)] ??= saved.name
    }
    return labels
  }, [collectionTimes.data, savedTimes])
  const full = rows.fields.length >= MAX_COLLECTIONS

  function pick(item: TestItem) {
    setText("")
    setSearch("")
    const row: CollectionRow = {
      part_item_id: item.id,
      code: item.code,
      name: item.name,
      is_active: true,
      sample_type: null,
      container: null,
      collection_time_id: "",
      own_tube: false,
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
            saved.is_panel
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
              The exams this panel is collected as. Each row is its own tube and
              label at its collection time; the panel prints one report.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {canUpdate ? (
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
                    <TableHead>Sample · container</TableHead>
                    <TableHead className="w-56">Collection time</TableHead>
                    <TableHead className="w-32">Tube</TableHead>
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
                        colSpan={canUpdate ? 6 : 5}
                        className="py-6 text-center text-muted-foreground"
                      >
                        No sample collections: a single exam, collected as
                        itself.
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
                            {row.is_active ? null : (
                              <Badge variant="destructive">Inactive</Badge>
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
                        {[row.sample_type, row.container]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </TableCell>
                      <TableCell>
                        <EnumControl
                          name={`collections.${index}.collection_time_id`}
                          label={`Collection time of row ${index + 1}`}
                          hideLabel
                          optional
                          labels={collectionTimeLabels}
                          placeholder="First draw"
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
              {settings.counts.collection_times} collection times (as saved). A
              new exam&apos;s sample type and container show once saved.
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
