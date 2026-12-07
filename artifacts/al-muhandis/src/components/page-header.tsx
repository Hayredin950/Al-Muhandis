import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared page masthead. One place for the eyebrow / title / description /
 * action rhythm so pages do not each invent their own spacing and weight.
 * `data-testid="page-header"` is used by the Task F checks.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  icon,
  actions,
  children,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header
      data-testid="page-header"
      className={cn(
        "border-b border-border bg-gradient-to-b from-card/70 to-background",
        className,
      )}
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 md:py-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            {eyebrow && <p className="text-eyebrow mb-1.5">{eyebrow}</p>}
            <div className="flex items-center gap-2.5">
              {icon && (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                  {icon}
                </span>
              )}
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                {title}
              </h1>
            </div>
            {description && (
              <div className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {description}
              </div>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
        {children && <div className="mt-4">{children}</div>}
      </div>
    </header>
  );
}
