import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required');

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const docs = [
  ['getting-started', 'Getting Started', 'Setup', 1, `# Getting Started

1. Bootstrap the owner account with the one-time installer token.
2. Create or open a workspace.
3. Start onboarding and run system discovery.
4. Register the main site and map its Strapi blog fields.
5. Test the built-in local AI or a connected provider.
6. Add important search and content competitors.
7. Connect Search Console, Analytics, Bing and Cloudflare where useful.
8. Choose an automation and approval policy.
9. Run Initial Analysis.
10. Review opportunities before enabling broader automation.`],
  ['onboarding', 'First-Run Onboarding', 'Setup', 2, `# First-Run Onboarding

The setup guide is resumable. It checks the main site, CMS mapping, AI provider, competitors, measurement integrations, infrastructure and automation policy. Initial Analysis runs Strapi synchronization, a main-site crawl, competitor crawls, opportunity analysis and semantic indexing as one tracked job.`],
  ['ai-agent', 'AI Agent and Commands', 'AI', 3, `# AI Agent

The assistant uses typed workspace tools rather than unrestricted database or server access. It can explain performance, search semantic memory, queue analysis, prepare content and media, plan sites and operate approved deployments. Every mutation passes through workspace policy, approvals and the global emergency pause.`],
  ['semantic-memory', 'Semantic Workspace Memory', 'AI', 4, `# Semantic Memory

Content, crawl pages, competitor evidence, opportunities and Help pages can be embedded in PostgreSQL with pgvector. Changed documents are re-indexed by hash. When embeddings are unavailable, the system uses PostgreSQL lexical search so Help and evidence retrieval continue working.`],
  ['strapi', 'Strapi Integration', 'Integrations', 5, `# Strapi Integration

Map application fields to the matching Strapi content type. Dedicated API tokens are encrypted at rest and never returned by the API. The connector supports synchronization, creation, updates, media upload and configurable publishing. Publishing requires a passed grounded quality report.`],
  ['google-integrations', 'Google Search Console and Analytics', 'Integrations', 6, `# Google Integrations

Configure a Google OAuth web application, connect owned Search Console and Analytics properties, then map each property to an application site. The application can import search and engagement metrics, submit sitemaps, inspect URLs and complete DNS-assisted ownership verification when the connected DNS provider permits it.`],
  ['cloudflare-indexing', 'Cloudflare, Bing and IndexNow', 'Integrations', 7, `# Infrastructure Integrations

Cloudflare supports scoped-token zone discovery, DNS records and selected HTTPS settings. Bing synchronization imports owned-site webmaster results. IndexNow sends changed-URL notifications for one host per submission; it does not guarantee indexing or ranking.`],
  ['content-refresh', 'Grounded Content Refresh', 'Content', 8, `# Grounded Content Refresh

A refresh combines the current article, open opportunities, Search Console signals and relevant competitor evidence. The AI creates a revision instead of silently overwriting content. Unsupported claims and research-required items must be resolved before the quality gate allows publication.`],
  ['media-branding', 'Media and Branding', 'Content', 9, `# Media and Branding

The application can search connected licensed providers or use a local ComfyUI service. Adopted assets store source, licence, attribution, dimensions and checksum. Brand kits create accessible colour tokens, deterministic SVG logos and favicons for approved site templates.`],
  ['domains-deployment', 'Domains and Site Deployment', 'Infrastructure', 10, `# Domains and Deployment

Site planning prefers improving the main site unless a distinct, independently useful audience justifies a subdomain or separate domain. Approved plans can create a site, brand kit, DNS record and signed deployment. Remote agents verify checksums, start Docker Compose, test container health and preserve rollback snapshots.`],
  ['remote-agents', 'Remote Server Agents', 'Infrastructure', 11, `# Remote Server Agents

Agents heartbeat to the control plane, pull signed allowlisted commands and report results. They never accept arbitrary shell commands. Keep agent credentials private and limit each agent to a managed root such as /opt/seo-sites.`],
  ['internal-links-verification', 'Internal Links and Verification', 'SEO', 12, `# Internal Links and Verification

Semantic link scans propose relevant destination pages, anchor text and insertion locations. Applying a suggestion is separate from generating it. Rendered-page checks validate titles, descriptions, canonicals, headings, schema, images and links after publishing or deployment.`],
  ['experiments-learning', 'Experiments and Learning', 'Analytics', 13, `# Experiments and Learning

Experiments store a baseline, observation window and result. Outcomes are classified as winner, neutral, loser or inconclusive. Learning profiles adjust only bounded weights and never silently rewrite the core decision system.`],
  ['jobs-live-progress', 'Jobs and Live Progress', 'Operations', 14, `# Jobs and Live Progress

Long-running crawls, imports, AI tasks, semantic indexing, image generation and verification run in BullMQ. Every task also has a durable database record. The dashboard can subscribe to Server-Sent Events, cancel queued work and retry eligible failures.`],
  ['automation-policy', 'Automation and Approvals', 'Operations', 15, `# Automation and Approvals

Modes are Advisory, Approval, Controlled and Autonomous. High-impact actions remain governed separately. The workspace owner can pause all automated mutations immediately without disabling read-only reporting.`],
  ['interface-navigation', 'Interface and Navigation', 'Product', 16, `# Interface and Navigation

Use the left sidebar to move between the main site, competitors, opportunities, content, niche sites, research, automations, infrastructure, analytics, integrations, settings and Help. Use Ctrl or Command plus K for global navigation search and Ctrl or Command plus J for the AI agent. On mobile, open the sidebar from the top bar.`],
  ['themes-accessibility', 'Themes and Accessibility', 'Product', 17, `# Themes and Accessibility

Choose Light, Dark or System in Settings. SearchWeave uses the same semantic contrast, spacing and status language across themes. Tables scroll horizontally on small screens, forms preserve visible labels and destructive infrastructure actions require confirmation.`],
  ['daily-workflow', 'Recommended Daily Workflow', 'Product', 18, `# Recommended Daily Workflow

1. Open the Dashboard and check integration, server and automation health.
2. Review high-priority competitor and technical opportunities.
3. Inspect proposed content revisions and evidence.
4. Approve or reject pending agent actions.
5. Verify published pages and failed jobs.
6. Compare outcome metrics before allowing similar actions to scale.`],
  ['integration-operations', 'Managing Integrations', 'Integrations', 19, `# Managing Integrations

The Integrations screen connects and operates Search Console, Analytics, Cloudflare, Bing and IndexNow. Map each search or analytics property to the correct site before synchronizing. Use scoped credentials and reconnect an account whenever its permissions or token change.`],
  ['recovery-troubleshooting', 'Recovery and Troubleshooting', 'Operations', 20, `# Recovery and Troubleshooting

Run scripts/diagnose.sh to inspect service health, migrations, pgvector, models and recent redacted logs. Infrastructure deployments support snapshots and rollback. Keep off-server backups, verify DNS before public launch and use the emergency automation pause when unexpected mutations occur.`],
];

