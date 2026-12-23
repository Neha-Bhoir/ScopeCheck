"use client";

import { useState } from "react";
import { Copy } from "lucide-react";

export function CopyEmail({email}:{email:string}) {
  const [message,setMessage] = useState("Copy email");
  return <button aria-live="polite" onClick={async()=>{
    try { await navigator.clipboard.writeText(email); setMessage("Copied"); }
    catch { setMessage("Select the address to copy it manually"); }
  }}><Copy size={16}/>{message}</button>;
}
