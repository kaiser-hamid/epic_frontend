import Image from "next/image"

import { cn } from "@/lib/utils"
import logo from "@/public/assets/images/default/epic_logo.png"
import mark from "@/public/assets/images/default/epic_mark.png"

/** All white, for the dark sidebar: the logo's own colors cannot be read on it. */
const whiteClasses = "brightness-0 invert"

/** Full "Epic Health Care" wordmark. Size it by height (`h-8`); width follows. `onSidebar` draws it all white. */
export function Logo({
  className,
  onSidebar = false,
}: {
  className?: string
  onSidebar?: boolean
}) {
  return (
    <Image
      src={logo}
      alt="Epic Health Care"
      priority
      className={cn("h-8 w-auto", onSidebar && whiteClasses, className)}
    />
  )
}

/** Square "E" mark for tight spots (collapsed sidebar). Decorative next to a text label. */
export function LogoMark({
  className,
  onSidebar = false,
}: {
  className?: string
  onSidebar?: boolean
}) {
  return (
    <Image
      src={mark}
      alt=""
      aria-hidden
      priority
      className={cn("size-8", onSidebar && whiteClasses, className)}
    />
  )
}
