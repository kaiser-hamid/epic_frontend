import { cn } from "@/lib/utils"

/**
 * Full-screen loader for page-level waits (session check, app shell). Content
 * inside a page uses `Skeleton`; buttons use `Spinner`. Same background as the
 * app body, so the page appears on it without a color change.
 *
 * Inlined from `public/assets/images/default/epic_loader.svg` so it paints with
 * the HTML (no image request) and loops. Animation lives in `globals.css`.
 */
export function PageLoader({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        "flex min-h-svh w-full items-center justify-center bg-canvas dark:bg-background",
        className
      )}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        // Artwork spans x 33–306, y 21–158; the padding leaves room for the leaf's grow animation.
        viewBox="26 14 288 152"
        aria-hidden
        className="h-auto w-20 sm:w-24"
      >
        <path
          className="epic-loader-letter [animation-delay:0ms]"
          fill="#e73331"
          d="m108.61 156.8q-31.74 0.02-53.71-19.33-22-19.38-22-48.13 0-28.99 21.92-48.23 21.89-19.27 53.79-19.26v21.19q-19.62-0.02-33.82 9.54-14.19 9.52-18.76 26.69h52.58v20.56h-52.58q4.23 16.84 18.76 26.64 14.52 9.79 33.82 9.78z"
        />
        <path
          className="epic-loader-letter [animation-delay:100ms]"
          fill="#087a48"
          d="m166.29 85.23q-15.42-5.37-41.24-5.36v77.33h19.39v-21.92q17.04-0.51 29.41-8.46 12.36-7.95 12.36-18.91c0-10.42-6.65-18.01-19.92-22.68zm-5.92 32.86q-6.77 4.22-15.93 4.61v-29.27c6.1 0.27 11.43 1.77 15.93 4.54q6.77 4.17 6.78 10.04-0.01 5.86-6.78 10.08z"
        />
        <path
          className="epic-loader-letter [animation-delay:200ms]"
          fill="#087a48"
          d="m212.33 157.08h-15.56v-77.73h15.56z"
        />
        <path
          className="epic-loader-letter [animation-delay:300ms]"
          fill="#e73331"
          d="m306.21 147.74q-14.07 9.93-31.3 9.93-19.26 0.01-33.16-11.57-13.92-11.56-13.92-27.48 0.01-16.04 13.82-27.62 13.79-11.55 33.26-11.55 17.56 0.01 31.3 10.29v19.7q-6.08-8.74-12.48-12.91-8-5.19-18.8-5.18c-9.02 0-16.74 2.7-23.2 8.07q-9.67 8.1-9.68 19.13c0 7.54 3.22 13.96 9.64 19.33q9.61 8.02 23.24 8.03 11.12 0.01 18.89-5.03 6.19-4.14 12.39-13.07z"
        />
        <path
          className="epic-loader-leaf [animation-delay:500ms]"
          fill="#8bc540"
          d="m202.63 64.47c-1.42-13.99-15.06-26.18-29.72-29.85-10.35-3.03-35.41-0.73-20.73 11.38 6.07 5.3 26.6 5.21 36.96 8.25 5.48 1.6 10.89 4.89 13.49 10.22z"
        />
        <path
          className="epic-loader-leaf [animation-delay:500ms]"
          fill="#8bc540"
          d="m203.53 67.35c0-4.95 2.86-16.02 4.23-21.42 3.42-13.34 11.75-25.36 18.56-24.25 0 0 7.21 1.77 2.43 15.84-2.35 6.96-12.73 11.3-19.54 17.59-5.01 4.6-4.95 9.12-3.11 13.35 0.4 0.92 0.5 1.75-0.04 2.54 0 0-2.53 1.97-2.53-3.65z"
        />
      </svg>
    </div>
  )
}
