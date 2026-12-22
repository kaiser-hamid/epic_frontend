"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleCheckIcon, CircleOffIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { FormProvider, useFieldArray, useForm } from "react-hook-form"
import { toast } from "sonner"

import { AutocompleteInput } from "@/components/autocomplete-input"
import { RowActions } from "@/components/data-table/row-actions"
import { Form } from "@/components/form"
import { CheckboxControl, NumberControl } from "@/components/form-controls"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import {
  Field,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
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
import { consumableTypeLabel } from "@/modules/shared/test-catalog/enums"
import {
  listError,
  SettingsButtons,
  SettingsSection,
} from "@/modules/shared/test-catalog/test-item-settings/components/settings-section"
import { testItemSettingsErrorMessages } from "@/modules/shared/test-catalog/test-item-settings/error-messages"
import { useUpdateVacuette } from "@/modules/shared/test-catalog/test-item-settings/queries"
import {
  MAX_SEQUENCE,
  MAX_SERVICE_ITEMS,
  vacuetteSchema,
  vacuetteValues,
  type ServiceItemRow,
  type VacuetteValues,
} from "@/modules/shared/test-catalog/test-item-settings/schemas"
import type {
  PreviewLine,
  TestItemSettings,
} from "@/modules/shared/test-catalog/test-item-settings/types"
import { useServiceItemOptions } from "@/modules/shared/test-catalog/test-items/queries"
import type { ServiceItemOption } from "@/modules/shared/test-catalog/test-items/types"

const line = (preview: PreviewLine) =>
  `${preview.quantity} × ${preview.name} (${preview.code})`

/** What one adult order of the exam puts on a bill, as saved, one item per line. */
function VacuettePreview({ settings }: { settings: TestItemSettings }) {
  const { needles, tubes } = settings.preview
  const parts = [...needles.map(line), ...tubes.map(line)]

  return (
    <Field>
      <FieldTitle>One order adds (adult)</FieldTitle>
      {settings.vacuette.collection_times === null ? (
        <p className="text-sm text-muted-foreground">Nothing is collected</p>
      ) : parts.length > 0 ? (
        <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
          {parts.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No needle or tube</p>
      )}
    </Field>
  )
}

function typeLabel(row: Pick<ServiceItemRow, "consumable_type" | "is_child">) {
  return row.consumable_type === null
    ? "—"
    : consumableTypeLabel(row.consumable_type, row.is_child)
}

function serviceItemOption(item: ServiceItemOption) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="truncate">
        <span className="font-medium">{item.code}</span> · {item.name}
      </span>
      <span className="text-xs text-muted-foreground">{typeLabel(item)}</span>
    </div>
  )
}

/**
 * Vacuette & Needle (legacy "Default Service" tab), set per exam: the service items on the left,
 * the other settings and the buttons on the right (stacked on a narrow screen).
 *
 * - Collect Vacutainer / Needle Individually: ticked, the exam takes its own tube or needle;
 *   unticked, it shares them with the bill's exams drawn at the same collection time (a tube
 *   with those of the same department, tube and sample type).
 * - Number of Collection Time: how many times its sample is collected. Sample Collections may use
 *   sequences 1 to this number; without them the exam is drawn at each of them. Empty: nothing
 *   is collected, so the exam adds no tube or needle and Lab leaves it out.
 * - Service items: the tubes and needles it is collected with, found by code or name. One LAB No
 *   per active tube at each collection time; no active tube: the patient brings the sample
 *   (tissue, fluid) and only its LAB No label is stuck on it. No active needle: none is drawn. An
 *   infant gets the listed child needle, else the adult one. The row menu deactivates, activates
 *   or removes an item; saving replaces the list.
 *
 * A panel is collected as its sample collections, with their exams' tubes and needles; its own
 * individual flags still apply to each of them.
 */
