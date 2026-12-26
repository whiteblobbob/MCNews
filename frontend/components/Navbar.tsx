"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home", isActive: (pathname: string) => pathname === "/" },
  {
    href: "/news",
    label: "News",
    isActive: (pathname: string) =>
      pathname.startsWith("/news") || pathname.startsWith("/article"),
  },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="navbar">
      <Link href="/" className="navbar__brand">
        <Image src="/images/logo.png" alt="Logo" width={32} height={32} />
        <b>MINESEARCH</b>
      </Link>
      <nav className="navbar__links" aria-label="Main">
        {LINKS.map(({ href, label, isActive }) => (
          <Link
            key={href}
            href={href}
            className={isActive(pathname) ? "nav-link nav-link--active" : "nav-link"}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
