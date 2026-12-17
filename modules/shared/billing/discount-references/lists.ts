import {
  corporateScopeLabels,
  directorShareholderKindLabels,
  specialDoctorWardKindLabels,
} from "@/modules/shared/billing/enums"

/**
 * The Marketing > Discount Beneficiaries lists, in menu order; each has its page at `/marketing/discount-beneficiaries/{slug}`. `slug` is the backend URL segment
 * (`/api/marketing/{slug}`, `DiscountReferenceType::slug()`); `kinds` is the label map of the
 * list's `kind` (required there), null when the list has none.
 */
export const marketingLists = [
  {
    slug: "corporates",
    label: "Corporates",
    noun: "corporate",
    kinds: null,
    scopes: corporateScopeLabels,
  },
  {
    slug: "labs",
    label: "Lab to Lab",
    noun: "lab",
    kinds: null,
    scopes: null,
  },
  {
    slug: "vendors",
    label: "EPIC Vendors",
    noun: "vendor",
    kinds: null,
    scopes: null,
  },
  {
    slug: "sister-concerns",
    label: "EPIC Sister Concerns",
    noun: "sister concern",
    kinds: null,
    scopes: null,
  },
  {
    slug: "director-shareholders",
    label: "Directors & Shareholders",
    noun: "director or shareholder",
    kinds: directorShareholderKindLabels,
    scopes: null,
  },
  {
    slug: "special-doctor-wards",
    label: "Special Doctors & Wards",
    noun: "special doctor or ward",
    kinds: specialDoctorWardKindLabels,
    scopes: null,
  },
] as const satisfies readonly {
  slug: string
  label: string
  noun: string
  kinds: Record<string, string> | null
  scopes: Record<string, string> | null
}[]

export type MarketingListSlug = (typeof marketingLists)[number]["slug"]

/** A list as the screens use it: its kinds as a plain value → label map. */
export type MarketingList = {
  slug: MarketingListSlug
  label: string
  noun: string
  kinds: Readonly<Record<string, string>> | null
  /** What the entry is engaged for (`CorporateScope`): only corporates, where it is required. */
  scopes: Readonly<Record<string, string>> | null
}

export const defaultMarketingList: MarketingList = marketingLists[0]

/** The list with this slug, or null for an unknown one (the list page answers 404). */
export function findMarketingList(slug: string | null): MarketingList | null {
  return marketingLists.find((list) => list.slug === slug) ?? null
}

/** The list with this slug; the first list for an unknown one (e.g. a hand-edited URL). */
export function marketingList(slug: string | null): MarketingList {
  return findMarketingList(slug) ?? defaultMarketingList
}
