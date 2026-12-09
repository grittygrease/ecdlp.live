import type { CurveId } from "@worker/curves";

export type CurveTone =
  | "teal"
  | "forest"
  | "olive"
  | "ochre"
  | "amber"
  | "sienna"
  | "terracotta"
  | "copper"
  | "vermilion"
  | "cinnabar"
  | "carmine"
  | "garnet"
  | "rose"
  | "burgundy"
  | "plum"
  | "mulberry"
  | "amethyst"
  | "indigo"
  | "prussian";

/** Shared upper bound (in log2 effective classical ops) for vernier difficulty meters across both tracks. */
export const SHARED_LOG2_SCALE_MAX = 264;

export interface CurvePresentation {
  /** Primary curve name displayed first on every row and header */
  curveName: string;
  /** Distinct technical alias when helpful (omitted when redundant with name/bits) */
  specAlias: string | null;
  /** Concise secondary use-case / domain context */
  useCase: string;
  /** Short complexity band label */
  bandLabel: "Warm-up" | "Sprint" | "Marathon" | "Legacy" | "Production";
  /** Theme-aware CSS variable for WCAG AA mineral-pigment accent (day + night) */
  accent: string;
  /** Concrete daytime archival hex (for Canvas 2D share-card PNG export) */
  accentHex: string;
  /** Soft translucent wash used for subtle inline badges */
  tint: string;
  /** Distinct tinted band surface fill emphasizing difficulty tier */
  rowBg: string;
  /** Open-paper horizontal watercolor wash for ledger rows */
  rowWash: string;
  /** Subtle deeper hover wash for open-paper ledger rows */
  rowWashHover: string;
  /** Crisp border tint framing each difficulty band */
  rowBorder: string;
  /** Effective work label shown beside the log2 meter (pure power-of-two) */
  rhoShort: string;
  /** True when effective work is an asymptotic NFS/exTNFS estimate (prefixed with ~) */
  rhoApprox?: boolean;
  /** Effective classical log2 work on the shared /264 log scale across both tracks */
  log2Work: number;
  /** Pairing embedding degree k (shown on curve detail masthead, omitted on ladder) */
  embeddingDegree?: number;
  /** Optional pairing-front tooltip summary for ladder meter hover */
  secondaryFrontLabel?: string;
  /** Structured visual hardness comparison shown on asymmetric pairing curve pages */
  pairingComparison?: {
    groupBits: number;
    targetBits: number;
    targetLabel: string;
  };
  /** Compact mobile-safe context line that never truncates mid-word at 390px */
  mobileSummary: string;
}

const TONE_ACCENT_HEX: Record<CurveTone, string> = {
  // Band 1 Warm-up: muted botanical sage / verdigris
  teal: "#34645C",
  forest: "#345B4B",
  olive: "#3E553D",
  // Band 2 Sprint: mineral ochre / antique brass
  ochre: "#755A25",
  amber: "#7A4E1E",
  // Band 3 Marathon: burnt sienna / raw umber
  sienna: "#804926",
  terracotta: "#854024",
  copper: "#893723",
  // Band 4 Legacy: Venetian red / carmine / deep garnet
  vermilion: "#8E3024",
  cinnabar: "#8C2924",
  carmine: "#872225",
  garnet: "#801C26",
  rose: "#761925",
  // Band 5 Production: deep oxblood -> warm iron-gall espresso / charcoal
  burgundy: "#6D1D24",
  plum: "#612225",
  mulberry: "#552727",
  amethyst: "#492C2A",
  indigo: "#3E2F2C",
  prussian: "#332C2A",
};

function toneTokens(tone: CurveTone, accentHex: string = TONE_ACCENT_HEX[tone]) {
  return {
    accent: `var(--tone-${tone}-accent)`,
    accentHex,
    tint: `var(--tone-${tone}-tint)`,
    rowBg: `var(--tone-${tone}-bg)`,
    rowWash: `var(--tone-${tone}-wash)`,
    rowWashHover: `var(--tone-${tone}-wash-hover)`,
    rowBorder: `var(--tone-${tone}-border)`,
  };
}

