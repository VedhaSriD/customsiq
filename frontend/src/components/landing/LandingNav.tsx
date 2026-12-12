import Link from 'next/link';

export function LandingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-sand-200 bg-sand-50/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-flare"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-md bg-flare font-serif text-lg font-bold text-sand-50"
          >
            C
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-serif text-lg font-bold tracking-tight text-espresso">
              CustomsIQ
            </span>
            <span className="text-[11px] font-medium text-espresso-700">
              HS Decision Support
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-7 text-sm font-medium text-espresso-700 md:flex"
        >
          <a
            href="#how-it-works"
            className="rounded px-1 py-0.5 transition-colors hover:text-espresso focus:outline-none focus-visible:ring-2 focus-visible:ring-flare"
          >
            How it works
          </a>
          <a
            href="#features"
            className="rounded px-1 py-0.5 transition-colors hover:text-espresso focus:outline-none focus-visible:ring-2 focus-visible:ring-flare"
          >
            Features
          </a>
          <a
            href="#faq"
            className="rounded px-1 py-0.5 transition-colors hover:text-espresso focus:outline-none focus-visible:ring-2 focus-visible:ring-flare"
          >
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-md bg-espresso px-4 py-2 text-sm font-semibold text-sand-50 transition-colors hover:bg-espresso-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-flare focus-visible:ring-offset-2 focus-visible:ring-offset-sand-50"
          >
            Open dashboard
          </Link>
        </div>
      </div>
    </header>
  );
}
