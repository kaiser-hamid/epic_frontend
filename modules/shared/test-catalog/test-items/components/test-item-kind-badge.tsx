import { Badge } from "@/components/ui/badge"
import {
  testItemKindLabels,
  type TestItemKind,
} from "@/modules/shared/test-catalog/enums"

const kindClassNames: Record<TestItemKind, string> = {
  exam: "bg-[#0984e3] text-white",
  consumable: "bg-[#ffeaa7] text-[#2d3436]",
  urgent_delivery: "bg-[#ff7675] text-[#2d3436]",
  service: "bg-[#00cec9] text-[#2d3436]",
}

/** A test item's kind (shown to users as its "Type"), one colour per kind. */
export function TestItemKindBadge({ kind }: { kind: TestItemKind }) {
  return (
    <Badge variant="secondary" className={kindClassNames[kind]}>
      {testItemKindLabels[kind]}
    </Badge>
  )
}
