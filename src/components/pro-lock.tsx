import { LockKeyhole } from "lucide-react";

export function ProLock({ label }: { label: string }) {
  return <span className="pro-feature-lock">
    {label}
    <span><LockKeyhole size={12} aria-hidden="true" /> Pro</span>
  </span>;
}
