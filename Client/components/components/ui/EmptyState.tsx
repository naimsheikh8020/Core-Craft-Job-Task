// EmptyState.tsx
export function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">⌑</div>
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}