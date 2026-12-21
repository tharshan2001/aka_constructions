export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="grid gap-1">
        {/* Keyboard and screen reader focus lands here after each page change. */}
        <h1 id="page-title" tabIndex={-1} className="font-display text-2xl font-bold tracking-tight outline-none">
          {title}
        </h1>
        {description && <p className="max-w-prose text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}
