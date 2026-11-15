import type {
  CertificateKind,
  CertificateRecord,
  CertificateVerification,
  OwnPortfolio,
  PublicPortfolio,
} from "./api";

export type CertificateView = {
  record: CertificateRecord;
  title: string;
  objectives: string[];
  projects: Array<{ title: string; repo_url: string; live_url: string }>;
  revokedReason: string;
};

export const NON_AFFILIATION =
  "Cohort Learn is not affiliated with the vendor. This certificate shows work aligned to the published objectives of the vendor exam; it is not a vendor-issued credential.";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function issuedLabel(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function shortIssued(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${String(date.getUTCDate()).padStart(2, "0")} ${MONTHS[date.getUTCMonth()].slice(0, 3)} ${date.getUTCFullYear()}`;
}

export function certificateKindLabel(kind: CertificateKind | string): string {
  if (kind === "level") return "Level certificate";
  if (kind === "exam") return "Platform exam";
  if (kind === "track") return "Track certificate";
  return "Certificate";
}

export function certificateKindRule(kind: CertificateKind | string): string {
  if (kind === "level") return "Every unit complete and every project approved.";
  if (kind === "exam") return "Proctored platform exam passed, flag review cleared, level projects approved.";
  if (kind === "track") return "All four levels complete and the capstone project approved.";
  return "";
}

export function verifyPath(publicId: string): string {
  return `/verify/${encodeURIComponent(publicId)}`;
}

export function fallbackTitle(record: CertificateRecord): string {
  if (record.kind === "exam" && record.exam_code) {
    return `Cohort Certified · ${record.exam_code}`;
  }
  if (record.kind === "track") return "Cohort Learn track certificate";
  if (record.kind === "level") return "Cohort Learn level certificate";
  return "Cohort Learn certificate";
}

export function buildCertificateView(
  record: CertificateRecord,
  verification?: CertificateVerification | null,
): CertificateView {
  return {
    record,
    title: verification?.title || fallbackTitle(record),
    objectives: verification?.aligned_objectives ?? [],
    projects: verification?.projects ?? [],
    revokedReason: verification?.revoked_reason ?? "",
  };
}

export function linkedInUrl(input: {
  title: string;
  publicId: string;
  issuedAt: string;
  verifyUrl: string;
}): string {
  const date = new Date(input.issuedAt);
  const year = Number.isNaN(date.getTime()) ? "" : String(date.getUTCFullYear());
  const month = Number.isNaN(date.getTime()) ? "" : String(date.getUTCMonth() + 1);
  const params = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: input.title,
    organizationName: "Cohort Learn",
    issueYear: year,
    issueMonth: month,
    certUrl: input.verifyUrl,
    certId: input.publicId,
  });
  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

export function openBadgeCredential(input: {
  verification: CertificateVerification;
  verifyUrl: string;
  issuedTo?: string;
}) {
  const { verification, verifyUrl } = input;
  return {
    "@context": [
      "https://www.w3.org/ns/credentials/v2",
      "https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json",
    ],
    id: verifyUrl,
    type: ["VerifiableCredential", "OpenBadgeCredential"],
    issuer: {
      id: "https://cohort.learn",
      type: "Profile",
      name: "Cohort Learn",
      url: "https://cohort.learn",
    },
    issuanceDate: verification.issued_at,
    name: verification.title,
    credentialSubject: {
      id: input.issuedTo ?? verification.public_id,
      type: ["AchievementSubject"],
      achievement: {
        id: verifyUrl,
        type: ["Achievement"],
        name: verification.title,
        description:
          verification.aligned_objectives.length > 0
            ? `Aligned to: ${verification.aligned_objectives.join("; ")}`
            : "A Cohort Learn certificate earned through assessed work.",
        criteria: { narrative: "Earned by completing the assessed work for this credential." },
        alignment: verification.aligned_objectives.map((objective, index) => ({
          type: ["Alignment"],
          targetName: objective,
          targetUrl: verifyUrl,
          targetType: "CFItem",
          targetFramework: "Published vendor objectives",
          alignmentType: "alignsTo",
          id: `${verifyUrl}#objective-${index + 1}`,
        })),
      },
    },
    credentialStatus: {
      type: "1EdTechRevocationList",
      id: `${verifyUrl}#status`,
      status: verification.status,
    },
    evidence: verification.projects.map(project => ({
      type: ["Evidence"],
      name: project.title,
      id: project.repo_url,
      narrative: project.live_url || project.repo_url,
    })),
    proof: {
      type: "DataIntegrityProof",
      cryptosuite: "eddsa-rdfc-2022",
      created: verification.issued_at,
      proofPurpose: "assertionMethod",
      verificationMethod: "https://cohort.learn/issuer#key-1",
    },
  };
}