export function VacuetteTab({
  settings,
  canUpdate,
}: {
  settings: TestItemSettings
  canUpdate: boolean
}) {
  const form = useForm<VacuetteValues>({
    resolver: zodResolver(vacuetteSchema),
    defaultValues: vacuetteValues(settings),
  })
  const rows = useFieldArray({ control: form.control, name: "service_items" })
  const update = useUpdateVacuette()
  const [text, setText] = useState("")
  const [search, setSearch] = useState("")
  const options = useServiceItemOptions(search)
  const listedIds = new Set(rows.fields.map((row) => row.service_item_id))
  const full = rows.fields.length >= MAX_SERVICE_ITEMS

  function pick(item: ServiceItemOption) {
    setText("")
    setSearch("")
    rows.append(
      {
        service_item_id: item.id,
        code: item.code,
        name: item.name,
        consumable_type: item.consumable_type,
        is_child: item.is_child,
        item_is_active: item.is_active,
        is_active: true,
      },
      { shouldFocus: false }
    )
  }

  function onSubmit(values: VacuetteValues) {
    update.mutate(
      { id: settings.id, values },
      {
        onSuccess: (saved) => {
          form.reset(vacuetteValues(saved))
          toast.success(`${saved.code}: Vacuette & Needle saved`)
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
        {settings.is_panel ? (
          <Alert>
            <AlertDescription>
              This exam is a panel: it is collected as its sample collections,
              with their exams&apos; tubes and needles, so the service items
              here are not used. Its individual flags still apply to each sample
              collection.
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
          <Card>
            <CardHeader>
              <CardTitle>Service Items</CardTitle>
              <CardDescription>
                The tubes and needles the exam is collected with. One LAB No per
                active tube at each collection time; with no tube, the patient
                brings the sample and only its LAB No label is stuck on it. An
                infant gets the child needle when one is listed. Not used when
                Number of Collection Time is empty.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {canUpdate ? (
                <Field className="w-full max-w-sm">
                  <FieldLabel htmlFor="add_service_item" className="sr-only">
                    Add tube or needle
                  </FieldLabel>
                  <AutocompleteInput
                    id="add_service_item"
                    placeholder="Add tube or needle: code or name, then Enter"
                    disabled={full}
                    value={text}
                    onValueChange={setText}
                    onSearch={(term) =>
                      term === search ? void options.refetch() : setSearch(term)
                    }
                    items={options.data}
                    loading={options.isFetching && !options.data}
                    error={options.isError}
                    getKey={(option) => String(option.id)}
                    isItemDisabled={(option) => listedIds.has(option.id)}
                    renderItem={serviceItemOption}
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
                      <TableHead className="w-36">Service Item No</TableHead>
                      <TableHead>Service Item Name</TableHead>
                      <TableHead className="w-52">Type</TableHead>
                      <TableHead className="w-28">Status</TableHead>
                      {canUpdate ? (
                        <TableHead className="w-12">
                          <span className="sr-only">Actions</span>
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
                          No tube or needle: the patient brings the sample, and
                          it gets a LAB No of its own.
                        </TableCell>
                      </TableRow>
                    ) : null}
                    {rows.fields.map((row, index) => (
                      <TableRow
                        key={row.id}
                        className={row.is_active ? undefined : "opacity-60"}
                      >
                        <TableCell className="text-muted-foreground tabular-nums">
                          {index + 1}
                        </TableCell>
                        <TableCell className="font-medium">
                          {row.code}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <span className="flex items-center gap-2">
                              {row.name}
                              {row.item_is_active ? null : (
                                <Badge variant="destructive">
                                  Inactive in catalog
                                </Badge>
                              )}
                            </span>
                            <FieldError
                              errors={[
                                form.getFieldState(
                                  `service_items.${index}.service_item_id`,
                                  form.formState
                                ).error,
                              ]}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {typeLabel(row)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={row.is_active ? "default" : "outline"}
                          >
                            {row.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        {canUpdate ? (
                          <TableCell className="text-right">
                            <RowActions label={row.name}>
                              <DropdownMenuItem
                                onSelect={() =>
                                  rows.update(index, {
                                    ...form.getValues(`service_items.${index}`),
                                    is_active: !row.is_active,
                                  })
                                }
                              >
                                {row.is_active ? (
                                  <CircleOffIcon />
                                ) : (
                                  <CircleCheckIcon />
                                )}
                                {row.is_active ? "Deactivate" : "Activate"}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => rows.remove(index)}
                              >
                                <XIcon />
                                Remove
                              </DropdownMenuItem>
                            </RowActions>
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
                    form.getFieldState("service_items", form.formState).error
                  ),
                ]}
              />
            </CardContent>
          </Card>

          <div className="flex flex-col gap-4">
            <SettingsSection
              title="Vacuette & Needle"
              description="If the exam needs its sample collected individually, tick the vacutainer and needle flags; otherwise it shares them with the bill's other exams at the same collection time. Number of Collection Time is how many times its sample is collected; left empty, nothing is collected."
              stacked
            >
              <CheckboxControl
                name="collect_individually"
                label="Collect Vacutainer Individually"
                disabled={!canUpdate}
              />
              <CheckboxControl
                name="collect_needle_individually"
                label="Collect Needle Individually"
                disabled={!canUpdate}
              />
              <NumberControl
                name="collection_times"
                label="Number of Collection Time"
                max={MAX_SEQUENCE}
                description="Sample Collections may use sequences 1 to this number. Empty: nothing is collected, so the bill gets no tube or needle and Lab leaves the exam out."
                disabled={!canUpdate}
                className="max-w-48"
              />
              <VacuettePreview settings={settings} />
            </SettingsSection>
            {canUpdate ? (
              <SettingsButtons
                pending={update.isPending}
                dirty={form.formState.isDirty}
                onDiscard={() => form.reset(vacuetteValues(settings))}
              />
            ) : null}
          </div>
        </div>
      </Form>
    </FormProvider>
  )
}
