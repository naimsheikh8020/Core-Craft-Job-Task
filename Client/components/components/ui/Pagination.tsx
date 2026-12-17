// Pagination.tsx
export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="pagination">
      <button className="button quiet small-button" disabled={page <= 1} onClick={() => onChange(page - 1)} type="button">← Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="button quiet small-button" disabled={page >= pages} onClick={() => onChange(page + 1)} type="button">Next →</button>
    </div>
  );
}