import {
  Activity,
  BarChart3,
  Bot,
  Building2,
  CircleGauge,
  CloudCog,
  FileText,
  GitCompareArrows,
  Globe2,
  HelpCircle,
  Lightbulb,
  Network,
  Search,
  Settings,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

export type NavigationItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  description: string;
};

export const primaryNavigation: NavigationItem[] = [
  { label: 'Dashboard', path: '/', icon: CircleGauge, description: 'SEO command center' },
  { label: 'Main Site', path: '/main-site', icon: Globe2, description: 'Primary website health' },
  { label: 'Competitors', path: '/competitors', icon: GitCompareArrows, description: 'Competitive intelligence' },
  { label: 'Opportunities', path: '/opportunities', icon: Lightbulb, description: 'Prioritized growth actions' },
  { label: 'Content', path: '/content', icon: FileText, description: 'Editorial pipeline' },
  { label: 'Niche Sites', path: '/niche-sites', icon: Network, description: 'Domain and site network' },
  { label: 'Research', path: '/research', icon: Search, description: 'Semantic workspace memory' },
];

export const operationsNavigation: NavigationItem[] = [
  { label: 'Automations', path: '/automations', icon: Workflow, description: 'Jobs and approvals' },
  { label: 'Infrastructure', path: '/infrastructure', icon: CloudCog, description: 'Servers and deployments' },
  { label: 'Analytics', path: '/analytics', icon: BarChart3, description: 'Search and traffic metrics' },
  { label: 'Integrations', path: '/integrations', icon: Building2, description: 'Connected services' },
];

export const systemNavigation: NavigationItem[] = [
  { label: 'AI Agent', path: '/agent', icon: Bot, description: 'Ask and execute' },
  { label: 'System Health', path: '/system-health', icon: Activity, description: 'Runtime diagnostics' },
  { label: 'Settings', path: '/settings', icon: Settings, description: 'Workspace configuration' },
  { label: 'Help', path: '/help', icon: HelpCircle, description: 'Guides and documentation' },
];
