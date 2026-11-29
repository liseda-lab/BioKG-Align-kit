// Hand-written facts that several pages share. Numbers that come from a data
// release (counts, results) are NOT here: they live in release.json and
// baselines.json, which scripts/import-baselines.mjs regenerates from the
// public package.

export const ONTOLOGIES = [
  { code: 'NCIT', name: 'NCI Thesaurus', hue: 'var(--onto-ncit)' },
  { code: 'DOID', name: 'Human Disease Ontology', hue: 'var(--onto-doid)' },
  { code: 'ORDO', name: 'Orphanet Rare Disease Ontology', hue: 'var(--onto-ordo)' },
  { code: 'SNOMED', name: 'SNOMED CT', hue: 'var(--onto-snomed)' },
  { code: 'FMA', name: 'Foundational Model of Anatomy', hue: 'var(--onto-fma)' },
] as const;

export const hueOf = (code: string): string => ONTOLOGIES.find((o) => o.code === code)?.hue ?? 'var(--muted)';

export const TASKS = [
  { id: 'NCIT-DOID', source: 'NCIT', target: 'DOID', focus: 'Cancer and disease concept alignment.' },
  { id: 'SNOMED-FMA', source: 'SNOMED', target: 'FMA', focus: 'Clinical anatomy to reference anatomy alignment.' },
  { id: 'SNOMED-NCIT', source: 'SNOMED', target: 'NCIT', focus: 'Clinical concept to cancer and disease alignment.' },
] as const;

export const RELATIONS = [
  { id: 'equivalent', symbol: '≡', short: 'equivalent', meaning: 'The source and target denote the same concept.' },
  { id: 'source_subsumed_by_target', symbol: '⊑', short: 'subsumed by', meaning: 'The source is more specific: a subclass of the target.' },
  { id: 'source_subsumes_target', symbol: '⊒', short: 'subsumes', meaning: 'The source is more general: a superclass of the target.' },
] as const;

// The worked example on the home and task pages. Illustrative: labels are
// simplified and no row of it is taken from the hidden test data.
export const DEMO = {
  sourceOntology: 'NCIT',
  sourceLabel: 'melanoma',
  targetOntology: 'DOID',
  candidates: [
    {
      label: 'melanoma',
      relation: 'equivalent',
      verdict: 'exact',
      explanation:
        'Source and target denote the same disease. Under the primary metric this is the only prediction that counts: entity and relation both match the reference, so a strong system ranks it first.',
    },
    {
      label: 'cutaneous melanoma',
      relation: 'source_subsumes_target',
      verdict: 'near',
      explanation:
        'Melanoma is broader than cutaneous melanoma, so the source subsumes this target. Not the preferred pair, but an ontologically close neighbour: the hierarchy-aware metric awards graded credit by distance.',
    },
    {
      label: 'melanocytic nevus',
      relation: 'equivalent',
      verdict: 'miss',
      explanation:
        'A melanocytic nevus is a benign mole, neither equivalent to melanoma nor a sub- or super-class of it. A distractor: no credit, and ranking it this high pushes a genuine neighbour down.',
    },
    {
      label: 'skin cancer',
      relation: 'source_subsumed_by_target',
      verdict: 'near',
      explanation:
        'Melanoma is a kind of skin cancer, so the source is subsumed by this target. A correct neighbour earning graded credit, ranked below a distractor here.',
    },
  ],
} as const;

export const LEVELS = [
  {
    title: 'Level 1: triples only',
    adds: 'The graph structure and training anchors.',
    enables: 'Standard KG-embedding and graph neural network approaches.',
  },
  {
    title: 'Level 2: triples + node properties',
    adds: 'Adds labels, synonyms, definitions, and metadata.',
    enables: 'Text-enhanced KG models and biomedical language models.',
  },
  {
    title: 'Level 3: triples + node properties + Datalog',
    adds: 'Adds OWL-derived facts and rules.',
    enables: 'Symbolic, rule-aware, and neuro-symbolic systems.',
  },
] as const;

