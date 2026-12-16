// Re-exports the deployment + benchmark facts from site.config.mjs for the
// pages, and holds the navigation and the few helpers every page shares.
import { site as rawSite, SITE_ORIGIN } from '../site.config.mjs';

export interface SiteConfig {
  name: string;
  tagline: string;
  release: string;
  kitVersion: string;
  edition: number;
  submissionCap: number;
  links: {
    kitRepo: string;
    dataset: string | null;
    datasetDoi: string | null;
    leaderboard: string | null;
    practice: string | null;
    contactEmail: string | null;
    paper: string | null;
  };
  datasetTerms: string | null;
  datasetId: string;
  datasetRevision: string;
  citation: { text: string; bibtex?: string } | null;
  // system id -> shown on the site (see site.config.mjs); read through src/lib/baselines.ts
  baselines?: Record<string, boolean>;
}

export const site = rawSite as SiteConfig;
export { SITE_ORIGIN };

// Prefix an internal absolute path with the deployment's base path. Every
// hand-written internal href in an .astro file goes through this, so the site
// works at a domain root and under a GitHub Pages project subpath alike.
export const withBase = (path: string): string => import.meta.env.BASE_URL.replace(/\/$/, '') + path;

export const NAV = [
  { href: '/task/', label: 'Task' },
  { href: '/data/', label: 'Data' },
  { href: '/participate/', label: 'Participate' },
  { href: '/baselines/', label: 'Baselines' },
  { href: '/leaderboard/', label: 'Leaderboard' },
  { href: '/documentation/', label: 'Documentation' },
  { href: '/faq/', label: 'FAQ' },
] as const;

// The kit's documentation pages, in reading order. A Markdown file added to
// documentation/ later is rendered and listed after these automatically, under
// its own first heading.
export const DOCS: { id: string; title: string; blurb: string }[] = [
  { id: 'building_with_kit', title: 'Building with the kit', blurb: 'Worked workflows from first run to a validated submission, and the baseline results.' },
  { id: 'submission_format', title: 'Submission format', blurb: 'The five-column, ID-joined submission TSV: columns, types and header.' },
  { id: 'submission_scoring', title: 'Submission scoring', blurb: 'How rows are joined to queries by QueryID, the validation rules, and a worked example.' },
  { id: 'metric_families', title: 'Metric families', blurb: 'Definitions of rank, graded relevance and diagnostic metrics, with their output keys.' },
  { id: 'graded_relevance', title: 'Graded relevance', blurb: 'The gain ladder behind Hierarchy-Aware Typed nDCG@10 and how the graded files are built.' },
  { id: 'pool_model', title: 'Pool model', blurb: 'How queries and their fixed candidate pools relate to a source, and why queries are keyed by an opaque identifier.' },
  { id: 'data_card', title: 'Data card', blurb: 'The release inventory: every file, its columns, source versions, licences and limitations.' },
];

export const docHref = (id: string): string => withBase(id === 'readme' ? '/documentation/' : `/documentation/${id}/`);

// Metric names, used identically on every page.
export const METRIC = {
  primary: 'Typed MRR',
  secondary: 'Hierarchy-Aware Typed nDCG@10',
  secondaryShort: 'H-nDCG@10',
} as const;

export const fmtInt = (n: number): string => n.toLocaleString('en-GB');
