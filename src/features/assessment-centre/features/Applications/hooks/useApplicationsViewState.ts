"use client";

import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/src/components/ui/toast";
import { reviewApplicationApi } from "@/src/features/shared/applications/api";
import { isDraftApplication } from "@/src/features/shared/applications/utils/applicationStatusDisplay";
import {
  APPLICATION_QUERY_KEYS,
  APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
} from "@/src/features/shared/applications/hooks";
import {
  useApplication,
  useGetApplications,
} from "@/features/assessment-centre/features/Applications/hooks";
import {
  useGetCentreInterviews,
  useGetCentreInductions,
  useGetCentrePanels,
  useDeleteCentreInterview,
  useDeleteCentreInduction,
  useDeleteCentrePanel,
  useBulkCertifyApplications,
} from "@/src/features/shared/centre/hooks";
import {
  mapInterviewItem,
  mapInductionItem,
  mapApplicationItem,
  mapPanelItem,
  canApplicationBeCompleted,
  type PanelRowData,
} from "../utils/appViewHelpers";
import type { InterviewRowData } from "../components/ViewInterviewDetailModal";
import type { InductionRowData } from "../components/ViewInductionDetailModal";

export function useApplicationsViewState(
  externalFilterTab?: string,
  onExternalFilterTabChange?: (tab: string) => void,
) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { forwardToAwardingBody } = useApplication();
  const [internalFilterTab, setInternalFilterTab] = useState<string>("All");

  const activeFilterTab =
    externalFilterTab !== undefined ? externalFilterTab : internalFilterTab;
  const setActiveFilterTab = (tab: string) => {
    if (externalFilterTab !== undefined && onExternalFilterTabChange) {
      onExternalFilterTabChange(tab);
    } else {
      setInternalFilterTab(tab);
    }
  };

  const appQueryParams = useMemo(() => {
    if (activeFilterTab === "IV Approved") {
      return { ivApproved: true, status: "in_progress" as const };
    }
    if (activeFilterTab === "Pending") {
      return { status: "in_progress" as const, stage: "application_form" };
    }
    if (activeFilterTab === "Ongoing") {
      return { status: "in_progress" as const };
    }
    if (activeFilterTab === "Completed") {
      return { status: "certified" as const };
    }
    return undefined;
  }, [activeFilterTab]);

  const { data: remoteApps, isLoading } = useGetApplications(appQueryParams, {
    refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  });
  const { data: remoteInterviews = [], isLoading: isLoadingInterviews } = useGetCentreInterviews();
  const { data: remoteInductions = [], isLoading: isLoadingInductions } = useGetCentreInductions();
  const { data: remotePanels = [], isLoading: isLoadingPanels } = useGetCentrePanels();
  const deleteInterviewMutation = useDeleteCentreInterview();
  const deleteInductionMutation = useDeleteCentreInduction();
  const deletePanelMutation = useDeleteCentrePanel();
  const bulkCertifyMutation = useBulkCertifyApplications();
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [optimisticCertifiedIds, setOptimisticCertifiedIds] = useState<Set<string>>(new Set());
  const [selectedInterviewIds, setSelectedInterviewIds] = useState<string[]>([]);
  const [selectedInductionIds, setSelectedInductionIds] = useState<string[]>([]);
  const [selectedPanelIds, setSelectedPanelIds] = useState<string[]>([]);
  const [viewingInterview, setViewingInterview] = useState<InterviewRowData | null>(null);
  const [editingInterview, setEditingInterview] = useState<InterviewRowData | null>(null);
  const [viewingInduction, setViewingInduction] = useState<InductionRowData | null>(null);
  const [viewingPanel, setViewingPanel] = useState<PanelRowData | null>(null);
  const [editingPanel, setEditingPanel] = useState<PanelRowData | null>(null);
  const [isDeletePanelModalOpen, setIsDeletePanelModalOpen] = useState(false);
  const [panelToDelete, setPanelToDelete] = useState<PanelRowData | null>(null);
  const [isDeletingPanels, setIsDeletingPanels] = useState(false);
  const [isDeleteInductionModalOpen, setIsDeleteInductionModalOpen] = useState(false);
  const [inductionToDelete, setInductionToDelete] = useState<InductionRowData | null>(null);
  const [isDeletingInductions, setIsDeletingInductions] = useState(false);

  const [isApprovePendingModalOpen, setIsApprovePendingModalOpen] = useState(false);
  const [isApprovingPending, setIsApprovingPending] = useState(false);
  const [pendingIdsToApprove, setPendingIdsToApprove] = useState<string[]>([]);

  const panelsList: PanelRowData[] = useMemo(
    () => remotePanels.map(mapPanelItem),
    [remotePanels],
  );

  const filteredPanels = useMemo(() => {
    if (!searchQuery.trim()) return panelsList;
    const q = searchQuery.toLowerCase();
    return panelsList.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.leadAssessor.toLowerCase().includes(q) ||
        p.panelMembers.toLowerCase().includes(q) ||
        p.internalVerifier.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q)),
    );
  }, [panelsList, searchQuery]);

  const interviewsList: InterviewRowData[] = useMemo(
    () => remoteInterviews.map((item) => mapInterviewItem(item, remotePanels)),
    [remoteInterviews, remotePanels],
  );

  const filteredInterviews = useMemo(() => {
    if (!searchQuery.trim()) return interviewsList;
    const q = searchQuery.toLowerCase();
    return interviewsList.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.leadPanelist.toLowerCase().includes(q) ||
        i.panelMember.toLowerCase().includes(q) ||
        i.internalVerifier.toLowerCase().includes(q) ||
        i.mode.toLowerCase().includes(q),
    );
  }, [interviewsList, searchQuery]);

  const inductionsList: InductionRowData[] = useMemo(
    () => remoteInductions.map((item) => mapInductionItem(item)),
    [remoteInductions],
  );

  const filteredInductions = useMemo(() => {
    if (!searchQuery.trim()) return inductionsList;
    const q = searchQuery.toLowerCase();
    return inductionsList.filter(
      (ind) =>
        ind.title.toLowerCase().includes(q) ||
        ind.description.toLowerCase().includes(q) ||
        ind.mode.toLowerCase().includes(q) ||
        (ind.location && ind.location.toLowerCase().includes(q)),
    );
  }, [inductionsList, searchQuery]);

  const [modalFilters, setModalFilters] = useState<{
    assessmentType: string;
    stage: string;
    status: string;
  }>({
    assessmentType: "",
    stage: "",
    status: "All",
  });

  const hasActiveFilters = Boolean(
    modalFilters.assessmentType ||
      modalFilters.stage ||
      (modalFilters.status && modalFilters.status !== "All"),
  );

  const handleResetFilters = () => {
    setModalFilters({
      assessmentType: "",
      stage: "",
      status: "All",
    });
  };

  const applicationsList = useMemo(
    () =>
      (remoteApps ?? [])
        .filter((app) => !isDraftApplication(app))
        .map((app) => {
          if (optimisticCertifiedIds.has(app.id)) {
            return mapApplicationItem({
              ...app,
              status: "certified",
              currentStageKey: "certification",
            });
          }
          return mapApplicationItem(app);
        }),
    [remoteApps, optimisticCertifiedIds],
  );

  const filteredApplications = useMemo(
    () =>
      applicationsList.filter((app) => {
        const matchesTab =
          activeFilterTab === "All" ||
          (activeFilterTab === "IV Approved"
            ? Boolean((app as any).ivApproved || app.status === "IV Approved")
            : app.status === activeFilterTab);

        const matchesModalType =
          !modalFilters.assessmentType ||
          app.assessmentType.toLowerCase() ===
            modalFilters.assessmentType.toLowerCase();

        const matchesModalStatus =
          !modalFilters.status ||
          modalFilters.status === "All" ||
          app.status.toLowerCase() === modalFilters.status.toLowerCase();

        const stageFormatted = modalFilters.stage
          .toLowerCase()
          .replace(/\s+/g, "_");
        const matchesModalStage =
          !modalFilters.stage ||
          (app as any).currentStageKey?.toLowerCase() === stageFormatted ||
          (app as any).stage?.toLowerCase() === modalFilters.stage.toLowerCase();

        const q = searchQuery.toLowerCase();
        const matchesSearch =
          app.candidateName.toLowerCase().includes(q) ||
          app.trade.toLowerCase().includes(q) ||
          app.assessmentType.toLowerCase().includes(q);

        return (
          matchesTab &&
          matchesModalType &&
          matchesModalStatus &&
          matchesModalStage &&
          matchesSearch
        );
      }),
    [applicationsList, activeFilterTab, modalFilters, searchQuery],
  );

  const toggleSelectAll = () =>
    setSelectedIds(
      selectedIds.length === filteredApplications.length ? [] : filteredApplications.map((a) => a.id),
    );

  const toggleSelectRow = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));

  const toggleSelectAllInterviews = () =>
    setSelectedInterviewIds(
      selectedInterviewIds.length === filteredInterviews.length
        ? []
        : filteredInterviews.map((i) => i.id),
    );

  const toggleSelectInterviewRow = (id: string) =>
    setSelectedInterviewIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));

  const handleEditSelectedInterview = () => {
    if (selectedInterviewIds.length !== 1) return;
    const match = filteredInterviews.find(
      (i) => i.id === selectedInterviewIds[0],
    );
    if (match) {
      setEditingInterview(match);
    }
  };

  const handleDeleteSelectedInterviews = async () => {
    if (selectedInterviewIds.length === 0) {
      toast({ type: "info", title: "No Interviews Selected", description: "Please select interview rows to delete." });
      return;
    }
    try {
      await Promise.all(selectedInterviewIds.map((id) => deleteInterviewMutation.mutateAsync(id)));
      setSelectedInterviewIds([]);
      toast({ type: "success", title: "Deleted", description: "Selected interviews have been removed." });
    } catch (err: any) {
      toast({ type: "error", title: "Delete Failed", description: err.message || "Failed to delete selected interviews." });
    }
  };

  const toggleSelectAllInductions = () =>
    setSelectedInductionIds(
      selectedInductionIds.length === filteredInductions.length
        ? []
        : filteredInductions.map((i) => i.id),
    );

  const toggleSelectInductionRow = (id: string) =>
    setSelectedInductionIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));

  const handleRequestDeleteSelectedInductions = () => {
    if (selectedInductionIds.length === 0) {
      toast({
        type: "info",
        title: "No Inductions Selected",
        description: "Please select induction rows to delete.",
      });
      return;
    }
    setInductionToDelete(null);
    setIsDeleteInductionModalOpen(true);
  };

  const handleRequestDeleteSingleInduction = (induction: InductionRowData) => {
    setInductionToDelete(induction);
    setIsDeleteInductionModalOpen(true);
  };

  const handleConfirmDeleteInductions = async () => {
    const idsToDelete = inductionToDelete
      ? [inductionToDelete.id]
      : selectedInductionIds;

    if (idsToDelete.length === 0) {
      setIsDeleteInductionModalOpen(false);
      return;
    }

    setIsDeletingInductions(true);
    try {
      await Promise.all(
        idsToDelete.map((id) => deleteInductionMutation.mutateAsync(id)),
      );
      if (inductionToDelete) {
        setSelectedInductionIds((prev) =>
          prev.filter((id) => id !== inductionToDelete.id),
        );
        if (viewingInduction?.id === inductionToDelete.id) {
          setViewingInduction(null);
        }
      } else {
        setSelectedInductionIds([]);
      }
      setIsDeleteInductionModalOpen(false);
      setInductionToDelete(null);
      toast({
        type: "success",
        title: "Induction Deleted",
        description:
          idsToDelete.length > 1
            ? `${idsToDelete.length} scheduled inductions have been removed.`
            : "The scheduled induction has been successfully removed.",
      });
    } catch (err: any) {
      toast({
        type: "error",
        title: "Delete Failed",
        description:
          err?.message || "Failed to delete scheduled induction.",
      });
    } finally {
      setIsDeletingInductions(false);
    }
  };

  const handleCancelDeleteInductions = () => {
    if (isDeletingInductions) return;
    setIsDeleteInductionModalOpen(false);
    setInductionToDelete(null);
  };

  const toggleSelectAllPanels = () =>
    setSelectedPanelIds(
      selectedPanelIds.length === filteredPanels.length
        ? []
        : filteredPanels.map((p) => p.id),
    );

  const toggleSelectPanelRow = (id: string) =>
    setSelectedPanelIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));

  const handleEditSelectedPanel = () => {
    if (selectedPanelIds.length !== 1) return;
    const match = filteredPanels.find((p) => p.id === selectedPanelIds[0]);
    if (match) setEditingPanel(match);
  };

  const handleRequestDeleteSelectedPanels = () => {
    if (selectedPanelIds.length === 0) {
      toast({ type: "info", title: "No Panels Selected", description: "Please select panel rows to delete." });
      return;
    }
    setPanelToDelete(null);
    setIsDeletePanelModalOpen(true);
  };

  const handleRequestDeleteSinglePanel = (panel: PanelRowData) => {
    setPanelToDelete(panel);
    setIsDeletePanelModalOpen(true);
  };

  const handleConfirmDeletePanels = async () => {
    const idsToDelete = panelToDelete ? [panelToDelete.id] : selectedPanelIds;
    if (idsToDelete.length === 0) {
      setIsDeletePanelModalOpen(false);
      return;
    }
    setIsDeletingPanels(true);
    try {
      await Promise.all(idsToDelete.map((id) => deletePanelMutation.mutateAsync(id)));
      if (panelToDelete) {
        setSelectedPanelIds((prev) => prev.filter((id) => id !== panelToDelete.id));
        if (viewingPanel?.id === panelToDelete.id) {
          setViewingPanel(null);
        }
      } else {
        setSelectedPanelIds([]);
      }
      setIsDeletePanelModalOpen(false);
      setPanelToDelete(null);
    } catch {
      // handled by mutation toast
    } finally {
      setIsDeletingPanels(false);
    }
  };

  const handleCancelDeletePanels = () => {
    if (isDeletingPanels) return;
    setIsDeletePanelModalOpen(false);
    setPanelToDelete(null);
  };

  const handleNotifyAwardingBody = () => {
    if (selectedIds.length === 0) {
      toast({ type: "info", title: "No Candidates Selected", description: "Please select candidates to notify the Awarding Body." });
      return;
    }
    selectedIds.forEach((id) => forwardToAwardingBody.mutate(id));
  };

  const handleBulkCertify = async () => {
    if (selectedIds.length === 0) {
      toast({
        type: "info",
        title: "No Applications Selected",
        description: "Please select application(s) to mark as completed.",
      });
      return;
    }

    // Check which of the selected applications can really be marked as completed
    const eligibleIds = selectedIds.filter((id) => {
      const rowItem = applicationsList.find((a) => a.id === id);
      const rawItem = (remoteApps ?? []).find((a: any) => a.id === id);
      return canApplicationBeCompleted(rawItem || rowItem);
    });

    const ineligibleCount = selectedIds.length - eligibleIds.length;

    // If none of the selected applications can be completed
    if (eligibleIds.length === 0) {
      toast({
        type: "info",
        title: "Cannot Mark as Completed",
        description:
          selectedIds.length === 1
            ? "The selected application cannot be marked as completed. Applications must complete the internal verification (IV) stage before they can be certified."
            : "None of the selected applications can be marked as completed. Applications must complete the internal verification (IV) stage before they can be certified.",
      });
      return;
    }

    // Just mark the ones that can be completed and leave the rest the way they are
    setSelectedIds([]);
    setOptimisticCertifiedIds((prev) => new Set([...prev, ...eligibleIds]));

    try {
      const res = await bulkCertifyMutation.mutateAsync(eligibleIds);

      // If backend reported any failed IDs, revert those
      if (res?.failed && res.failed.length > 0) {
        const failedIdSet = new Set(res.failed.map((f) => f.id));
        setOptimisticCertifiedIds((prev) => {
          const next = new Set(prev);
          failedIdSet.forEach((id) => next.delete(id));
          return next;
        });
      }

      const actuallyUpdatedCount = res?.updated?.length || eligibleIds.length;

      if (ineligibleCount > 0) {
        toast({
          type: "info",
          title: "Completed Eligible Applications",
          description: `Successfully marked ${actuallyUpdatedCount} application(s) as completed. ${ineligibleCount} application(s) were not eligible (require IV approval) and were left unchanged.`,
        });
      } else {
        toast({
          type: "success",
          title: "Marked as Completed",
          description: `Successfully marked ${actuallyUpdatedCount} application(s) as completed.`,
        });
      }
    } catch (err: any) {
      setOptimisticCertifiedIds((prev) => {
        const next = new Set(prev);
        eligibleIds.forEach((id) => next.delete(id));
        return next;
      });
      toast({
        type: "error",
        title: "Operation Failed",
        description: err?.message || "Failed to mark selected application(s) as completed.",
      });
    }
  };

  // Pending applications for bulk approve
  const pendingApplications = useMemo(
    () => applicationsList.filter((a) => a.status === "Pending"),
    [applicationsList],
  );

  const selectedPendingIds = useMemo(() => {
    const pendingSet = new Set(pendingApplications.map((a) => a.id));
    return selectedIds.filter((id) => pendingSet.has(id));
  }, [pendingApplications, selectedIds]);

  const canApprovePending =
    (activeFilterTab === "Pending" && filteredApplications.length > 0) ||
    selectedPendingIds.length > 0;

  const handleInitiateApprovePending = (specificIds?: string[]) => {
    let ids: string[] = [];
    if (specificIds && specificIds.length > 0) {
      ids = specificIds;
    } else if (selectedPendingIds.length > 0) {
      ids = selectedPendingIds;
    } else if (activeFilterTab === "Pending") {
      ids = filteredApplications.map((a) => a.id);
    } else {
      ids = pendingApplications.map((a) => a.id);
    }

    if (ids.length === 0) {
      toast({
        type: "info",
        title: "No Pending Applications",
        description: "There are no pending applications to approve.",
      });
      return;
    }

    setPendingIdsToApprove(ids);
    setIsApprovePendingModalOpen(true);
  };

  const handleConfirmApprovePending = async () => {
    if (pendingIdsToApprove.length === 0) {
      setIsApprovePendingModalOpen(false);
      return;
    }

    setIsApprovingPending(true);
    try {
      const results = await Promise.allSettled(
        pendingIdsToApprove.map((id) =>
          reviewApplicationApi(id, {
            decision: "approve",
            stageKey: "application_form",
            feedback: "Application accepted by Assessment Centre",
          }),
        ),
      );

      const successful = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.filter((r) => r.status === "rejected").length;

      if (successful > 0) {
        queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.all });
        queryClient.invalidateQueries({ queryKey: ["centre", "applications"] });
        queryClient.invalidateQueries({ queryKey: ["applications"] });
        queryClient.invalidateQueries({ queryKey: ["centre"] });
        queryClient.invalidateQueries({ queryKey: ["centre-applications"] });

        setSelectedIds((prev) =>
          prev.filter((id) => !pendingIdsToApprove.includes(id)),
        );
      }

      setIsApprovePendingModalOpen(false);
      setPendingIdsToApprove([]);

      if (failed === 0) {
        toast({
          type: "success",
          title: "Applications Approved",
          description: `Successfully approved ${successful} pending application${
            successful > 1 ? "s" : ""
          }.`,
        });
      } else if (successful > 0) {
        toast({
          type: "info",
          title: "Partially Approved",
          description: `Approved ${successful} application${
            successful > 1 ? "s" : ""
          }, but ${failed} could not be approved.`,
        });
      } else {
        const firstErr = (
          results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined
        )?.reason;
        const msg =
          firstErr instanceof Error
            ? firstErr.message
            : typeof firstErr === "string"
            ? firstErr
            : "Failed to approve pending applications.";
        toast({
          type: "error",
          title: "Approval Failed",
          description: msg,
        });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "An unexpected error occurred during approval.";
      toast({
        type: "error",
        title: "Approval Failed",
        description: msg,
      });
    } finally {
      setIsApprovingPending(false);
    }
  };

  const handleCancelApprovePending = () => {
    if (isApprovingPending) return;
    setIsApprovePendingModalOpen(false);
    setPendingIdsToApprove([]);
  };

  return {
    isLoading, isLoadingInterviews, isLoadingInductions, isLoadingPanels,
    activeFilterTab, setActiveFilterTab,
    searchQuery, setSearchQuery,
    viewMode, setViewMode,
    isFilterModalOpen, setIsFilterModalOpen,
    selectedIds, selectedInterviewIds, selectedInductionIds, selectedPanelIds,
    viewingInterview, setViewingInterview,
    editingInterview, setEditingInterview,
    handleEditSelectedInterview,
    viewingInduction, setViewingInduction,
    viewingPanel, setViewingPanel,
    editingPanel, setEditingPanel,
    handleEditSelectedPanel,
    filteredInterviews, filteredInductions, filteredPanels, filteredApplications,
    toggleSelectAll, toggleSelectRow,
    toggleSelectAllInterviews, toggleSelectInterviewRow,
    toggleSelectAllInductions, toggleSelectInductionRow,
    toggleSelectAllPanels, toggleSelectPanelRow,
    handleDeleteSelectedInterviews,
    handleDeleteSelectedInductions: handleRequestDeleteSelectedInductions,
    handleRequestDeleteSingleInduction,
    handleConfirmDeleteInductions,
    handleCancelDeleteInductions,
    isDeleteInductionModalOpen,
    setIsDeleteInductionModalOpen,
    inductionToDelete,
    isDeletingInductions,
    handleDeleteSelectedPanels: handleRequestDeleteSelectedPanels,
    handleRequestDeleteSinglePanel,
    handleConfirmDeletePanels,
    handleCancelDeletePanels,
    isDeletePanelModalOpen,
    panelToDelete,
    isDeletingPanels,
    handleNotifyAwardingBody,
    handleBulkCertify,
    isBulkCertifying: bulkCertifyMutation.isPending,
    pendingApplications,
    selectedPendingCount: selectedPendingIds.length,
    pendingCount: pendingApplications.length,
    canApprovePending,
    isApprovePendingModalOpen,
    isApprovingPending,
    pendingIdsToApprove,
    handleInitiateApprovePending,
    handleConfirmApprovePending,
    handleCancelApprovePending,
    modalFilters,
    setModalFilters,
    hasActiveFilters,
    handleResetFilters,
  };
}
