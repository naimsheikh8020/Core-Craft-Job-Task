
// DateChip.tsx
"use client";
import { useEffect, useState } from "react";
export function DateChip() {
  const [label, setLabel] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      setLabel(new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }));
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  return <span className="date-chip">{label}</span>;
}