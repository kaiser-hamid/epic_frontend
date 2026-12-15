/**
 * New Bill Entry's patient type, discount (and what the discount needs), delivery date, payment
 * method and remarks: two label + input pairs a row, every column a fixed width, so a field that
 * appears or goes (the discount's Code / Name, Discount (Amt) / (%)) moves nothing else. An input is
 * wide enough for Delivery date's date and time side by side.
 */
export const billOptionsGridClass =
  "grid grid-cols-[8rem_19rem_8rem_19rem] items-start gap-x-2 gap-y-1.5"

/**
 * One field of that grid: its label right-aligned against its input. A long label
 * wraps to two lines within the 28px row rather than widening its column.
 * Add `col-span-4` to the field to run its input to the end of the row.
 */
export const billOptionsLayout = {
  field: "col-span-2 grid grid-cols-subgrid items-center gap-x-1 gap-y-0.5",
  label: "h-7 justify-self-end justify-end text-right leading-3.5 text-balance",
  body: "col-start-2 col-end-[-1] min-w-0 *:w-full",
}

/** A full row of that grid, starting on a new line, for fields that belong together. */
export const billOptionsRowClass =
  "col-span-4 grid grid-cols-subgrid items-start gap-y-1.5"

/**
 * The row under the patient type and discount, for what they need: kept even when empty, so
 * choosing a discount that needs more fields does not push the form down.
 */
export const billOptionsDependentRowClass = `${billOptionsRowClass} min-h-7`