const templates = [
  ['knowledge-hub', 'Knowledge Hub', 'education'],
  ['editorial-magazine', 'Editorial Magazine', 'publisher'],
  ['product-guides', 'Product Guides', 'comparison'],
  ['local-resource', 'Local Resource', 'local'],
  ['documentation-portal', 'Documentation Portal', 'documentation'],
  ['minimal-blog', 'Minimal Blog', 'general'],
];

async function main() {
  for (const [slug, title, category, sortOrder, bodyMarkdown] of docs) {
    const existing = await prisma.documentationPage.findFirst({ where: { workspaceId: null, slug } });
    const data = { title, category, sortOrder, bodyMarkdown, published: true };
    if (existing) await prisma.documentationPage.update({ where: { id: existing.id }, data });
    else await prisma.documentationPage.create({ data: { slug, ...data } });
  }

  for (const [slug, name, category] of templates) {
    const existing = await prisma.siteTemplate.findFirst({
      where: { workspaceId: null, slug, version: '1.0.0' },
    });
    const data = {
      name,
      category,
      description: `Built-in ${name} Docker deployment template`,
      enabled: true,
      manifest: {
        source: `/templates/${slug}`,
        deployment: 'docker-compose',
        runtime: 'nginx-static',
        proxy: 'caddy-docker-proxy',
        supports: ['strapi', 'static-json'],
        healthPath: '/health',
        seo: { schema: true, sitemap: true, robots: true, responsive: true },
        branding: { logo: true, favicon: true, tokens: true },
      },
    };
    if (existing) await prisma.siteTemplate.update({ where: { id: existing.id }, data });
    else await prisma.siteTemplate.create({ data: { workspaceId: null, slug, version: '1.0.0', ...data } });
  }
}

main()
  .then(() => console.log('Seed completed'))
  .finally(() => prisma.$disconnect());
