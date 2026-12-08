import Link from "next/link";
import { PlanSwitch } from "./PlanSwitch";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/demo", label: "Watch a demo" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/runs", label: "Past runs" },
];

export function Nav() {
  return (
    <header className="relative z-30 mx-auto flex w-full max-w-[1600px] items-center justify-between gap-6 px-5 pt-6 sm:px-8 lg:px-12">
      <Link href="/" className="font-display text-xl tracking-wide">
        Launch<span className="text-neon">Lab</span>
      </Link>
      <nav className="absolute left-1/2 hidden -translate-x-1/2 xl:block">
        <ul className="flex items-center gap-8">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="text-[14px] text-cream-2 transition-colors hover:text-cream">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <PlanSwitch />
    </header>
  );
}