// Organisers, contributors and affiliations, in display order.
export const ORGANISERS = [
  { name: 'Pedro Giesteira Cotovio', role: 'PhD Candidate', affiliation: 'LASIGE, Faculty of Science, University of Lisbon, Portugal' },
  { name: 'Jonathon Dilworth', role: 'Research Assistant', affiliation: "City St George's, University of London, UK" },
  { name: 'Marta Silva', role: 'PhD Student of Computer Science', affiliation: 'LASIGE, University of Lisbon, Portugal' },
  { name: 'Avishek Das', role: 'Research Assistant', affiliation: 'DaSe Lab, Kansas State University, USA' },
  { name: 'Moumita Sen Sarma', role: 'PhD Student of Computer Science', affiliation: 'Kansas State University, USA' },
  { name: 'Sanaz Saki Norouzi', role: 'PhD Candidate', affiliation: 'Kansas State University, USA' },
  { name: "Artur d'Avila Garcez", role: 'Professor of Computer Science', affiliation: 'City, University of London, UK' },
  { name: 'Daniel Faria', role: 'Senior Researcher', affiliation: 'Instituto Superior Técnico, Universidade de Lisboa, Portugal' },
  { name: 'Ernesto Jiménez-Ruiz', role: 'Senior Researcher in Artificial Intelligence', affiliation: "City St George's, University of London, UK" },
  { name: 'Heiko Paulheim', role: 'Professor for Data Science', affiliation: 'University of Mannheim, Germany' },
  { name: 'Pascal Hitzler', role: 'University Distinguished Professor, Lloyd T. Smith Creativity in Eng. Chair', affiliation: 'Kansas State University, USA' },
  { name: 'Sven Hertling', role: 'Researcher', affiliation: 'University of Mannheim, Germany' },
  { name: 'Cátia Pesquita', role: 'Professor in Data Science and Artificial Intelligence', affiliation: 'LASIGE, Informática, Faculdade de Ciências, Universidade de Lisboa, Portugal' },
] as const;

// The organiser baselines. `order` breaks exact ties in the primary metric.
// `model` is the Hugging Face id of the pretrained encoder a system is built
// on; it is printed next to the system's name wherever the name appears.
// Which systems the site shows is set in site.config.mjs (`baselines`).
export const SYSTEMS: Record<string, { label: string; family: string; summary: string; order: number; kit?: boolean; model?: string }> = {
  cross_encoder_minilm: {
    label: 'Cross-encoder',
    family: 'Trained text',
    summary: 'The pretrained cross-encoder, fine-tuned for this task with a three-relation head.',
    order: 1,
    model: 'cross-encoder/ms-marco-MiniLM-L-12-v2',
  },
  text_ranker_minilm: {
    label: 'Text ranker',
    family: 'Trained text',
    summary: 'Frozen class embeddings from the sentence encoder, with a trained relation head.',
    order: 2,
    model: 'sentence-transformers/all-MiniLM-L12-v2',
  },
  text_ranker_minilm_reach: {
    label: 'Text ranker + reachability',
    family: 'Trained text + logic',
    summary: 'The text ranker plus OWL 2 RL support from named-class reachability, weighted by α.',
    order: 3,
    model: 'sentence-transformers/all-MiniLM-L12-v2',
  },
  text_ranker_minilm_closure: {
    label: 'Text ranker + closure',
    family: 'Trained text + logic',
    summary: 'The text ranker plus support from the full released OWL 2 RL closure, weighted by α.',
    order: 4,
    model: 'sentence-transformers/all-MiniLM-L12-v2',
  },
  word_embedding_based: {
    label: 'Sentence embedding',
    family: 'Untrained text',
    summary: 'Cosine similarity between the label embeddings of source and candidate, from the pretrained sentence encoder with no training on the task.',
    order: 5,
    model: 'sentence-transformers/all-MiniLM-L12-v2',
  },
  hybrid_lexical: {
    label: 'Hybrid lexical',
    family: 'Lexical',
    summary: 'Token and character-trigram overlap of labels and synonyms. Runnable with the starting kit.',
    order: 6,
    kit: true,
  },
  logmap: {
    label: 'LogMap',
    family: 'Ontology matcher',
    summary: 'LogMap 4.0 run on the full ontologies; candidates it maps are scored by its confidence.',
    order: 7,
  },
  rotate: { label: 'RotatE', family: 'KG embedding', summary: 'RotatE trained on the graph triples (PyKEEN, dimension 128, at most 50 epochs).', order: 8 },
  distmult: { label: 'DistMult', family: 'KG embedding', summary: 'DistMult trained on the graph triples (PyKEEN, dimension 128, at most 50 epochs).', order: 9 },
  complex: { label: 'ComplEx', family: 'KG embedding', summary: 'ComplEx trained on the graph triples (PyKEEN, dimension 128, at most 50 epochs).', order: 10 },
  transe: { label: 'TransE', family: 'KG embedding', summary: 'TransE trained on the graph triples (PyKEEN, dimension 128, at most 50 epochs).', order: 11 },
  exact_lexical: { label: 'Exact matching', family: 'Lexical', summary: 'Exact match between normalised labels and synonyms, scored as equivalence.', order: 12 },
  random: { label: 'Random', family: 'Reference floor', summary: 'Seeded random scores. Runnable with the starting kit.', order: 13, kit: true },
};
