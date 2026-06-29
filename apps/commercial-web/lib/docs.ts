import rawDocs from "../content/docs.json";

export interface DocSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  steps?: string[];
  code?: string;
  callout?: string;
  image?: string;
}

export interface DocPage {
  category: string;
  slug: string;
  title: string;
  summary: string;
  appLink?: string;
  sections: DocSection[];
}

export const docs = rawDocs as DocPage[];

export const docsBySlug = new Map(docs.map((page) => [page.slug, page]));

export const docsNavigation = Array.from(
  docs.reduce((map, page) => {
    const existing = map.get(page.category) ?? [];
    existing.push(page);
    map.set(page.category, existing);
    return map;
  }, new Map<string, DocPage[]>()),
).map(([category, pages]) => ({ category, pages }));

export function findDoc(slugParts: string[]): DocPage | undefined {
  return docsBySlug.get(slugParts.join("/"));
}
