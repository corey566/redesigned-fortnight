import Link from "next/link";
import { docsNavigation } from "@/lib/docs";

export function DocsSidebar() {
  return (
    <aside className="docs-sidebar" aria-label="Documentation navigation">
      {docsNavigation.map((group) => (
        <div className="docs-group" key={group.category}>
          <strong>{group.category}</strong>
          {group.pages.map((page) => (
            <Link href={`/docs/${page.slug}`} key={page.slug}>
              {page.title}
            </Link>
          ))}
        </div>
      ))}
    </aside>
  );
}
