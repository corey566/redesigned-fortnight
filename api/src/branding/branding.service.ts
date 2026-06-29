import { Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { AiService } from '../ai/ai.service';

@Injectable()
export class BrandingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
  ) {}

  async get(workspaceId: string, siteId: string) {
    const row = await this.prisma.brandKit.findFirst({ where: { workspaceId, siteId } });
    if (!row) throw new NotFoundException('Brand kit not found');
    return row;
  }

  async generate(workspaceId: string, siteId: string, instructions?: string) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, workspaceId } });
    if (!site) throw new NotFoundException('Site not found');

    const reply = await this.ai.chat(workspaceId, [
      {
        role: 'system',
        content:
          'Create a restrained, accessible website brand kit. Return strict JSON: {"name":string,"tagline":string,"personality":string[],"colors":{"primary":hex,"secondary":hex,"accent":hex,"background":hex,"surface":hex,"text":hex},"typography":{"heading":string,"body":string},"logoConcept":string}. Use strong contrast and system-safe font stacks. Do not imitate trademarks.',
      },
      {
        role: 'user',
        content: JSON.stringify({
          site: {
            name: site.name,
            topic: site.topic,
            hostname: site.hostname,
            language: site.language,
            country: site.country,
          },
          instructions,
        }),
      },
    ]);

    const parsed = this.parse(reply.content);
    const name = String(parsed.name ?? site.name);
    const colors = this.ensureContrast(this.colors(parsed.colors));
    const typography = parsed.typography ?? {
      heading: 'ui-sans-serif, system-ui, sans-serif',
      body: 'ui-sans-serif, system-ui, sans-serif',
    };
    const personality = Array.isArray(parsed.personality) ? parsed.personality.slice(0, 8) : [];
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part: string) => part[0]?.toUpperCase())
      .join('') || 'S';
    const logoSvg = this.logo(name, initials, colors.primary, colors.background, colors.text);
    const faviconSvg = this.favicon(initials, colors.primary, colors.background);
    const css = `:root{--brand-primary:${colors.primary};--brand-secondary:${colors.secondary};--brand-accent:${colors.accent};--brand-background:${colors.background};--brand-surface:${colors.surface};--brand-text:${colors.text};}`;
    const assets = {
      logoSvg,
      faviconSvg,
      css,
      checksum: this.hash(logoSvg + faviconSvg + css),
    };
    const strategy = {
      tagline: String(parsed.tagline ?? ''),
      personality,
      provider: reply.provider,
      model: reply.model,
      generatedAt: new Date().toISOString(),
    };
    const logoBrief = {
      concept: String(parsed.logoConcept ?? 'A simple, recognizable editorial mark'),
      initials,
      accessibility: 'SVG includes an accessible label; verify contrast in the chosen template.',
    };

    const existing = await this.prisma.brandKit.findFirst({ where: { workspaceId, siteId } });
    return existing
      ? this.prisma.brandKit.update({
          where: { id: existing.id },
          data: { name, status: 'READY', strategy, tokens: { colors, typography }, logoBrief, assets },
        })
      : this.prisma.brandKit.create({
          data: { workspaceId, siteId, name, status: 'READY', strategy, tokens: { colors, typography }, logoBrief, assets },
        });
  }

  private parse(value: string): Record<string, any> {
    try {
      return JSON.parse(value.replace(/^```json\s*|\s*```$/g, ''));
    } catch {
      return {};
    }
  }

  private colors(input: any) {
    const valid = (value: unknown, fallback: string) =>
      /^#[0-9a-f]{6}$/i.test(String(value)) ? String(value).toUpperCase() : fallback;
    return {
      primary: valid(input?.primary, '#2563EB'),
      secondary: valid(input?.secondary, '#0F172A'),
      accent: valid(input?.accent, '#14B8A6'),
      background: valid(input?.background, '#F8FAFC'),
      surface: valid(input?.surface, '#FFFFFF'),
      text: valid(input?.text, '#0F172A'),
    };
  }

  private logo(name: string, initials: string, primary: string, background: string, text: string) {
    const markText = this.contrast(primary, '#FFFFFF') >= 4.5 ? '#FFFFFF' : '#0F172A';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="160" viewBox="0 0 640 160" role="img" aria-label="${this.escape(name)}"><rect width="640" height="160" rx="28" fill="${background}"/><rect x="20" y="20" width="120" height="120" rx="30" fill="${primary}"/><text x="80" y="98" text-anchor="middle" font-family="system-ui,sans-serif" font-size="46" font-weight="700" fill="${markText}">${this.escape(initials)}</text><text x="170" y="96" font-family="system-ui,sans-serif" font-size="46" font-weight="700" fill="${text}">${this.escape(name.slice(0, 22))}</text></svg>`;
  }

  private favicon(initials: string, primary: string, background: string) {
    const markText = this.contrast(primary, '#FFFFFF') >= 4.5 ? '#FFFFFF' : '#0F172A';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="${this.escape(initials)}"><rect width="128" height="128" rx="30" fill="${background}"/><rect x="10" y="10" width="108" height="108" rx="26" fill="${primary}"/><text x="64" y="80" text-anchor="middle" font-family="system-ui,sans-serif" font-size="48" font-weight="700" fill="${markText}">${this.escape(initials)}</text></svg>`;
  }

  private ensureContrast(colors: { primary: string; secondary: string; accent: string; background: string; surface: string; text: string }) {
    const candidates = [colors.text, '#0F172A', '#111827', '#FFFFFF'];
    let text = candidates[0];
    for (const candidate of candidates) {
      if (this.contrast(colors.background, candidate) >= 4.5 && this.contrast(colors.surface, candidate) >= 4.5) {
        text = candidate;
        break;
      }
    }
    return { ...colors, text };
  }

  private contrast(a: string, b: string) {
    const luminance = (hex: string) => {
      const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
        .map((value) => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    };
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
  }

  private escape(value: string) {
    return value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[character] ?? character));
  }

  private hash(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }
}
