/** Page title row, same shape as the Ebee admin: title and short description on the left, actions on the right. Never scrolls away. */
export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-4">
      <div className="min-w-0">
        {/* Keyboard and screen reader focus lands here after each page change. */}
        <h1 id="page-title" tabIndex={-1} className="text-lg font-semibold outline-none">
          {title}
        </h1>
        {description && <p className="max-w-prose text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}

/**
 * The page frame used by every dashboard page, copied from the Ebee admin list pages:
 * a fixed header, an optional fixed toolbar, a body that scrolls (`flex-1 min-h-0 overflow-y-auto`)
 * and an optional footer pinned underneath (pager or save bar) that stays in view.
 * Pass `scroll={false}` when the body manages its own scrolling.
 */
export function PageFrame({
  title,
  description,
  actions,
  toolbar,
  footer,
  scroll = true,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  toolbar?: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader title={title} description={description}>
        {actions}
      </PageHeader>
      {toolbar && <div className="shrink-0 pb-4">{toolbar}</div>}
      <div id={scroll ? "page-scroll" : undefined} className={scroll ? "min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4" : "flex min-h-0 flex-1 flex-col"}>
        {children}
      </div>
      {footer && <div className="shrink-0 border-t bg-background py-3">{footer}</div>}
    </div>
  );
}
