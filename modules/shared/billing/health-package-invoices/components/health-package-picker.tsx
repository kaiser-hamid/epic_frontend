"use client"

import { CheckIcon, ChevronsUpDownIcon } from "lucide-react"
import { useState } from "react"

import { Money } from "@/components/money"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import {
  healthPackageGenderLabels,
  type HealthPackage,
} from "@/modules/shared/billing/health-packages/types"

/**
 * Picks a package by name from those offered (already narrowed to the patient's gender). A
 * package that can't be billed today is listed but can't be picked. Closed, ArrowDown opens it;
 * open, Enter picks.
 */
export function HealthPackagePicker({
  id,
  packages,
  value,
  onChange,
  onBlur,
  loading = false,
  invalid,
  disabled,
}: {
  id?: string
  packages: readonly HealthPackage[]
  value: number | undefined
  onChange: (pkg: HealthPackage) => void
  onBlur?: () => void
  loading?: boolean
  invalid?: boolean
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const selected = packages.find((pkg) => pkg.id === value)

  return (
    <Popover
      modal
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          onBlur?.()
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          disabled={disabled}
          className={cn(
            "h-7 w-full justify-between font-normal",
            !selected && "text-muted-foreground"
          )}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault()
              setOpen(true)
            }
          }}
        >
          <span className="truncate">
            {selected?.name ?? (loading ? "Loading…" : "Select the package")}
          </span>
          <ChevronsUpDownIcon data-icon="inline-end" className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-72 p-0"
      >
        <Command>
          <CommandInput placeholder="Search package…" />
          <CommandList>
            <CommandEmpty>
              {loading ? "Loading…" : "No package for this patient."}
            </CommandEmpty>
            <CommandGroup>
              {packages.map((pkg) => (
                <CommandItem
                  key={pkg.id}
                  value={String(pkg.id)}
                  keywords={[pkg.name]}
                  disabled={!pkg.is_billable}
                  onSelect={() => {
                    onChange(pkg)
                    setOpen(false)
                  }}
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{pkg.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {healthPackageGenderLabels[pkg.gender]} ·{" "}
                      {pkg.delivery_hours} h ·{" "}
                      <Money paisa={pkg.package_price} />
                    </span>
                  </div>
                  {pkg.is_billable ? (
                    <CheckIcon
                      className={cn(
                        "ml-auto",
                        value === pkg.id ? "opacity-100" : "opacity-0"
                      )}
                    />
                  ) : (
                    <Badge variant="destructive" className="ml-auto">
                      Not billable today
                    </Badge>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