export const CURVE_PRESENTATION: Record<CurveId, CurvePresentation> = {
  "ecdlp-36": {
    curveName: "ECDLP-36",
    specAlias: null,
    useCase: "In-browser WASM warm-up solver",
    mobileSummary: "In-browser WASM warm-up",
    bandLabel: "Warm-up",
    ...toneTokens("teal"),
    rhoShort: "2¹⁸",
    log2Work: 18,
  },
  "ecdlp-52": {
    curveName: "ECDLP-52",
    specAlias: null,
    useCase: "In-browser WASM or native CPU solver",
    mobileSummary: "Browser WASM or native CPU",
    bandLabel: "Sprint",
    ...toneTokens("forest"),
    rhoShort: "2²⁶",
    log2Work: 26,
  },
  "ecdlp-64": {
    curveName: "ECDLP-64",
    specAlias: null,
    useCase: "Multi-core CPU or GPU solver",
    mobileSummary: "Multi-core CPU or GPU",
    bandLabel: "Sprint",
    ...toneTokens("olive"),
    rhoShort: "2³²",
    log2Work: 32,
  },
  "ecdlp-80": {
    curveName: "ECDLP-80",
    specAlias: null,
    useCase: "Single GPU / workstation marathon",
    mobileSummary: "Single GPU / workstation",
    bandLabel: "Marathon",
    ...toneTokens("ochre"),
    rhoShort: "2⁴⁰",
    log2Work: 40,
  },
  "ecdlp-96": {
    curveName: "ECDLP-96",
    specAlias: null,
    useCase: "Multi-GPU / cluster marathon",
    mobileSummary: "Multi-GPU / cluster",
    bandLabel: "Marathon",
    ...toneTokens("amber"),
    rhoShort: "2⁴⁸",
    log2Work: 48,
  },
  "eccp-109": {
    curveName: "ECCp-109",
    specAlias: "Certicom 1997",
    useCase: "Certicom Level I challenge · 2002 record on ~10,000 PCs",
    mobileSummary: "Certicom 1997 (2002 record, 549d)",
    bandLabel: "Legacy",
    ...toneTokens("sienna"),
    rhoShort: "2⁵⁴",
    log2Work: 54,
  },
  secp112r1: {
    curveName: "secp112r1",
    specAlias: "SEC 2",
    useCase: "Cluster benchmark · 2009 record on 200 PS3s",
    mobileSummary: "Cluster benchmark (2009 PS3 record)",
    bandLabel: "Legacy",
    ...toneTokens("terracotta"),
    rhoShort: "2⁵⁶",
    log2Work: 56,
  },
  curve125: {
    curveName: "Curve125",
    specAlias: "p = 2¹²⁵ − 9",
    useCase: "Montgomery / Edwards NUMS (h = 4)",
    mobileSummary: "Montgomery / Edwards NUMS (h = 4)",
    bandLabel: "Legacy",
    ...toneTokens("copper"),
    rhoShort: "~2⁶¹",
    rhoApprox: true,
    log2Work: 61,
  },
  "eccp-131": {
    curveName: "ECCp-131",
    specAlias: "Certicom 1997",
    useCase: "Certicom 1997 · unsolved in literature",
    mobileSummary: "Certicom 1997 (unsolved challenge)",
    bandLabel: "Legacy",
    ...toneTokens("vermilion"),
    rhoShort: "2⁶⁵",
    log2Work: 65,
  },
  secp144k1: {
    curveName: "secp144k1",
    specAlias: "Koblitz GLV",
    useCase: "Koblitz y² = x³ + 7 · order-3 GLV",
    mobileSummary: "Koblitz y² = x³ + 7 (GLV)",
    bandLabel: "Legacy",
    ...toneTokens("cinnabar"),
    rhoShort: "~2⁷¹",
    rhoApprox: true,
    log2Work: 71,
  },
  p160: {
    curveName: "P-160",
    specAlias: "secp160r1",
    useCase: "Historic SEC 2 160-bit curve",
    mobileSummary: "Historic 160-bit SEC 2 curve",
    bandLabel: "Legacy",
    ...toneTokens("carmine"),
    rhoShort: "2⁸⁰",
    log2Work: 80,
  },
  p192: {
    curveName: "P-192",
    specAlias: "NIST secp192r1",
    useCase: "Retired NIST TLS curve",
    mobileSummary: "Retired NIST TLS curve",
    bandLabel: "Legacy",
    ...toneTokens("garnet"),
    rhoShort: "2⁹⁶",
    log2Work: 96,
  },
  fourq: {
    curveName: "FourQ",
    specAlias: "Costello-Longa · h=392",
    useCase: "Twisted Edwards Q-curve over GF((2¹²⁷ − 1)²), 4D GLV-GLS",
    mobileSummary: "GF(p²) Q-curve · 4D GLV-GLS · SchnorrQ",
    bandLabel: "Production",
    ...toneTokens("rose"),
    rhoShort: "~2¹²²",
    rhoApprox: true,
    log2Work: 122,
  },
  ed25519: {
    curveName: "Ed25519 / X25519",
    specAlias: "Curve25519",
    useCase: "Signal, SSH, WireGuard, TLS key exchange",
    mobileSummary: "SSH · Signal · WireGuard · TLS",
    bandLabel: "Production",
    ...toneTokens("rose"),
    rhoShort: "2¹²⁶",
    log2Work: 126,
  },
  secp256k1: {
    curveName: "secp256k1",
    specAlias: null,
    useCase: "Bitcoin, Ethereum",
    mobileSummary: "Bitcoin · Ethereum",
    bandLabel: "Production",
    ...toneTokens("burgundy"),
    rhoShort: "2¹²⁸",
    log2Work: 128,
  },
  p256: {
    curveName: "P-256",
    specAlias: "NIST secp256r1",
    useCase: "HTTPS / TLS, WebAuthn, Passkeys",
    mobileSummary: "HTTPS / TLS · WebAuthn · Passkeys",
    bandLabel: "Production",
    ...toneTokens("plum"),
    rhoShort: "2¹²⁸",
    log2Work: 128,
  },
  brainpoolp256r1: {
    curveName: "BrainpoolP256r1",
    specAlias: "RFC 5639",
    useCase: "European eID, German BSI, verifiable random prime",
    mobileSummary: "European eID · BSI · random prime",
    bandLabel: "Production",
    ...toneTokens("mulberry"),
    rhoShort: "2¹²⁸",
    log2Work: 128,
  },
  p384: {
    curveName: "P-384",
    specAlias: "NIST secp384r1",
    useCase: "TLS, CNSA 1.0, high-assurance systems",
    mobileSummary: "TLS · CNSA 1.0 · high-assurance",
    bandLabel: "Production",
    ...toneTokens("amethyst"),
    rhoShort: "2¹⁹²",
    log2Work: 192,
  },
  ed448: {
    curveName: "Ed448 / X448",
    specAlias: "Curve448",
    useCase: "TLS 1.3, Goldilocks EdDSA & X448 key exchange",
    mobileSummary: "TLS 1.3 · Curve448 EdDSA / X448",
    bandLabel: "Production",
    ...toneTokens("indigo"),
    rhoShort: "2²²³",
    log2Work: 223,
  },
  p521: {
    curveName: "P-521",
    specAlias: "NIST secp521r1",
    useCase: "Mersenne prime p = 2⁵²¹ − 1, maximum-margin NIST PKI",
    mobileSummary: "NIST Mersenne 521-bit PKI",
    bandLabel: "Production",
    ...toneTokens("prussian"),
    rhoShort: "2²⁶¹",
    log2Work: 261,
  },
  // Pairing-friendly parallel track (18 curves: 15 above Production Use Line + 3 canaries)
  "ss-36": {
    curveName: "SS-36",
    specAlias: null,
    useCase: "Supersingular k=2 · in-browser warm-up",
    mobileSummary: "Supersingular k=2 · browser warm-up",
    bandLabel: "Warm-up",
    ...toneTokens("teal"),
    rhoShort: "2¹⁸",
    log2Work: 18,
    embeddingDegree: 2,
  },
  "ss-52": {
    curveName: "SS-52",
    specAlias: null,
    useCase: "Supersingular k=2 · browser or native CPU",
    mobileSummary: "Supersingular k=2 · browser or CPU",
    bandLabel: "Sprint",
    ...toneTokens("forest"),
    rhoShort: "2²⁶",
    log2Work: 26,
    embeddingDegree: 2,
  },
  "ss-128": {
    curveName: "SS-128",
    specAlias: null,
    useCase: "Supersingular k=2 · 256-bit target field",
    mobileSummary: "Supersingular k=2 · 256-bit field",
    bandLabel: "Marathon",
    ...toneTokens("ochre"),
    rhoShort: "~2³⁴",
    rhoApprox: true,
    log2Work: 34,
    embeddingDegree: 2,
    secondaryFrontLabel: "63-bit curve subgroup vs. ~34-bit NFS precomp (256-bit target field)",
    pairingComparison: {
      groupBits: 63,
      targetBits: 34,
      targetLabel: "NFS on 256-bit GF(p²)",
    },
  },
  "ss-192": {
    curveName: "SS-192",
    specAlias: null,
    useCase: "Supersingular k=2 · 384-bit target field",
    mobileSummary: "Supersingular k=2 · 384-bit field",
    bandLabel: "Marathon",
    ...toneTokens("ochre"),
    rhoShort: "~2⁴²",
    rhoApprox: true,
    log2Work: 42,
    embeddingDegree: 2,
    secondaryFrontLabel: "95-bit curve subgroup vs. ~42-bit NFS precomp (384-bit target field)",
    pairingComparison: {
      groupBits: 95,
      targetBits: 42,
      targetLabel: "NFS on 384-bit GF(p²)",
    },
  },
  "ss-256": {
    curveName: "SS-256",
    specAlias: null,
    useCase: "Supersingular k=2 · 512-bit target field",
    mobileSummary: "Supersingular k=2 · 512-bit field",
    bandLabel: "Legacy",
    ...toneTokens("amber"),
    rhoShort: "~2⁴⁹",
    rhoApprox: true,
    log2Work: 49,
    embeddingDegree: 2,
    secondaryFrontLabel: "127-bit curve subgroup vs. ~49-bit NFS precomp (512-bit target field)",
    pairingComparison: {
      groupBits: 127,
      targetBits: 49,
      targetLabel: "NFS on 512-bit GF(p²)",
    },
  },
  "bn-96": {
    curveName: "BN-96",
    specAlias: "k=12 · GLV",
    useCase: "Barreto-Naehrig k=12 · 1,141-bit target field (G₁-limited)",
    mobileSummary: "Barreto-Naehrig k=12 · G₁-limited",
    bandLabel: "Marathon",
    ...toneTokens("amber"),
    rhoShort: "~2⁴⁷",
    rhoApprox: true,
    log2Work: 47,
    embeddingDegree: 12,
    secondaryFrontLabel: "~47-bit GLV+neg curve subgroup vs. ~62-bit NFS (1,141-bit target field)",
    pairingComparison: {
      groupBits: 47,
      targetBits: 62,
      targetLabel: "NFS on 1,141-bit GF(p¹²)",
    },
  },
  "mnt4-126": {
    curveName: "MNT4-126",
    specAlias: null,
    useCase: "Ordinary k=4 · 503-bit target field",
    mobileSummary: "Ordinary k=4 · 503-bit field",
    bandLabel: "Legacy",
    ...toneTokens("sienna"),
    rhoShort: "~2⁵²",
    rhoApprox: true,
    log2Work: 52,
    embeddingDegree: 4,
    secondaryFrontLabel: "63-bit curve subgroup vs. ~52-bit NFS precomp (503-bit target field)",
    pairingComparison: {
      groupBits: 63,
      targetBits: 52,
      targetLabel: "NFS on 503-bit GF(p⁴)",
    },
  },
  "mnt6-124": {
    curveName: "MNT6-124",
    specAlias: null,
    useCase: "Ordinary k=6 · 744-bit field",
    mobileSummary: "Ordinary k=6 · 744-bit field",
    bandLabel: "Legacy",
    ...toneTokens("terracotta"),
    rhoShort: "~2⁵⁴",
    rhoApprox: true,
    log2Work: 54,
    embeddingDegree: 6,
    secondaryFrontLabel: "62-bit curve subgroup vs. ~54-bit Special exTNFS (744-bit target field)",
    pairingComparison: {
      groupBits: 62,
      targetBits: 54,
      targetLabel: "Special exTNFS on 744-bit GF(p⁶)",
    },
  },
  "ss-320": {
    curveName: "SS-320",
    specAlias: null,
    useCase: "Supersingular k=2 · 640-bit target field",
    mobileSummary: "Supersingular k=2 · 640-bit field",
    bandLabel: "Legacy",
    ...toneTokens("terracotta"),
    rhoShort: "~2⁵⁵",
    rhoApprox: true,
    log2Work: 55,
    embeddingDegree: 2,
    secondaryFrontLabel: "159-bit curve subgroup vs. ~55-bit NFS precomp (640-bit target field)",
    pairingComparison: {
      groupBits: 159,
      targetBits: 55,
      targetLabel: "NFS on 640-bit GF(p²)",
    },
  },
  "cp3-240": {
    curveName: "CP3-240",
    specAlias: "D=7",
    useCase: "Cocks-Pinch k=3 · 720-bit field",
    mobileSummary: "Cocks-Pinch k=3 · 720-bit field",
    bandLabel: "Legacy",
    ...toneTokens("copper"),
    rhoShort: "~2⁵⁷",
    rhoApprox: true,
    log2Work: 57,
    embeddingDegree: 3,
    secondaryFrontLabel: "59-bit curve subgroup vs. ~57-bit general NFS precomp (720-bit target field)",
    pairingComparison: {
      groupBits: 59,
      targetBits: 57,
      targetLabel: "NFS on 720-bit GF(p³)",
    },
  },
  "mnt6-159": {
    curveName: "MNT6-159",
    specAlias: null,
    useCase: "Ordinary k=6 · 954-bit field",
    mobileSummary: "Ordinary k=6 · 954-bit field",
    bandLabel: "Legacy",
    ...toneTokens("vermilion"),
    rhoShort: "~2⁵⁸",
    rhoApprox: true,
    log2Work: 58,
    embeddingDegree: 6,
    secondaryFrontLabel: "79-bit curve subgroup vs. ~58-bit Special exTNFS (954-bit target field)",
    pairingComparison: {
      groupBits: 79,
      targetBits: 58,
      targetLabel: "Special exTNFS on 954-bit GF(p⁶)",
    },
  },
  "ss-384": {
    curveName: "SS-384",
    specAlias: null,
    useCase: "Supersingular k=2 · 768-bit target field",
    mobileSummary: "Supersingular k=2 · 768-bit field",
    bandLabel: "Legacy",
    ...toneTokens("cinnabar"),
    rhoShort: "~2⁶⁰",
    rhoApprox: true,
    log2Work: 60,
    embeddingDegree: 2,
    secondaryFrontLabel: "191-bit curve subgroup vs. ~60-bit NFS precomp (768-bit target field)",
    pairingComparison: {
      groupBits: 191,
      targetBits: 60,
      targetLabel: "NFS on 768-bit GF(p²)",
    },
  },
  "bls12-184": {
    curveName: "BLS12-184",
    specAlias: null,
    useCase: "Mini-BLS12 k=12 · 2,208-bit field",
    mobileSummary: "Mini-BLS12 k=12 · 124-bit G1",
    bandLabel: "Legacy",
    ...toneTokens("cinnabar"),
    rhoShort: "~2⁶¹",
    rhoApprox: true,
    log2Work: 61,
    embeddingDegree: 12,
    secondaryFrontLabel: "~61-bit GLV rho (124-bit G₁) vs. ~74-bit Special exTNFS (2,208-bit GF(p¹²))",
    pairingComparison: {
      groupBits: 61,
      targetBits: 74,
      targetLabel: "Special exTNFS on 2,208-bit GF(p¹²)",
    },
  },
  "bn-128": {
    curveName: "BN-128",
    specAlias: null,
    useCase: "Barreto-Naehrig k=12 · 1,536-bit target field",
    mobileSummary: "Barreto-Naehrig k=12 · 1,536-bit field",
    bandLabel: "Legacy",
    ...toneTokens("carmine"),
    rhoShort: "2⁶⁴",
    log2Work: 64,
    embeddingDegree: 12,
  },
  "ss-512": {
    curveName: "SS-512",
    specAlias: "PBC Type-A scale",
    useCase: "Supersingular k=2 · 1,024-bit field",
    mobileSummary: "Supersingular k=2 · 1,024-bit field",
    bandLabel: "Legacy",
    ...toneTokens("garnet"),
    rhoShort: "~2⁷⁰",
    rhoApprox: true,
    log2Work: 70,
    embeddingDegree: 2,
    secondaryFrontLabel: "255-bit curve subgroup vs. ~70-bit NFS precomp (1,024-bit target field)",
    pairingComparison: {
      groupBits: 255,
      targetBits: 70,
      targetLabel: "NFS on 1,024-bit GF(p²)",
    },
  },
  "mnt4-298": {
    curveName: "MNT4-298",
    specAlias: "libsnark",
    useCase: "Retired libsnark k=4 · 1,192-bit field",
    mobileSummary: "Retired libsnark k=4 · 1,192-bit field",
    bandLabel: "Legacy",
    ...toneTokens("garnet"),
    rhoShort: "~2⁷⁵",
    rhoApprox: true,
    log2Work: 75,
    embeddingDegree: 4,
    secondaryFrontLabel: "149-bit curve subgroup vs. ~75-bit 4D Tower-NFS/STNFS (1,192-bit target field)",
    pairingComparison: {
      groupBits: 149,
      targetBits: 75,
      targetLabel: "Tower-NFS on 1,192-bit GF(p⁴)",
    },
  },
  "bls12-256": {
    curveName: "BLS12-256",
    specAlias: null,
    useCase: "Mini-BLS12 k=12 · 3,070-bit field",
    mobileSummary: "Mini-BLS12 k=12 · 172-bit G1 subgroup",
    bandLabel: "Legacy",
    ...toneTokens("rose"),
    rhoShort: "~2⁸⁵",
    rhoApprox: true,
    log2Work: 85,
    embeddingDegree: 12,
    secondaryFrontLabel: "85-bit curve subgroup (GLV-6 rho) vs. ~100-bit Special exTNFS (3,070-bit target field)",
    pairingComparison: {
      groupBits: 85,
      targetBits: 100,
      targetLabel: "Special exTNFS on 3,070-bit GF(p¹²)",
    },
  },
  bn254: {
    curveName: "BN254",
    specAlias: "alt_bn128",
    useCase: "Ethereum ecPairing (EIP-196/197), Groth16 zk-SNARKs",
    mobileSummary: "Ethereum EIP-196/197 · Groth16",
    bandLabel: "Production",
    ...toneTokens("burgundy"),
    rhoShort: "~2¹⁰⁰",
    rhoApprox: true,
    log2Work: 100,
    embeddingDegree: 12,
    secondaryFrontLabel: "127-bit curve subgroup vs. ~100-bit exTNFS (3,044-bit target field)",
    pairingComparison: {
      groupBits: 127,
      targetBits: 100,
      targetLabel: "exTNFS on 3,044-bit GF(p¹²)",
    },
  },
  "bls12-381": {
    curveName: "BLS12-381",
    specAlias: null,
    useCase: "drand quicknet, Ethereum Consensus, Zcash, Filecoin",
    mobileSummary: "drand · Ethereum · Zcash · Filecoin",
    bandLabel: "Production",
    ...toneTokens("plum"),
    rhoShort: "~2¹²⁴",
    rhoApprox: true,
    log2Work: 124,
    embeddingDegree: 12,
    secondaryFrontLabel: "127-bit curve subgroup vs. ~124-bit Special exTNFS (4,569-bit target field)",
    pairingComparison: {
      groupBits: 127,
      targetBits: 124,
      targetLabel: "Special exTNFS on 4,569-bit GF(p¹²)",
    },
  },
  "bls24-509": {
    curveName: "BLS24-509",
    specAlias: null,
    useCase: "k=24 recursive zk-SNARKs",
    mobileSummary: "High-margin k=24 zk-SNARKs",
    bandLabel: "Production",
    ...toneTokens("indigo"),
    rhoShort: "~2¹⁸⁵",
    rhoApprox: true,
    log2Work: 185,
    embeddingDegree: 24,
    secondaryFrontLabel: "204-bit curve subgroup vs. ~185-bit Special exTNFS (12,205-bit target field)",
    pairingComparison: {
      groupBits: 204,
      targetBits: 185,
      targetLabel: "Special exTNFS on 12,205-bit GF(p²⁴)",
    },
  },
};

/**
 * Returns the base-10 exponent for a rough order-of-magnitude comparison against
 * a 256-bit curve given the visitor's observed browser ops/sec rate.
 */
export function yearsToCrackBitcoinExp(opsPerSec: number): number {
  const rate = Math.max(10_000, opsPerSec);
  const yearsLog10 = Math.log10(4.26e38) - Math.log10(rate) - Math.log10(3.15576e7);
  return Math.max(20, Math.round(yearsLog10));
}
