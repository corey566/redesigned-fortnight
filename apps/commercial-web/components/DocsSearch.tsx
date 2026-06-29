"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { docs } from "@/lib/docs";

export function DocsSearch({ compact = false }: { compact?: boolean }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    return docs
      .filter((page) =>
        `${page.title} ${page.summary} ${page.category}`
          .toLowerCase()
          .includes(normalized),
      )
      .slice(0, 8);
  }, [query]);

  if (compact) {
    return (
      <Link
        href="/docs"
        className="btn btn-secondary"
        aria-label="Search documentation"
        style={{ paddingInline: 14 }}
      >
        Docs
      </Link>
    );
  }

  return (
    <div className="search-box">
      <input
        aria-label="Search documentation"
        placeholder="Search documentation…"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        style={{
          width: "min(520px, 80vw)",
          padding: "13px 15px",
          border: "1px solid var(--line)",
          borderRadius: 13,
        }}
      />
      {open && query && (
        <div className="search-results">
          {matches.length ? (
            matches.map((page) => (
              <Link
                key={page.slug}
                className="search-result"
                href={`/docs/${page.slug}`}
                onClick={() => setOpen(false)}
              >
                <strong>{page.title}</strong>
                <small>{page.category} · {page.summary}</small>
              </Link>
            ))
          ) : (
            <div className="search-result">
              <strong>No documentation matched</strong>
              <small>Try a feature, error message, or setup task.</small>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
