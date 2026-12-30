import { safeArticleUrl } from "./article-format.ts";

export type EditorialTemplate = "editorial" | "split" | "letter" | "manifesto" | "field";
export type EditorialPaper = "light" | "dark";
export type EditorialFont = "serif" | "sans";
export type EditorialAccent = "cobalt" | "monochrome" | "signal" | "silver";
export type EditorialHeroStyle = "masthead" | "fullbleed" | "minimal";
export type EditorialDensity = "standard" | "compact";

export type TelemetryItem = {
  label: string;
  value: string;
};

export type ArticleDesign = {
  version: 1;
  template: EditorialTemplate;
  paper: EditorialPaper;
  font: EditorialFont;
  accent: EditorialAccent;
  density?: EditorialDensity;
  issueLabel?: string;
  previewQuote?: string;
  showStamp?: boolean;
  hero: {
    style: EditorialHeroStyle;
    image?: string;
    caption?: string;
    tornEdge?: boolean;
  };
  sideVisual?: {
    src: string;
    label?: string;
    caption?: string;
  };
  telemetry?: TelemetryItem[];
  signoff?: {
    lead?: string;
    headline?: string;
    signature?: string;
  };
};

export const EDITORIAL_TEMPLATES: readonly {
  id: EditorialTemplate;
  name: string;
  tagline: string;
}[] = [
  {
    id: "editorial",
    name: "01 — Editorial",
    tagline: "Asymmetrische Meta-Rail & klassischer Numéro-Rhythmus",
  },
  {
    id: "split",
    name: "02 — Split Essay",
    tagline: "Text links, Sticky-Visual mit Crosshairs rechts (wie DOPAMINE)",
  },
  {
    id: "letter",
    name: "03 — Origin Letter",
    tagline: "3-Spalten-Brief mit klickbarem VOYAGE-Stempel (wie VOYAGE-001)",
  },
  {
    id: "manifesto",
    name: "04 — Manifesto",
    tagline: "Zentrierte radikale Typografie & viel Raum",
  },
  {
    id: "field",
    name: "05 — Field Report",
    tagline: "Sports-Club-Telemetrie & Outdoor-Doku (wie TRAIL FUN)",
  },
] as const;

export const EDITORIAL_ACCENTS: readonly {
  id: EditorialAccent;
  name: string;
  swatch: string;
}[] = [
  { id: "cobalt", name: "VOYAGE Cobalt", swatch: "#193bff" },
  { id: "monochrome", name: "Monochrome", swatch: "#101010" },
  { id: "signal", name: "Signal Rust", swatch: "#e0461b" },
  { id: "silver", name: "Silver Slate", swatch: "#6c727f" },
] as const;

export const DEFAULT_ARTICLE_DESIGN: ArticleDesign = {
  version: 1,
  template: "editorial",
  paper: "light",
  font: "serif",
  accent: "cobalt",
  showStamp: false,
  hero: {
    style: "masthead",
    tornEdge: false,
  },
};

const TEMPLATE_SET = new Set<EditorialTemplate>(["editorial", "split", "letter", "manifesto", "field"]);
const PAPER_SET = new Set<EditorialPaper>(["light", "dark"]);
const FONT_SET = new Set<EditorialFont>(["serif", "sans"]);
const ACCENT_SET = new Set<EditorialAccent>(["cobalt", "monochrome", "signal", "silver"]);
const HERO_STYLE_SET = new Set<EditorialHeroStyle>(["masthead", "fullbleed", "minimal"]);
const DENSITY_SET = new Set<EditorialDensity>(["standard", "compact"]);

function cleanText(value: unknown, maxLen = 160): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.replace(/[\r\n]+/g, " ").trim().slice(0, maxLen);
  return trimmed || undefined;
}

function cleanImageRef(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed === "cover") return "cover";
  return safeArticleUrl(trimmed) ? trimmed : undefined;
}

/**
 * Strictly validate and normalize an ArticleDesign payload (from design.json,
 * Admin UI, or AI Issue Import). Unknown keys and unsafe URLs are dropped.
 */
