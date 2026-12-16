/**
 * THE single place to change when the site moves or when a pending fact is
 * settled. Nothing else in site/ hard-codes a domain, a link, a version or a
 * submission limit.
 *
 * A change here reaches the live site only through a rebuild. While GitHub
 * Pages serves the docs/ folder, run `npm run build:docs` in site/ and commit
 * docs/ together with this file; pushing this file alone changes nothing.
 * See README.md, "Deploying".
 *
 * ── Deployment ──────────────────────────────────────────────────────────────
 * Custom domain at the root (current):
 *   SITE_ORIGIN = 'https://biokg-align.lasige.di.ciencias.ulisboa.pt'
 *   BASE_PATH   = ''
 *   CNAME       = 'biokg-align.lasige.di.ciencias.ulisboa.pt'
 * GitHub Pages project site (no custom domain):
 *   SITE_ORIGIN = 'https://liseda-lab.github.io'
 *   BASE_PATH   = '/BioKG-Align-kit'
 *   CNAME       = null            // project sites must not ship a CNAME file
 */
export const SITE_ORIGIN = 'https://biokg-align.lasige.di.ciencias.ulisboa.pt';
export const BASE_PATH = '';
export const CNAME = 'biokg-align.lasige.di.ciencias.ulisboa.pt';

/**
 * ── Benchmark facts ─────────────────────────────────────────────────────────
 * A value of `null` means "not settled yet": the page that needs it says the
 * detail will be added, and nothing is invented in its place. Fill a value in
 * here and rebuild; no page needs editing.
 */
const datasetId = 'OAEI-ML/biokg-align';
const datasetRevision = 'data-7d48cf20cbd0d62c';

export const site = {
  name: 'BioKG-Align',
  tagline: 'Biomedical ontology alignment as typed link prediction',

  release: 'v0.4.0', // the data release the current edition runs on
  kitVersion: '0.4.0', // the starting kit version these pages document
  edition: 2027, // one edition per calendar year
  submissionCap: 3, // scored test submissions per team per edition

  links: {
    kitRepo: 'https://github.com/liseda-lab/BioKG-Align-kit',
    dataset: `https://huggingface.co/datasets/${datasetId}/tree/${datasetRevision}`,
    datasetDoi: null, // e.g. 'https://doi.org/10.5281/zenodo.…'
    leaderboard: "https://www.codabench.org/competitions/18956/", // the CodaBench benchmark (test split, capped)
    practice: null, // optional CodaBench practice board (validation split)
    contactEmail: 'biokg-align-org@lasige.di.fc.ul.pt', // a plain address, without 'mailto:'
    paper: null, // the paper describing the resource
  },

  // The Data page shows the access terms even when the link is disabled.
  datasetTerms: 'The graph contains SNOMED CT content. Access is restricted to holders of a SNOMED CT licence. Each source retains its own licence.',
  datasetId,
  datasetRevision,

  // How to cite the resource: { text: '…', bibtex: '…' } (bibtex optional).
  citation: {
    text: 'BioKG-Align v0.4.0. Biomedical ontology alignment benchmark. Data release digest 7d48cf20cbd0d62c.',
    bibtex: "@misc{biokgalign,\n  title = {{BioKG-Align} v0.4.0},\n  howpublished = {Biomedical ontology alignment benchmark},\n  url = {https://biokg-align.lasige.di.ciencias.ulisboa.pt/},\n  note = {Data release v0.4.0, digest 7d48cf20cbd0d62c}\n}",
  },

  // Which organiser baselines the site shows: true = shown, false = hidden.
  // A hidden baseline is left out of the Baselines page (chart, tables and
  // descriptions), of the home page's chart and of every sentence on the site
  // that lists or counts baselines. The Baselines page then says how many
  // further systems the data release holds, without naming them.
  // The switch does not reach the data release, which ships the predictions of
  // every baseline, or the kit's documentation pages, which name them all.
  // The keys are the system ids of src/data/baselines.json; a system that is
  // missing here is shown, and an id that does not exist stops the build.
  baselines: {
    cross_encoder_minilm: true,
    text_ranker_minilm: true,
    text_ranker_minilm_reach: false,
    text_ranker_minilm_closure: true,
    word_embedding_based: true,
    hybrid_lexical: false,
    logmap: true,
    rotate: true,
    distmult: true,
    complex: true,
    transe: true,
    exact_lexical: true,
    random: true,
  },
};