export function suggestSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 40) || "portfolio"
  );
}

export function isSlugValid(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 50;
}

/* --------------------------------------------------------------- demo data */

const demoObjectives = [
  "1.1 Compare and contrast security controls across the stack",
  "2.3 Apply authentication and session hardening",
  "3.1 Read and explain network traffic at the application layer",
  "4.2 Harden a database using least privilege",
  "5.4 Respond to an incident with a documented timeline",
];

const demoProjects = [
  {
    title: "Hardened notes service",
    repo_url: "https://github.com/ama-nyarko/hardened-notes",
    live_url: "https://notes.ama.dev",
  },
  {
    title: "Query planner playground",
    repo_url: "https://github.com/ama-nyarko/query-planner",
    live_url: "",
  },
  {
    title: "Cohort capstone: clinic intake",
    repo_url: "https://github.com/ama-nyarko/clinic-intake",
    live_url: "https://intake.ama.dev",
  },
];

export const demoCertificateRecords: CertificateRecord[] = [
  {
    id: "cert-level-1",
    public_id: "CHT-SEC-2027-04821",
    kind: "level",
    track_id: "track-cyber",
    level_id: "level-cyber-1",
    exam_code: "",
    issued_at: "2026-11-12T09:20:00Z",
    status: "valid",
  },
  {
    id: "cert-exam-1",
    public_id: "CHT-EXP-2026-01188",
    kind: "exam",
    track_id: "track-cyber",
    level_id: "level-cyber-2",
    exam_code: "SE-CERT-01",
    issued_at: "2026-08-04T15:05:00Z",
    status: "revoked",
  },
  {
    id: "cert-track-1",
    public_id: "CHT-SEC-TRK-2026-00907",
    kind: "track",
    track_id: "track-cyber",
    level_id: null,
    exam_code: "",
    issued_at: "2026-06-19T11:40:00Z",
    status: "valid",
  },
];

export const demoVerifications: Record<string, CertificateVerification> = {
  "CHT-SEC-2027-04821": {
    public_id: "CHT-SEC-2027-04821",
    learner_name: "Ama Nyarko",
    title: "Cybersecurity Core Skills · Level 1",
    issued_at: "2026-11-12T09:20:00Z",
    status: "valid",
    aligned_objectives: demoObjectives.slice(0, 4),
    non_affiliation: NON_AFFILIATION,
    projects: demoProjects.slice(0, 2),
  },
  "CHT-EXP-2026-01188": {
    public_id: "CHT-EXP-2026-01188",
    learner_name: "Ama Nyarko",
    title: "Cohort Certified · Security Fundamentals",
    issued_at: "2026-08-04T15:05:00Z",
    status: "revoked",
    aligned_objectives: demoObjectives,
    non_affiliation: NON_AFFILIATION,
    projects: demoProjects,
    revoked_reason:
      "Revoked after a proctoring review found the exam attempted outside the allowed environment.",
  },
  "CHT-SEC-TRK-2026-00907": {
    public_id: "CHT-SEC-TRK-2026-00907",
    learner_name: "Ama Nyarko",
    title: "Cybersecurity Engineering · Track",
    issued_at: "2026-06-19T11:40:00Z",
    status: "valid",
    aligned_objectives: demoObjectives,
    non_affiliation: NON_AFFILIATION,
    projects: demoProjects,
  },
};

export const demoCertificateViews: CertificateView[] = demoCertificateRecords.map(record =>
  buildCertificateView(record, demoVerifications[record.public_id]),
);

export const demoOwnPortfolio: OwnPortfolio = {
  slug: "ama-nyarko",
  is_public: true,
  projects: demoProjects.map((project, index) => ({
    id: `demo-project-${index + 1}`,
    unit_id: `demo-unit-${index + 1}`,
    title: project.title,
    repo_url: project.repo_url,
    live_url: project.live_url,
    status: "approved",
  })),
};

export const demoPublicPortfolio: PublicPortfolio = {
  slug: "ama-nyarko",
  learner_name: "Ama Nyarko",
  projects: demoProjects,
  certificates: demoCertificateRecords.filter(record => record.status === "valid"),
};
