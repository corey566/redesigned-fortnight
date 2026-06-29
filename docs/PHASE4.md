# Phase 4 — SearchWeave OS User Interface

Phase 4 turns the Phase 1–3 backend into a complete cross-device product interface.

## Product design

The interface uses one design-token system for desktop, tablet and mobile. It intentionally avoids heavy animation and decorative clutter. Light and dark themes share identical spacing, contrast rules, form behaviour, loading states and responsive breakpoints.

## Application screens

- First-run bootstrap and login
- Guided onboarding
- Command-centre dashboard
- Main Site overview and Strapi connection
- Competitor registry and crawl controls
- SEO opportunity queue
- Content pipeline and revision review
- Niche-site/domain planning and deployment launch
- Semantic research
- Automation jobs and approval queue
- Infrastructure, remote agents and rollback
- Search and analytics reporting
- Integration connection and synchronization
- AI provider, workspace and theme settings
- Embedded AI chat agent
- System health
- Help and Documentation

## Navigation and shortcuts

- `Ctrl/Cmd + K` opens global navigation search.
- `Ctrl/Cmd + J` opens the AI agent drawer.
- The mobile shell uses an overlay sidebar and full-width agent panel.
- Workspace switching is available from the top bar.

## Data states

Every operational screen implements:

- initial loading skeletons
- empty installation guidance
- recoverable error states
- mutation progress and disabled controls
- API-driven status badges
- responsive tables with horizontal overflow
- real data rather than dashboard-only placeholder values

## Themes

The theme selector supports Light, Dark and System. The choice is persisted locally, while all components use semantic variables rather than hard-coded theme colours.

## AI agent

The assistant can answer questions with workspace context and request typed application tools. Mutations still pass through role and autonomy policies. Approvals can be reviewed and executed from the agent drawer or Automations screen.

## Installation onboarding

The UI detects whether the installation is initialized. A fresh system displays owner bootstrap instead of a broken dashboard. After authentication, incomplete workspaces are guided through the resumable onboarding flow and Initial Analysis pipeline.
