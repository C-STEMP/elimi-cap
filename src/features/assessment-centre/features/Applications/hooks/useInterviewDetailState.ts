"use client";

import { useState, useMemo } from "react";
import { useGetApplications } from "@/features/assessment-centre/features/Applications/hooks";
import {
  useGetCentreInterviewDetail,
  useGetCentreInterviewBookings,
  useGetCentrePanels,
  useGetCentreStaff,
  useGetCentreProfile,
  useScheduleCentreInterviewFromTemplate,
} from "@/src/features/shared/centre/hooks";
import { useGetAllTrades } from "@/src/features/shared/reference/hooks";
import { type InterviewRowData } from "../components/ViewInterviewDetailModal";

export function useInterviewDetailState(interview: InterviewRowData) {
  const { data: schedulableApplications = [] } = useGetApplications({
    interviewSchedulable: true,
  });
  const { data: interviewDetail } = useGetCentreInterviewDetail(interview.id);
  const { data: bookings = [] } = useGetCentreInterviewBookings();
  const { data: panels = [] } = useGetCentrePanels();
  const { data: staff = [] } = useGetCentreStaff();
  const { data: centreProfile } = useGetCentreProfile();
  const { data: availableTrades = [] } = useGetAllTrades();
  const scheduleFromTemplateMutation = useScheduleCentreInterviewFromTemplate();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTrade, setSelectedTrade] = useState<string>("All");
  const [selectedAssessmentType, setSelectedAssessmentType] = useState<string>("All");
  const [selectedStage, setSelectedStage] = useState<string>("All");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
  const [candidateToAddId, setCandidateToAddId] = useState<string>("");

  const resolvedPanel = useMemo(() => {
    if (interviewDetail?.panel) return interviewDetail.panel;
    if (interviewDetail?.panelId) {
      return panels.find((p) => p.id === interviewDetail.panelId) || null;
    }
    return null;
  }, [interviewDetail, panels]);

  const findStaffMatch = (assessorIdOrName?: string) => {
    if (!assessorIdOrName) return null;
    return (
      staff.find(
        (s) =>
          s.id === assessorIdOrName ||
          s.name?.toLowerCase() === assessorIdOrName.toLowerCase(),
      ) || null
    );
  };

  const leadAssessor = useMemo(() => {
    const member = resolvedPanel?.members?.find((m) => m.isLead);
    const match = findStaffMatch(member?.assessorId || interview.leadPanelist);
    return {
      name: member?.name || match?.name || interview.leadPanelist || "Lead Panelist",
      email: (member as any)?.email || match?.email || "",
      avatar: (member as any)?.photo?.url || (match as any)?.photo?.url || (match as any)?.avatar || undefined,
    };
  }, [resolvedPanel, interview.leadPanelist, staff]);

  const memberAssessor = useMemo(() => {
    const member = resolvedPanel?.members?.find((m) => !m.isLead && !m.isObserver);
    const match = findStaffMatch(member?.assessorId || interview.panelMember);
    return {
      name: member?.name || match?.name || interview.panelMember || "Panel Member",
      email: (member as any)?.email || match?.email || "",
      avatar: (member as any)?.photo?.url || (match as any)?.photo?.url || (match as any)?.avatar || undefined,
    };
  }, [resolvedPanel, interview.panelMember, staff]);

  const ivAssessor = useMemo(() => {
    const member = resolvedPanel?.members?.find((m) => m.isObserver);
    const match = findStaffMatch(member?.assessorId || interview.internalVerifier);
    return {
      name: member?.name || match?.name || interview.internalVerifier || "Internal Verifier",
      email: (member as any)?.email || match?.email || "",
      avatar: (member as any)?.photo?.url || (match as any)?.photo?.url || (match as any)?.avatar || undefined,
    };
  }, [resolvedPanel, interview.internalVerifier, staff]);

  const interviewBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.centreInterviewId === interview.id && b.status !== "cancelled",
      ),
    [bookings, interview.id],
  );

  const candidatesList = useMemo(() => {
    return interviewBookings.map((b) => {
      const candidateName =
        b.candidate?.name ||
        `${(b.candidate as any)?.firstName || ""} ${(b.candidate as any)?.lastName || ""}`.trim() ||
        "Candidate";
      const trade = b.application?.trade?.name || b.application?.type || "General Trade";
      const stage =
        b.application?.currentStageKey === "interview"
          ? "Interview Stage"
          : b.application?.currentStageKey === "folder_arrangement"
            ? "Folder Arrangement"
            : b.application?.currentStageKey
              ? b.application.currentStageKey.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase())
              : "Interview Stage";
      const dateObj = b.scheduledAt ? new Date(b.scheduledAt) : new Date();
      return {
        id: b.application?.id || b.id,
        candidateName,
        trade,
        assessmentType: b.application?.type?.toUpperCase() || "RPL",
        stage,
        interviewDate: dateObj.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }),
        interviewTime: dateObj.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
      };
    });
  }, [interviewBookings]);

  const alreadyBookedAppIds = useMemo(() => {
    const ids = new Set<string>();
    bookings.forEach((b) => {
      if (b.status === "cancelled") return;
      const appId = b.application?.id || (b as unknown as { applicationId?: string }).applicationId;
      if (appId) ids.add(appId);
    });
    return ids;
  }, [bookings]);

  const canAddCandidates = Boolean(
    (interviewDetail?.panelId || interview.panelId || resolvedPanel?.id) &&
      (interviewDetail?.scheduledAt || interview.scheduledAt),
  );

  // Backed directly by GET /applications?interviewSchedulable=true (RPL in-progress
  // at folder_arrangement or interview with no seated sitting).
  const eligibleToAddOptions = useMemo(() => {
    return schedulableApplications
      .filter((app) => !alreadyBookedAppIds.has(app.id))
      .map((app) => {
        const rec = app as unknown as {
          id: string;
          candidate?: { name?: string; firstName?: string; lastName?: string };
          trade?: { name?: string } | string;
        };
        const name =
          rec.candidate?.name ||
          `${rec.candidate?.firstName || ""} ${rec.candidate?.lastName || ""}`.trim() ||
          "Candidate";
        const tradeName =
          (typeof rec.trade === "object" ? rec.trade?.name : rec.trade) ||
          "General";
        return {
          label: `${name} — ${tradeName}`,
          value: rec.id,
        };
      });
  }, [schedulableApplications, alreadyBookedAppIds]);

  const handleAddCandidateToInterview = async () => {
    if (!candidateToAddId || !canAddCandidates) return;
    const templateScheduledAt =
      interviewDetail?.scheduledAt || interview.scheduledAt || undefined;
    const rawMode = (interviewDetail?.mode || interview.mode || "").toLowerCase();
    const isOnlineMode = rawMode === "online" || rawMode === "virtual";
    const resolvedLocation =
      interviewDetail?.location ||
      (interviewDetail?.useCentreAddress
        ? centreProfile?.formattedAddress || centreProfile?.address?.address
        : undefined) ||
      undefined;
    const resolvedLink = interviewDetail?.link || interview.link || undefined;
    try {
      await scheduleFromTemplateMutation.mutateAsync({
        templateId: interview.id,
        payload: {
          applicationId: candidateToAddId,
          ...(templateScheduledAt ? { scheduledAt: templateScheduledAt } : {}),
          ...(rawMode
            ? {
                mode: isOnlineMode ? "online" : "physical",
                ...(isOnlineMode
                  ? { ...(resolvedLink ? { link: resolvedLink } : {}) }
                  : {
                      ...(resolvedLocation ? { location: resolvedLocation } : {}),
                      useCentreAddress: Boolean(
                        interviewDetail?.useCentreAddress ?? interview.useCentreAddress,
                      ),
                    }),
              }
            : {}),
        },
      });
      setCandidateToAddId("");
    } catch {
      // handled by mutation hook
    }
  };

  const tradeOptions = useMemo(() => {
    const set = new Set<string>();
    candidatesList.forEach((c) => { if (c.trade) set.add(c.trade); });
    availableTrades.forEach((t: { name: string }) => set.add(t.name));
    return Array.from(set).filter(Boolean);
  }, [candidatesList, availableTrades]);

  const stageOptions = useMemo(() => {
    const set = new Set<string>();
    candidatesList.forEach((c) => { if (c.stage) set.add(c.stage); });
    return Array.from(set).filter(Boolean);
  }, [candidatesList]);

  const filteredCandidates = useMemo(() => {
    return candidatesList.filter((c) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery.trim() ||
        c.candidateName.toLowerCase().includes(q) ||
        c.trade.toLowerCase().includes(q) ||
        c.stage.toLowerCase().includes(q);
      const matchesTrade = selectedTrade === "All" || c.trade.toLowerCase() === selectedTrade.toLowerCase();
      const matchesType = selectedAssessmentType === "All" || c.assessmentType.toLowerCase() === selectedAssessmentType.toLowerCase();
      const matchesStage = selectedStage === "All" || c.stage.toLowerCase().includes(selectedStage.toLowerCase());
      return matchesSearch && matchesTrade && matchesType && matchesStage;
    });
  }, [candidatesList, searchQuery, selectedTrade, selectedAssessmentType, selectedStage]);

  const toggleSelectAll = () => {
    setSelectedCandidateIds(
      selectedCandidateIds.length === filteredCandidates.length ? [] : filteredCandidates.map((c) => c.id)
    );
  };

  const toggleSelectRow = (id: string) => {
    setSelectedCandidateIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  return {
    interviewDetail,
    centreProfile,
    leadAssessor,
    memberAssessor,
    ivAssessor,
    searchQuery,
    setSearchQuery,
    selectedTrade,
    setSelectedTrade,
    selectedAssessmentType,
    setSelectedAssessmentType,
    selectedStage,
    setSelectedStage,
    viewMode,
    setViewMode,
    selectedCandidateIds,
    tradeOptions,
    stageOptions,
    filteredCandidates,
    toggleSelectAll,
    toggleSelectRow,
    candidateToAddId,
    setCandidateToAddId,
    canAddCandidates,
    eligibleToAddOptions,
    handleAddCandidateToInterview,
    isAddingCandidate: scheduleFromTemplateMutation.isPending,
  };
}
