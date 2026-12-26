import Link from "next/link";
import { ArrowUpRight, SquareCheck } from "lucide-react";
import { DemoButton } from "./account-controls";

export const source = "https://github.com/Neha-Bhoir/ScopeCheck";

export function PublicHeader() {
  return <header className="sc-header">
    <Link href="/" className="sc-logo"><SquareCheck />ScopeCheck</Link>
    <nav aria-label="Main"><Link href="/#workflow">Workflow</Link><Link href="/#pricing">Pricing</Link><Link href="/contact">Contact</Link></nav>
    <div className="sc-nav-actions"><Link prefetch={true} href="/login">Sign in</Link><DemoButton label="Try free demo account" /></div>
    <details><summary>Menu</summary><nav aria-label="Mobile"><Link href="/#workflow">Workflow</Link><Link href="/#pricing">Pricing</Link><Link href="/contact">Contact</Link><Link prefetch={true} href="/login">Sign in</Link></nav></details>
  </header>;
}

export function PublicFooter() {
  return <footer className="sc-footer"><Link className="sc-logo" href="/"><SquareCheck />ScopeCheck</Link>
    <nav aria-label="Footer"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms &amp; Conditions</Link><Link href="/contact">Contact us</Link><Link href="/admin">Admin portal</Link><a href={source}>GitHub <ArrowUpRight size={15}/></a></nav>
  </footer>;
}

export function InfoPage({title, children}: {title:string; children:React.ReactNode}) {
  return <div className="sc-site"><PublicHeader/><main className="sc-info"><h1>{title}</h1>{children}</main><PublicFooter/></div>;
}
