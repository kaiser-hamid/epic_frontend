import { redirect } from "next/navigation"

import { marketingList } from "@/modules/shared/billing/discount-references/lists"

/** Each list has its own page now; old links (`?list=labs`) land on theirs, others on the first. */
export default async function MarketingPage({
  searchParams,
}: PageProps<"/config/marketing">) {
  const { list } = await searchParams
  redirect(
    `/config/marketing/${marketingList(typeof list === "string" ? list : null).slug}`
  )
}
