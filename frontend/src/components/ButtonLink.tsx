import type { ReactNode } from "react";
import { Link } from "react-router";

type ButtonLinkProps = {
  variant?: "primary" | "secondary";
  children: ReactNode;
  className?: string;
} & ({ href: string; to?: undefined } | { to: string; href?: undefined });

export function ButtonLink({ variant = "primary", children, className = "", ...target }: ButtonLinkProps) {
  const styles =
    variant === "primary"
      ? "bg-primary text-white hover:bg-[#5b21b6]"
      : "border border-ink/10 bg-white text-ink hover:border-ink/25 hover:bg-white";
  const classNames = `inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-medium tracking-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-5 ${styles} ${className}`;

  if ("to" in target && target.to) {
    return (
      <Link to={target.to} className={classNames}>
        {children}
      </Link>
    );
  }

  return (
    <a href={target.href} className={classNames}>
      {children}
    </a>
  );
}
