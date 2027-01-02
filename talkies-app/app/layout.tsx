import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { NavLinks } from "@/components/NavLinks";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://talkies.asmgkr.com"),
  title: { default: "Talkies — every film deserves the right screen", template: "%s · Talkies" },
  description:
    "A cinema log and hall guide from Hyderabad: screens drawn to scale, picture and sound kept apart, and every visit marked confirmed or claimed.",
};

export const viewport: Viewport = {
  themeColor: "#08090b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <header className="site-header">
          <div className="wrap">
            <Link className="brand" href="/">
              Talk<span>ies</span>
            </Link>
            <NavLinks />
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <div className="wrap">
            <p>
              Talkies is Abhishek Simgekar&rsquo;s cinema log and a hall guide for Hyderabad. Every film deserves the
              right screen. Bigger isn&rsquo;t always better.
            </p>
            <p>
              Hall sizes come from published sources and are never averaged. A hall with no published width says so.{" "}
              <Link href="/how-it-works">How this works</Link>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
