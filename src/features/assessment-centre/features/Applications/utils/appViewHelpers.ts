import type { InterviewRowData } from "../components/ViewInterviewDetailModal";
import type { InductionRowData } from "../components/ViewInductionDetailModal";
import { getApplicationLevelLabel } from "@/src/features/shared/applications/utils/rplTradeLevel";

export const FILTER_TABS = [
  "All",
  "Pending",
  "Ongoing",
  "IV Approved",
  "Completed",
  "Archived",
  "Interviews",
  "Induction",
  "Panel",
];

export function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "Pending":
      return "bg-[#F9A825]/10 text-[#F9A825]";
    case "Ongoing":
      return "bg-[#FCE8EB] text-[#A31D38]";
    case "IV Approved":
      return "bg-[#1E7F4C]/10 text-[#1E7F4C]";
    case "Submitted":
    case "Completed":
    case "Approved":
      return "bg-[#1E7F4C]/10 text-[#1E7F4C]";
    case "Archived":
      return "bg-[#E5E7EB] text-[#4B5563]";
    default:
      return "bg-[#E5E7EB] text-[#6B7280]";
  }
}

export function mapInterviewItem(item: any, remotePanels: any[]): InterviewRowData {
  const matchedPanel = item.panel || remotePanels.find((p) => p.id === item.panelId);
  const lead = matchedPanel?.members?.find((m: any) => m.isLead)?.name || "—";
  const member = matchedPanel?.members?.find((m: any) => !m.isLead && !m.isObserver)?.name || "—";
  const iv = matchedPanel?.members?.find((m: any) => m.isObserver)?.name || "—";

  return {
    id: item.id,
    title: item.name,
    description: item.description ?? null,
    panelId: item.panelId ?? matchedPanel?.id ?? null,
    leadPanelist: lead,
    panelMember: member,
    internalVerifier: iv,
    mode: item.mode?.toLowerCase() === "online" ? "Online" : "Physical",
    createdAt: item.createdAt
      ? new Date(item.createdAt).toLocaleDateString("en-US", {
          month: "2-digit", day: "2-digit", year: "numeric",
        })
      : "—",
    scheduledAt: item.scheduledAt || undefined,
    location: item.location || (item.useCentreAddress ? "Centre Address" : "Physical Location"),
    useCentreAddress: Boolean(item.useCentreAddress),
    link: item.link || undefined,
    durationMinutes: item.durationMinutes ?? null,
  };
}

export function mapInductionItem(item: any): InductionRowData {
  const modeLower = item.mode?.toLowerCase();
  const isVirtual = modeLower === "virtual" || modeLower === "online";

  return {
    id: item.id,
    title: item.name || item.title || "Untitled Induction",
    description: item.description || "—",
    mode: isVirtual ? "Virtual" : "Physical",
    createdAt: item.createdAt
      ? new Date(item.createdAt).toLocaleDateString("en-US", {
          month: "2-digit",
          day: "2-digit",
          year: "numeric",
        })
      : "—",
    scheduledAt: item.scheduledAt || undefined,
    scheduledDate: item.scheduledDate || undefined,
    scheduledTime: item.scheduledTime || undefined,
    location:
      item.location ||
      (item.useCentreAddress ? "Centre Address" : "Physical Location"),
    country: item.country || undefined,
    state: item.state || undefined,
    lga: item.lga || undefined,
    streetAddress: item.streetAddress || undefined,
    link: item.link || undefined,
    candidates: Array.isArray(item.candidates) ? item.candidates : [],
    candidatesCount:
      typeof item.candidatesCount === "number"
        ? item.candidatesCount
        : Array.isArray(item.candidates)
          ? item.candidates.length
          : 0,
  };
}

export function isCentrePendingApplication(app: any): boolean {
  if (!app || app.status !== "in_progress") return false;
  return (
    app.currentStageKey === "application_form" ||
    app.currentStageKey === "application_review" ||
    app.stage === "application_form" ||
    app.stage === "application_review"
  );
}

