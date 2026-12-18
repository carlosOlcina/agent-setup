import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: {
    default: "Olcina-IA Documentation",
    template: "%s | Olcina-IA Documentation",
  },
  description:
    "Installation, configuration and MCP documentation for the Olcina-IA SDD harness.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <header className="site-header">
          <nav aria-label="Main navigation">
            <Link href="/" className="brand">
              <span className="brand-mark" aria-hidden="true">
                O
              </span>{" "}
              Olcina-IA <span className="brand-divider">/ docs</span>
            </Link>
            <div className="header-links">
              <Link href="/guides/getting-started">Guides</Link>
              <Link href="/#connect">MCP</Link>
            </div>
          </nav>
        </header>
        {children}
        <footer className="site-footer">
          Olcina-IA <span>Spec Driven Development</span>
        </footer>
      </body>
    </html>
  );
}
