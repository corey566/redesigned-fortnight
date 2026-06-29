# Phase 2 Integration Guide

All workspace endpoints require a bearer token and workspace membership unless explicitly described as an OAuth callback.

## Google OAuth

Configure a Google OAuth web application with this callback:

```text
https://YOUR_CONTROL_DOMAIN/api/v1/integrations/google/callback
```

Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `PUBLIC_BASE_URL`, `APP_UI_URL`, and `GOOGLE_REDIRECT_URI`.

Create an authorization URL:

```http
POST /api/v1/workspaces/{workspaceId}/integrations/google/authorize-url
Authorization: Bearer {jwt}
Content-Type: application/json

{
  "services": ["search_console", "analytics"],
  "returnUrl": "https://YOUR_CONTROL_DOMAIN/settings/integrations"
}
```

The return URL is restricted to the configured UI origin to prevent open redirects.

## Google Search Console

Map an authorized Search Console property to an application site:

```http
POST /api/v1/workspaces/{workspaceId}/integrations/search-console/configure

{
  "siteId": "SITE_UUID",
  "siteUrl": "sc-domain:example.com"
}
```

Run an import:

```http
POST /api/v1/workspaces/{workspaceId}/integrations/search-console/sync

{
  "siteId": "SITE_UUID",
  "dimensions": ["date", "page", "query"],
  "rowLimit": 25000
}
```

Submit a sitemap:

```http
POST /api/v1/workspaces/{workspaceId}/integrations/search-console/sitemap

{
  "siteId": "SITE_UUID",
  "sitemapUrl": "https://example.com/sitemap.xml"
}
```

Inspect a URL:

```http
POST /api/v1/workspaces/{workspaceId}/integrations/search-console/inspect

{
  "siteId": "SITE_UUID",
  "inspectedUrl": "https://example.com/blog/article"
}
```

## Google Analytics 4

Map the GA4 property identifier to a site:

```http
POST /api/v1/workspaces/{workspaceId}/integrations/analytics/configure

{
  "siteId": "SITE_UUID",
  "propertyId": "123456789"
}
```

The default synchronization imports date, landing page, and default channel group with sessions, users, views, engagement rate, and average session duration.

## Cloudflare

Create a scoped API token. DNS operations need DNS edit/read permissions. HTTPS-setting operations additionally need zone settings or SSL/certificate permissions.

Connect:

```http
POST /api/v1/workspaces/{workspaceId}/integrations/cloudflare/connect

{
  "apiToken": "TOKEN",
  "zoneName": "example.com"
}
```

Create or update a DNS record:

```http
POST /api/v1/workspaces/{workspaceId}/integrations/cloudflare/dns

{
  "zoneId": "ZONE_ID",
  "type": "A",
  "name": "guides.example.com",
  "content": "203.0.113.10",
  "proxied": true,
  "ttl": 1
}
```

Configure HTTPS:

```http
POST /api/v1/workspaces/{workspaceId}/integrations/cloudflare/https

{
  "zoneId": "ZONE_ID",
  "sslMode": "strict",
  "alwaysUseHttps": true,
  "automaticHttpsRewrites": true,
  "universalSsl": true
}
```

Use `strict` only when the origin has a valid certificate for the hostname.

## Bing Webmaster Tools

```http
POST /api/v1/workspaces/{workspaceId}/integrations/bing/connect

{
  "apiKey": "BING_API_KEY",
  "siteUrl": "https://example.com"
}
```

Bing synchronization is stored in integration run history in this release.

## IndexNow

```http
POST /api/v1/workspaces/{workspaceId}/integrations/indexnow/connect

{
  "key": "INDEXNOW_KEY",
  "keyLocation": "https://example.com/INDEXNOW_KEY.txt"
}
```

```http
POST /api/v1/workspaces/{workspaceId}/integrations/indexnow/submit

{
  "urls": [
    "https://example.com/blog/new-article",
    "https://example.com/blog/updated-article"
  ]
}
```

A submission batch must contain URLs from one host.

## Strapi publishing and media

Connect with a field map. Publishing can use either a project-specific endpoint or an explicitly enabled native draft/publish path.

```json
{
  "baseUrl": "https://cms.example.com",
  "apiToken": "STRAPI_TOKEN",
  "contentTypeUid": "blogs",
  "version": "5",
  "publishEndpoint": "https://cms.example.com/api/seo-publisher/blogs/{documentId}/publish",
  "supportsDraftPublish": false,
  "fieldMapping": {
    "title": "heading",
    "summary": "description",
    "slug": "seoUrl",
    "body": "blogbody",
    "metaTitle": "seo.metaTitle",
    "metaDescription": "seo.metaDescription",
    "canonical": "seo.canonical"
  }
}
```

Media uploads use multipart form data at:

```text
POST /api/v1/workspaces/{workspaceId}/sites/{siteId}/integrations/strapi/media
```

Uploaded records retain provenance and their Strapi identifiers.

## Grounded content refresh

Generate a proposal:

```http
POST /api/v1/workspaces/{workspaceId}/content/{contentId}/refresh-proposal

{
  "instructions": "Improve clarity and cover the missing beginner questions.",
  "includeCompetitorEvidence": true,
  "sourceUrls": []
}
```

The proposal creates a revision with:

- proposed content and metadata
- change summary
- internal-link suggestions
- image briefs
- evidence used
- unsupported claims
- research-required items
- deterministic quality score

Applying a revision updates Strapi. Publishing only occurs when `publish` is explicitly requested and the connector supports a valid publishing method.

## Job progress

```text
GET /api/v1/workspaces/{workspaceId}/jobs/stream/live
Accept: text/event-stream
```

The endpoint sends a workspace job snapshot approximately every two seconds. Configure the reverse proxy not to buffer this route.
