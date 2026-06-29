import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const docsFile = new URL("../apps/commercial-web/content/docs.json", import.meta.url);
const docs = JSON.parse(await readFile(docsFile, "utf8"));
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const slugs = new Set();

for (const [index, page] of docs.entries()) {
  const prefix = `docs[${index}]`;
  if (!page.slug || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(page.slug)) {
    errors.push(`${prefix}: invalid slug`);
  }
  if (slugs.has(page.slug)) errors.push(`${prefix}: duplicate slug ${page.slug}`);
  slugs.add(page.slug);
  if (!page.title?.trim()) errors.push(`${prefix}: title is empty`);
  if (!page.summary?.trim()) errors.push(`${prefix}: summary is empty`);
  if (!Array.isArray(page.sections) || page.sections.length === 0) {
    errors.push(`${prefix}: no sections`);
  }
  for (const [sectionIndex, section] of (page.sections ?? []).entries()) {
    const sp = `${prefix}.sections[${sectionIndex}]`;
    if (!section.heading?.trim()) errors.push(`${sp}: heading is empty`);
    const hasBody = ["paragraphs", "bullets", "steps"].some(
      (key) => Array.isArray(section[key]) && section[key].some((item) => String(item).trim()),
    ) || Boolean(section.code?.trim()) || Boolean(section.callout?.trim());
    if (!hasBody) errors.push(`${sp}: section has no content`);
    if (section.image) {
      if (!section.image.startsWith("/")) {
        errors.push(`${sp}: image must be an absolute public path`);
      } else {
        const imagePath = path.join(
          rootDir,
          "apps/commercial-web/public",
          section.image.slice(1),
        );
        try {
          await access(imagePath);
        } catch {
          errors.push(`${sp}: image does not exist: ${section.image}`);
        }
      }
    }
  }
  if (page.appLink && !page.appLink.startsWith("/app")) {
    errors.push(`${prefix}: appLink must start with /app`);
  }
}

if (!docs.some((page) => page.slug === "getting-started/overview")) {
  errors.push("missing getting-started/overview");
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Validated ${docs.length} documentation pages with no empty sections or duplicate slugs.`);
