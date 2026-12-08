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
      <nav className="liquid-glass absolute left-1/2 hidden -translate-x-1/2 rounded-[28px] px-10 py-4 xl:block">
        <ul className="flex items-center gap-9">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="font-display text-[13px] tracking-wider text-cream/85 transition-colors hover:text-neon">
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
