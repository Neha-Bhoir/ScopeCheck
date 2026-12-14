import { LockKeyhole } from "lucide-react";
import { proPrice } from "../lib/access";

export function ProLock({ label }: { label: string }) {
  return <span className="pro-feature-lock">
    {label}
    <span><LockKeyhole size={12} aria-hidden="true" /> Pro · {proPrice}</span>
  </span>;
}
