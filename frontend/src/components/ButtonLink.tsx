import type { ReactNode } from "react";

export function ButtonLink({
  href,
  variant = "primary",
  children,
  className = "",
}: {
  href: string;
  variant?: "primary" | "secondary";
  children: ReactNode;
  className?: string;
}) {
  const styles =
    variant === "primary"
      ? "bg-primary text-white hover:bg-[#5b21b6]"
      : "border border-ink/10 bg-white text-ink hover:border-ink/25 hover:bg-white";

  return (
    <a
      href={href}
      className={`inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-medium tracking-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-5 ${styles} ${className}`}
    >
      {children}
    </a>
  );
}
