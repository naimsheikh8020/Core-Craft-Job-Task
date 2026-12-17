// Metric.tsx
import { Card } from "./Card";
export function Metric({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card className="metric">
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
      {hint && <span className="muted small">{hint}</span>}
    </Card>
  );
}