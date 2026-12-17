"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useBatches } from "@/hooks/queries/useBatches";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/components/ui/Card";
import { Pagination } from "@/components/components/ui/Pagination";
import { EmptyState } from "@/components/components/ui/EmptyState";
import { BatchTable } from "@/components/components/batches/BatchTable";
import { BatchDetail } from "@/components/components/batches/BatchDetail";
import { BatchCreateForm } from "@/components/components/batches/BatchCreateForm";
import { batchesApi } from "@/lib/api/batches";
import { queryKeys } from "@/lib/query-keys";
import type { Batch } from "@/lib/types";

export default function BatchesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);

  const { data: batches, pages, isLoading, refetch } = useBatches({
    page,
    search: search.trim(),
    status: statusFilter,
  });

  async function selectBatch(batch: Batch) {
    const full = await batchesApi.get(batch.id);
    setSelectedBatch(full);
  }

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["batches"] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ]);
  }

  if (!user) return null;

  return (
    <section className="view-stack">
      <div className="toolbar">
        <div className="search-box">
          <span>⌕</span>
          <input
            aria-label="Search batches"
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by batch name or code"
            value={search}
          />
        </div>
        <select
          aria-label="Filter batches by status"
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          value={statusFilter}
        >
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="ACTIVE">Active</option>
          <option value="COMPLETED">Completed</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <button className="button quiet" onClick={() => void refetch()} type="button">Refresh list</button>
      </div>

      {user.role === "ADMIN" && <BatchCreateForm onCreated={refreshAll} />}

      <div className="batch-layout">
        <Card className="table-card">
          <div className="section-heading">
            <div><p className="eyebrow">BATCH DIRECTORY</p><h3>{batches.length} batches</h3></div>
          </div>
          {isLoading ? (
            <p className="muted">Loading batches…</p>
          ) : batches.length === 0 ? (
            <EmptyState title="No batches found" detail="Create a batch or adjust your search filters." />
          ) : (
            <>
              <BatchTable batches={batches} onSelect={selectBatch} />
              <Pagination page={page} pages={pages} onChange={setPage} />
            </>
          )}
        </Card>

        {selectedBatch && (
          <BatchDetail
            batch={selectedBatch}
            role={user.role}
            onSaved={(updated) => { setSelectedBatch(updated); void refreshAll(); }}
            onDeleted={() => { setSelectedBatch(null); void refreshAll(); }}
            onClose={() => setSelectedBatch(null)}
          />
        )}
      </div>
    </section>
  );
}