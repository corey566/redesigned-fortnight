import { notFound } from "next/navigation";
import { DocArticle } from "@/components/DocArticle";
import { docs, findDoc } from "@/lib/docs";

export function generateStaticParams() {
  return docs.map((page) => ({ slug: page.slug.split("/") }));
}

export default async function DocumentationPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const page = findDoc(slug);
  if (!page) notFound();
  return <DocArticle page={page} />;
}