export function sanitizeArticleDesign(
  raw: unknown,
  fallback: ArticleDesign = DEFAULT_ARTICLE_DESIGN
): ArticleDesign {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ...fallback,
      hero: { ...fallback.hero },
      ...(fallback.sideVisual ? { sideVisual: { ...fallback.sideVisual } } : {}),
      ...(fallback.telemetry ? { telemetry: fallback.telemetry.map((t) => ({ ...t })) } : {}),
      ...(fallback.signoff ? { signoff: { ...fallback.signoff } } : {}),
    };
  }

  const obj = raw as Record<string, unknown>;
  const template =
    typeof obj.template === "string" && TEMPLATE_SET.has(obj.template as EditorialTemplate)
      ? (obj.template as EditorialTemplate)
      : fallback.template;
  const paper =
    typeof obj.paper === "string" && PAPER_SET.has(obj.paper as EditorialPaper)
      ? (obj.paper as EditorialPaper)
      : fallback.paper;
  const font =
    typeof obj.font === "string" && FONT_SET.has(obj.font as EditorialFont)
      ? (obj.font as EditorialFont)
      : fallback.font;
  const accent =
    typeof obj.accent === "string" && ACCENT_SET.has(obj.accent as EditorialAccent)
      ? (obj.accent as EditorialAccent)
      : fallback.accent;
  const density =
    typeof obj.density === "string" && DENSITY_SET.has(obj.density as EditorialDensity)
      ? (obj.density as EditorialDensity)
      : fallback.density;

  const issueLabel = obj.issueLabel === undefined ? fallback.issueLabel : cleanText(obj.issueLabel, 60);
  const previewQuote = obj.previewQuote === undefined ? fallback.previewQuote : cleanText(obj.previewQuote, 240);
  const showStamp = typeof obj.showStamp === "boolean" ? obj.showStamp : Boolean(fallback.showStamp);

  const rawHero = obj.hero && typeof obj.hero === "object" && !Array.isArray(obj.hero)
    ? (obj.hero as Record<string, unknown>)
    : null;
  const heroStyle =
    rawHero && typeof rawHero.style === "string" && HERO_STYLE_SET.has(rawHero.style as EditorialHeroStyle)
      ? (rawHero.style as EditorialHeroStyle)
      : fallback.hero.style;
  const heroImage = rawHero ? cleanImageRef(rawHero.image) : fallback.hero.image;
  const heroCaption = rawHero ? cleanText(rawHero.caption, 200) : fallback.hero.caption;
  const tornEdge = rawHero && typeof rawHero.tornEdge === "boolean" ? rawHero.tornEdge : Boolean(fallback.hero.tornEdge);

  const hero: ArticleDesign["hero"] = {
    style: heroStyle,
    ...(heroImage ? { image: heroImage } : {}),
    ...(heroCaption ? { caption: heroCaption } : {}),
    ...(tornEdge ? { tornEdge: true } : {}),
  };

  let sideVisual: ArticleDesign["sideVisual"] = fallback.sideVisual;
  if (obj.sideVisual === null) {
    sideVisual = undefined;
  } else if (obj.sideVisual && typeof obj.sideVisual === "object" && !Array.isArray(obj.sideVisual)) {
    const sv = obj.sideVisual as Record<string, unknown>;
    const src = cleanImageRef(sv.src);
    if (src) {
      const label = cleanText(sv.label, 48);
      const caption = cleanText(sv.caption, 180);
      sideVisual = {
        src,
        ...(label ? { label } : {}),
        ...(caption ? { caption } : {}),
      };
    } else {
      sideVisual = undefined;
    }
  }

  let telemetry: TelemetryItem[] | undefined = fallback.telemetry;
  if (obj.telemetry === null) {
    telemetry = undefined;
  } else if (Array.isArray(obj.telemetry)) {
    const cleaned = obj.telemetry
      .slice(0, 8)
      .map((entry) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
        const item = entry as Record<string, unknown>;
        const label = cleanText(item.label, 40);
        const value = cleanText(item.value, 48);
        return label && value ? { label, value } : null;
      })
      .filter((item): item is TelemetryItem => item !== null);
    telemetry = cleaned.length > 0 ? cleaned : undefined;
  }

  let signoff: ArticleDesign["signoff"] = fallback.signoff;
  if (obj.signoff === null) {
    signoff = undefined;
  } else if (obj.signoff && typeof obj.signoff === "object" && !Array.isArray(obj.signoff)) {
    const so = obj.signoff as Record<string, unknown>;
    const lead = cleanText(so.lead, 180);
    const headline = cleanText(so.headline, 240);
    const signature = cleanText(so.signature, 80);
    signoff = lead || headline || signature
      ? {
          ...(lead ? { lead } : {}),
          ...(headline ? { headline } : {}),
          ...(signature ? { signature } : {}),
        }
      : undefined;
  }

  return {
    version: 1,
    template,
    paper,
    font,
    accent,
    ...(density && density !== "standard" ? { density } : {}),
    ...(issueLabel ? { issueLabel } : {}),
    ...(previewQuote ? { previewQuote } : {}),
    ...(showStamp ? { showStamp: true } : {}),
    hero,
    ...(sideVisual ? { sideVisual } : {}),
    ...(telemetry ? { telemetry } : {}),
    ...(signoff ? { signoff } : {}),
  };
}

export type VoyageIssueImport = {
  title?: string;
  excerpt?: string;
  category?: string;
  date?: string;
  seoTitle?: string;
  seoDescription?: string;
  content?: string;
  design?: ArticleDesign;
};

/**
 * Parse an AI-generated or exported VOYAGE Issue JSON file.
 * Supports either a pure design.json object or a combined { title, excerpt, content, design } bundle.
 */
export function parseVoyageIssueImport(rawJson: string): VoyageIssueImport {
  const parsed: unknown = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Issue JSON muss ein Objekt sein.");
  }
  const obj = parsed as Record<string, unknown>;

  // Pure design.json format (has template/paper/hero directly, no nested design/content)
  const looksLikeBareDesign =
    obj.design === undefined &&
    obj.content === undefined &&
    (obj.template !== undefined || obj.paper !== undefined || obj.accent !== undefined || obj.hero !== undefined);

  if (looksLikeBareDesign) {
    return { design: sanitizeArticleDesign(obj) };
  }

  const result: VoyageIssueImport = {};
  if (typeof obj.title === "string" && obj.title.trim()) result.title = obj.title.trim().slice(0, 200);
  if (typeof obj.excerpt === "string") result.excerpt = obj.excerpt.trim().slice(0, 500);
  if (typeof obj.category === "string") result.category = obj.category.trim().slice(0, 80);
  if (typeof obj.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(obj.date.trim())) result.date = obj.date.trim();
  if (typeof obj.seoTitle === "string") result.seoTitle = obj.seoTitle.trim().slice(0, 200);
  if (typeof obj.seoDescription === "string") result.seoDescription = obj.seoDescription.trim().slice(0, 320);
  if (typeof obj.content === "string") result.content = obj.content;
  if (obj.design && typeof obj.design === "object") {
    result.design = sanitizeArticleDesign(obj.design);
  }

  if (
    result.title === undefined &&
    result.excerpt === undefined &&
    result.content === undefined &&
    result.design === undefined
  ) {
    throw new Error("Keine gültigen VOYAGE Issue-Felder (content oder design) gefunden.");
  }

  return result;
}