export function canApplicationBeCompleted(app: any): boolean {
  if (!app) return false;
  const raw = app.application || app;

  const status = (raw.status || app.status || "").toLowerCase();
  // If already certified or completed, cannot mark completed again
  if (status === "certified" || status === "completed") return false;
  // If archived, rejected, or withdrawn, cannot mark completed
  if (status === "rejected" || status === "withdrawn" || status === "archived") {
    return false;
  }
  // If pending initial centre review, cannot mark completed
  if (isCentrePendingApplication(app) || isCentrePendingApplication(raw) || status === "pending") {
    return false;
  }

  // An application can be completed if it is IV approved or at certification stage
  const isIvApproved = Boolean(
    app.ivApproved ||
      raw.ivApproved ||
      status === "iv approved" ||
      app.currentStageKey === "certification" ||
      raw.currentStageKey === "certification" ||
      app.stage === "certification" ||
      raw.stage === "certification" ||
      (Array.isArray(app.stages) &&
        app.stages.some(
          (s: any) =>
            (s.stageKey === "internal_verification" || s.stageKey === "iv") &&
            s.status === "successful",
        )) ||
      (Array.isArray(raw.stages) &&
        raw.stages.some(
          (s: any) =>
            (s.stageKey === "internal_verification" || s.stageKey === "iv") &&
            s.status === "successful",
        )),
  );

  return isIvApproved;
}

export function mapApplicationItem(app: any) {
  const rawApp = app as any;
  const formatDate = (dateVal?: any) => {
    if (!dateVal) return "—";
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
    });
  };

  return {
    id: app.id,
    candidateName:
      rawApp.candidate?.name ||
      `${rawApp.candidate?.firstName || ""} ${rawApp.candidate?.lastName || ""}`.trim() ||
      "Candidate",
    photoUrl:
      rawApp.candidate?.photo?.url ||
      rawApp.candidate?.photoAssetId ||
      rawApp.candidate?.avatar ||
      null,
    centreName: rawApp.centre?.name || rawApp.centreId || "—",
    facilitatorName:
      rawApp.facilitator?.name ||
      rawApp.assignedFacilitator?.name ||
      (rawApp.facilitator?.firstName
        ? `${rawApp.facilitator.firstName} ${rawApp.facilitator.lastName || ""}`.trim()
        : null) ||
      "—",
    assessorName:
      rawApp.unitAssessor?.name ||
      rawApp.assessor?.name ||
      rawApp.assignedAssessor?.name ||
      (rawApp.assessor?.firstName
        ? `${rawApp.assessor.firstName} ${rawApp.assessor.lastName || ""}`.trim()
        : null) ||
      rawApp.facilitatorName ||
      rawApp.facilitator?.name ||
      "—",
    internalVerifierName:
      rawApp.internalVerifier?.name ||
      rawApp.assignedInternalVerifier?.name ||
      (rawApp.internalVerifier?.firstName
        ? `${rawApp.internalVerifier.firstName} ${rawApp.internalVerifier.lastName || ""}`.trim()
        : null) ||
      rawApp.verifier?.name ||
      "—",
    trade: rawApp.trade?.name || app.type || "General",
    level: getApplicationLevelLabel(rawApp),
    assessmentType: app.type || "RPL",
    status:
      app.status === "certified"
        ? "Completed"
        : isCentrePendingApplication(rawApp)
        ? "Pending"
        : app.status === "in_progress"
        ? (rawApp.ivApproved ? "IV Approved" : "Ongoing")
        : app.status === "rejected" || app.status === "withdrawn"
        ? "Archived"
        : "Pending",
    ivApproved: Boolean(rawApp.ivApproved),
    currentStageKey: rawApp.currentStageKey || null,
    evidenceSummary:
      rawApp.evidenceSummary &&
      typeof rawApp.evidenceSummary.approved === "number" &&
      typeof rawApp.evidenceSummary.total === "number"
        ? {
            approved: rawApp.evidenceSummary.approved,
            total: rawApp.evidenceSummary.total,
          }
        : null,
    submittedAt: formatDate(rawApp.submittedAt || app.createdAt),
  };
}

export interface PanelRowData {
  id: string;
  name: string;
  description?: string;
  leadAssessor: string;
  panelMembers: string;
  internalVerifier: string;
  assessorsCount: number;
  createdAt: string;
  rawPanel?: any;
}

export function mapPanelItem(panel: any): PanelRowData {
  const members = panel.members || [];
  const lead = members.find((m: any) => m.isLead)?.name || "—";
  const regularMembers = members
    .filter((m: any) => !m.isLead && !m.isObserver)
    .map((m: any) => m.name);
  const iv = members.find((m: any) => m.isObserver)?.name || "—";

  return {
    id: panel.id,
    name: panel.name || "Untitled Panel",
    description: panel.description || "",
    leadAssessor: lead,
    panelMembers: regularMembers.length > 0 ? regularMembers.join(", ") : "—",
    internalVerifier: iv,
    assessorsCount: members.length || (panel.assessorIds?.length || 0),
    createdAt: panel.createdAt
      ? new Date(panel.createdAt).toLocaleDateString("en-US", {
          month: "2-digit",
          day: "2-digit",
          year: "numeric",
        })
      : "—",
    rawPanel: panel,
  };
}
