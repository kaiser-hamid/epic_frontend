import { redirect } from "next/navigation"

import { checkupCompanyListHref } from "@/modules/shared/billing/corporate-checkups/routes"

/** A company has no page of its own (its details open in a popup on the list): the breadcrumb's link lands there. */
export default function CorporateCheckupCompanyPage() {
  redirect(checkupCompanyListHref)
}
