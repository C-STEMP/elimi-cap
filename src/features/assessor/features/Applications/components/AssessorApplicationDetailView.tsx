"use client";

import { useToast } from "@/src/components/ui/toast";
import { RplIvDossierModal } from "@/src/features/shared/applications/components/RplIvDossierModal";
import { RplAssessmentProgressCard } from "@/src/features/shared/applications/components/RplAssessmentProgressCard";
import { SelfAssessmentFormView } from "@/src/features/assessment-centre/features/Applications/components/SelfAssessmentFormView";
import {
  useAssessorProfileSignature,
  usePanelMemberMatch,
} from "@/src/features/assessor/hooks";
import {
  reviewEvApi,
  reviewIvApi,
} from "@/src/features/shared/applications/api/application.api";
import { StaffFacilitatorCard } from "@/src/features/shared/applications/components/StaffFacilitatorCard";
import {
  APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  useEvaluateInterview,
  useGetApplicationById,
  useGetApplicationStages,
  useGetInterviewFormsBundle,
  useGetInterviewPanel,
  useGetInterviewSchedule,
  useResolveAppeal,
} from "@/src/features/shared/applications/hooks";
import { extractFacilitatorFromApplication } from "@/src/features/shared/applications/utils/facilitator";
import { useUrlModal } from "@/src/lib/hooks/usePersistentModal";
import { MARK_INCOMPETENT_MODAL } from "@/src/lib/modal-keys";
import { useAppSelector } from "@/src/store/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import type { AssessorApplicationRecord } from "../types/applications.types";
import { AssessorAssessmentFormView } from "./assessment-forms";
import { CandidateApplicationFormView } from "./CandidateApplicationFormView";
import {
  AssessorApplicationStagesList,
  AssessorAssessmentFormsWidget,
  AssessorCalendarWidget,
  AssessorUpcomingEventsWidget,
  CandidateCompetentSuccessModal,
  CandidateIncompetentSuccessModal,
  CandidateInconclusiveSuccessModal,
  ConfirmMarkCandidateCompetentModal,
  ConfirmMarkCandidateIncompetentModal,
  ConfirmMarkCompetentModal,
  MarkCompetentSuccessModal,
} from "./detail";
import { AssessorEvidenceVaultView } from "./evidence-vault";

export type AssessorDetailSubView =
  | "stages"
  | "application_form"
  | "evidence_vault"
  | "assessment_form"
  | "self_assessment_form";

interface AssessorApplicationDetailViewProps {
  application: AssessorApplicationRecord;
  onBack: () => void;
  subView?: AssessorDetailSubView;
  onSubViewChange?: (subView: AssessorDetailSubView) => void;
  onAllApprovedChange?: (allApproved: boolean) => void;
  onMarkAsComplete?: () => void;
  triggerMarkComplete?: boolean;
  onResetTriggerMarkComplete?: () => void;
}

export const AssessorApplicationDetailView: React.FC<
  AssessorApplicationDetailViewProps
> = ({
  application,
  onBack,
  subView: externalSubView,
  onSubViewChange,
  onAllApprovedChange,
  onMarkAsComplete,
  triggerMarkComplete,
  onResetTriggerMarkComplete,
}) => {
  const router = useRouter();
  const { toast } = useToast();
  const { data: appDetail } = useGetApplicationById(application.id, {
    refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  });
  const { data: stagesData } = useGetApplicationStages(application.id, {
    refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  });

  const activeFacilitator = React.useMemo(
    () => extractFacilitatorFromApplication(appDetail || application),
    [appDetail, application],
  );

  const isInterviewStage = Boolean(
    appDetail?.currentStageKey === "interview" ||
    appDetail?.currentStageKey === "direct_observation" ||
    appDetail?.currentStageKey === "observation" ||
    (appDetail as any)?.stage === "interview" ||
    application?.currentStageKey === "interview" ||
    application?.currentStageKey === "direct_observation" ||
    stagesData?.some(
      (s) =>
        (s.stageKey === "interview" ||
          s.stageKey === "direct_observation" ||
          s.stageKey === "observation") &&
        (s.status as string) !== "not_started",
    ),
  );
  const { data: interviewSchedule } = useGetInterviewSchedule(application.id, {
    enabled: isInterviewStage,
  });
  const { data: interviewFormsBundle } = useGetInterviewFormsBundle(
    application.id,
    {
      enabled: isInterviewStage,
    },
  );
  const remoteForms = interviewFormsBundle?.forms;
  const panelistRecords = interviewFormsBundle?.panelistRecords;
  const evaluateInterview = useEvaluateInterview(application.id);
  const resolveAppeal = useResolveAppeal(application.id);

  const user = useAppSelector((state) => state.auth.user);
  const { data: interviewPanel } = useGetInterviewPanel(application.id, {
    enabled: isInterviewStage,
  });

  const openAppeal = (appDetail as any)?.appeals?.find(
    (a: any) => a.status === "open" || a.status === "pending",
  );

  const isMemberMatch = usePanelMemberMatch();

  const hasAssignedPanel = Boolean(
    interviewPanel?.members && interviewPanel.members.length > 0,
  );

  const interviewStageRow = stagesData?.find(
    (s) =>
      s.stageKey === "interview" ||
      s.stageKey === "direct_observation" ||
      s.stageKey === "observation",
  );

  const isInterviewStageExplicitlyStarted = Boolean(
    interviewStageRow &&
      (interviewStageRow.status as string) !== "not_started" &&
      (interviewStageRow.status as string) !== "pending",
  );

  const hasScheduledInterview = Boolean(
    interviewSchedule?.scheduledAt &&
      interviewSchedule.status !== "cancelled" &&
      isInterviewStageExplicitlyStarted,
  );

  const leadMember = interviewPanel?.members?.find((m: any) => m.isLead);
  const ivMember = interviewPanel?.members?.find((m: any) => m.isObserver);
  const matchedPanelMember = interviewPanel?.members?.find((m: any) =>
    isMemberMatch(m),
  );

  const assignedIv =
    appDetail?.internalVerifier ||
    (application as any)?.internalVerifier;

  const isUserIV = Boolean(
    (ivMember && isMemberMatch(ivMember)) ||
      (matchedPanelMember && matchedPanelMember.isObserver) ||
      (assignedIv &&
        isMemberMatch({
          assessorId:
            assignedIv.assessorId ||
            assignedIv.id ||
            assignedIv.userId,
          name: assignedIv.name,
        })) ||
      application.role === "Internal Verifier" ||
      (application as any)?.role === "internal_verifier",
  );
  const isUserLeadPanelist = Boolean(
    leadMember && isMemberMatch(leadMember),
  );

  const isUserPanelMember = Boolean(
    matchedPanelMember &&
      !matchedPanelMember.isLead &&
      !matchedPanelMember.isObserver,
  );

  const isSeatedOnPanel = Boolean(matchedPanelMember || isUserIV);

  const myPanelistRecords = React.useMemo(() => {
    if (!panelistRecords?.length) return [];
    return panelistRecords.filter(
      (r) =>
        isMemberMatch({ assessorId: r.assessorId }) ||
        (matchedPanelMember?.assessorId &&
          r.assessorId === matchedPanelMember.assessorId) ||
        (!matchedPanelMember && isUserIV && r.isObserver),
    );
  }, [panelistRecords, isMemberMatch, matchedPanelMember, isUserIV]);


  const FOLDER_STAGE_KEYS = [
    "folder_arrangement",
    "evidence_vault",
    "evidence",
  ];
  const POST_FOLDER_STAGE_KEYS = [
    "interview",
    "direct_observation",
    "internal_verification",
    "external_verification",
    "certification",
  ];
  const folderStageRow = stagesData?.find((s) =>
    FOLDER_STAGE_KEYS.includes(s.stageKey),
  );
  const currentStageKey =
    appDetail?.currentStageKey ?? application?.currentStageKey;
  const appStatus = appDetail?.status ?? application?.status;
  const isFolderArrangementDone = Boolean(
    // The folder/evidence stage itself has been passed.
    folderStageRow?.status === "successful" ||
    // The workflow has advanced to a later stage.
    (currentStageKey && POST_FOLDER_STAGE_KEYS.includes(currentStageKey)) ||
    // A later stage row already exists and is active or passed.
    stagesData?.some(
      (s) =>
        POST_FOLDER_STAGE_KEYS.includes(s.stageKey) &&
        (s.status === "scheduled" ||
          s.status === "in_progress" ||
          s.status === "under_review" ||
          s.status === "successful"),
    ) ||
    // The application has reached a terminal state.
    appStatus === "certified" ||
    appStatus === "rejected" ||
    appStatus === "withdrawn",
  );

  // Seated panel members (lead, voting panelists, and IV observer) can all PUT forms
  const isAssessmentFormReadOnly = !isSeatedOnPanel;

  const [internalSubView, setInternalSubView] =
    useState<AssessorDetailSubView>("stages");

  const [selectedAssessmentFormId, setSelectedAssessmentFormId] =
    useState<string>("skills_demo");

  const [interviewOutcome, setInterviewOutcome] = useState<
    | "ongoing"
    | "competent"
    | "incompetent"
    | "inconclusive"
    | "awaiting_signature"
  >(application.status === "Completed" ? "competent" : "ongoing");

  const [pendingSignatures, setPendingSignatures] = useState<Array<{
    assessorId: string;
    name?: string;
    isLead?: boolean;
  }> | null>(null);

  const [interviewFeedback, setInterviewFeedback] = useState<{
    title?: string;
    reason: string;
    recommendation: string;
  } | null>(null);

  const areAllCanonicalFormsCompleted = React.useMemo(() => {
    if (!remoteForms || remoteForms.length === 0) return false;
    const requiredFormTypes = [
      "skill_demonstration",
      "practical_observation",
      "records",
      "assessment_grid",
    ];
    return requiredFormTypes.every((formType) => {
      const f = remoteForms.find((rf) => rf.formType === formType);
      return Boolean(
        f &&
          (f.status === "completed" ||
            f.assessorSignedAt ||
            f.candidateSignedAt ||
            (f.data as any)?.submittedAt ||
            (f.data as any)?.leadPanelistSigned ||
            (f.data as any)?.assessorSigned),
      );
    });
  }, [remoteForms]);

  // Only display the assessment forms widget when the interview panel is assigned,
  // the centre has scheduled the interview, and the assessor is seated on the panel
  // (or after the interview stage has already completed).
  const isAtInterviewStage = Boolean(
    isFolderArrangementDone &&
      hasAssignedPanel &&
      hasScheduledInterview &&
      (isSeatedOnPanel ||
        interviewStageRow?.status === "successful" ||
        interviewOutcome === "competent"),
  );

  const queryClient = useQueryClient();

  // Internal Verifier Modals State
  const [isConfirmCompetentOpen, setIsConfirmCompetentOpen] = useState(false);
  const [isCompetentSuccessOpen, setIsCompetentSuccessOpen] = useState(false);

  // External Verifier Modals State
  const [isConfirmEvCompetentOpen, setIsConfirmEvCompetentOpen] =
    useState(false);
  const [isEvCompetentSuccessOpen, setIsEvCompetentSuccessOpen] =
    useState(false);

  // Lead Panelist / Interview Stage Competent Modals State
  const [isConfirmCandidateCompetentOpen, setIsConfirmCandidateCompetentOpen] =
    useState(false);
  const [isCandidateCompetentSuccessOpen, setIsCandidateCompetentSuccessOpen] =
    useState(false);
  const [competentSuccessModalConfig, setCompetentSuccessModalConfig] =
    useState<{
      title?: string;
      message?: string;
    }>({});

  // Lead Panelist / Interview Stage Incompetent Modals State
  const [
    isConfirmCandidateIncompetentOpen,
    setIsConfirmCandidateIncompetentOpen,
  ] = useUrlModal(MARK_INCOMPETENT_MODAL);
  const [
    isCandidateIncompetentSuccessOpen,
    setIsCandidateIncompetentSuccessOpen,
  ] = useState(false);
  const [
    isCandidateInconclusiveSuccessOpen,
    setIsCandidateInconclusiveSuccessOpen,
  ] = useState(false);

  const subView =
    externalSubView !== undefined ? externalSubView : internalSubView;

  const setSubView = (next: AssessorDetailSubView) => {
    setInternalSubView(next);
    onSubViewChange?.(next);
  };

  const handleConfirmCompetent = async () => {
    setIsConfirmCompetentOpen(false);
    try {
      await reviewIvApi(application.id, {
        decision: "approve",
        feedback:
          "Candidate verified and confirmed competent by Internal Verifier.",
      });
      await queryClient.invalidateQueries({
        queryKey: ["applications", application.id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["applications", "stages", application.id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["applications"],
      });
      setIsCompetentSuccessOpen(true);
    } catch (err: any) {
      console.warn("reviewIvApi error:", err);
      toast({
        type: "error",
        title: "Review Failed",
        description:
          err?.message || "Could not submit the review. Please try again.",
      });
    }
  };

  const handleConfirmEvCompetent = async () => {
    setIsConfirmEvCompetentOpen(false);
    try {
      await reviewEvApi(application.id, {
        decision: "approve",
        feedback:
          "Candidate verified and confirmed competent by External Verifier.",
      });
      await queryClient.invalidateQueries({
        queryKey: ["applications", application.id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["applications", "stages", application.id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["applications"],
      });
    } catch (err) {
      console.warn("reviewEvApi error:", err);
    }
    setIsEvCompetentSuccessOpen(true);
  };

  const { data: profileSignature } = useAssessorProfileSignature();

  const handleConfirmCandidateCompetent = async (signatureAssetId?: string) => {
    try {
      const isLead = isUserLeadPanelist;
      const uName = user?.fullName || (user as any)?.name || "Assessor";
      const resolvedSignatureAssetId =
        signatureAssetId || profileSignature?.assetId || "";
      if (!resolvedSignatureAssetId) {
        return;
      }
      const payload: {
        feedback: string;
        signatureAssetId: string;
        decision?: "approve" | "reject";
      } = {
        feedback: isLead
          ? "Candidate demonstrated all required competencies."
          : isUserIV
            ? `Interview evaluated and verified by Internal Verifier (${uName}).`
            : `Interview evaluated and approved by panel member (${uName}).`,
        signatureAssetId: resolvedSignatureAssetId,
      };

      if (isLead) {
        payload.decision = "approve";
      }

      const res = await evaluateInterview.mutateAsync(payload);

      setIsConfirmCandidateCompetentOpen(false);

      const msg = res?.message || "";
      const isAwaitingSignatures =
        Boolean(res?.pendingSignatures && res.pendingSignatures.length > 0) ||
        msg.toLowerCase().includes("awaiting") ||
        msg.toLowerCase().includes("signature");

      if (res?.pendingSignatures) {
        setPendingSignatures(res.pendingSignatures);
      }

      if (isAwaitingSignatures) {
        setInterviewOutcome("awaiting_signature");
        const detailedMsg =
          "Interview evaluation recorded. Awaiting Assessor signature.";

        setCompetentSuccessModalConfig({
          title: "Evaluation Recorded",
          message: detailedMsg,
        });
      } else {
        setPendingSignatures([]);
        setInterviewOutcome("competent");
        setCompetentSuccessModalConfig({
          title: isLead
            ? "Candidate Marked As Competent"
            : "Interview Evaluation Submitted",
          message:
            msg ||
            (isLead
              ? "You have successfully marked this candidate as competent."
              : "Your interview evaluation has been recorded."),
        });
      }

      setIsCandidateCompetentSuccessOpen(true);
    } catch (err: any) {
      console.error("evaluateInterview error:", err);
      // useEvaluateInterview's onError already surfaces the error toast
    }
  };

  const handleCandidateCompetentSuccessContinue = () => {
    setIsCandidateCompetentSuccessOpen(false);
  };

  const handleConfirmCandidateIncompetent = async (data: {
    reason: string;
    recommendation: string;
    signatureAssetId?: string;
  }) => {
    try {
      const resolvedSignatureAssetId =
        data.signatureAssetId || profileSignature?.assetId || "";
      if (!resolvedSignatureAssetId) {
        return;
      }
      setInterviewFeedback({
        title: "Interview Inconclusive",
        reason: data.reason,
        recommendation: data.recommendation,
      });
      await evaluateInterview.mutateAsync({
        decision: "reject",
        outcome: "inconclusive",
        feedback: data.reason || "Candidate evaluation inconclusive.",
        signatureAssetId: resolvedSignatureAssetId,
      });
      setIsConfirmCandidateIncompetentOpen(false);
      setInterviewOutcome("inconclusive");
      setIsCandidateIncompetentSuccessOpen(true);
    } catch (err) {
      console.error("evaluateInterview incompetent error:", err);
    }
  };

  const handleCandidateIncompetentSuccessContinue = () => {
    setIsCandidateIncompetentSuccessOpen(false);
  };

  const handleConfirmCandidateInconclusive = () => {
    setIsCandidateInconclusiveSuccessOpen(true);
  };

  const handleCandidateInconclusiveSuccessContinue = () => {
    setIsCandidateInconclusiveSuccessOpen(false);
    setInterviewOutcome("inconclusive");
  };

  if (subView === "application_form") {
    const isAppApproved = Boolean(
      (application.status as string)?.toLowerCase() === "approved" ||
      (application.status as string)?.toLowerCase() === "completed" ||
      (application.status as string)?.toLowerCase() === "ongoing" ||
      (appDetail?.status as string)?.toLowerCase() === "approved" ||
      (appDetail?.status as string)?.toLowerCase() === "completed" ||
      (appDetail?.status as string)?.toLowerCase() === "ongoing" ||
      (appDetail?.currentStageKey &&
        appDetail.currentStageKey !== "application_form" &&
        appDetail.currentStageKey !== "application_review" &&
        appDetail.currentStageKey !== "draft" &&
        appDetail.currentStageKey !== "submitted"),
    );

    return (
      <CandidateApplicationFormView
        candidateName={application.candidateName}
        trade={application.trade}
        applicationId={application.id}
        applicationDetail={appDetail}
        isApproved={isAppApproved}
      />
    );
  }

  if (subView === "evidence_vault") {
    return (
      <AssessorEvidenceVaultView
        applicationId={application.id}
        candidateName={application.candidateName}
        onBack={() => setSubView("stages")}
        onViewApplicationForm={() => setSubView("application_form")}
        onViewSelfAssessment={() => setSubView("self_assessment_form")}
        onAllApprovedChange={onAllApprovedChange}
        onMarkAsComplete={onMarkAsComplete}
        triggerMarkComplete={triggerMarkComplete}
        onResetTriggerMarkComplete={onResetTriggerMarkComplete}
        isStageAlreadyComplete={isFolderArrangementDone}
        isLeadPanelist={isUserLeadPanelist}
        isUserIv={isUserIV}
      />
    );
  }

  if (subView === "assessment_form") {
    return (
      <AssessorAssessmentFormView
        applicationId={application.id}
        formId={selectedAssessmentFormId}
        candidateName={application.candidateName}
        onBack={() => setSubView("stages")}
        isReadOnly={isAssessmentFormReadOnly}
        isLeadPanelist={isUserLeadPanelist}
        applicationTrade={application.trade || appDetail?.trade?.name || ""}
      />
    );
  }

  if (subView === "self_assessment_form") {
    return (
      <div className="w-full max-w-5xl mx-auto py-6 px-4 sm:px-6">
        <SelfAssessmentFormView
          id={application.id}
          candidateName={application.candidateName}
          onBack={() => setSubView("evidence_vault")}
        />
      </div>
    );
  }

  const resolvedCandidatePhoto =
    appDetail?.candidate?.photo?.url ||
    (appDetail as any)?.candidate?.photoAssetId ||
    (appDetail as any)?.candidate?.avatar ||
    application.candidatePhotoUrl ||
    null;

  const activeApplicationRecord: AssessorApplicationRecord = {
    ...application,
    candidatePhotoUrl: resolvedCandidatePhoto,
    status: application.status,
  };

  const isInterviewUpcoming = Boolean(
    interviewSchedule?.scheduledAt &&
      interviewSchedule.status !== "cancelled" &&
      new Date(interviewSchedule.scheduledAt).getTime() >=
        Date.now() - 24 * 60 * 60 * 1000,
  );

  const upcomingEvent = isInterviewUpcoming && interviewSchedule?.scheduledAt
    ? {
        title: "Panel Interview",
        time: new Date(interviewSchedule.scheduledAt).toLocaleTimeString(
          "en-US",
          {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          },
        ),
        date: new Date(interviewSchedule.scheduledAt).toLocaleDateString(
          "en-GB",
        ),
        location: interviewSchedule.location || "",
        mode: interviewSchedule.mode,
        liveUrl:
          interviewSchedule.mode === "online"
            ? interviewSchedule.link
            : undefined,
        isRescheduled: Boolean((interviewSchedule as any)?.isRescheduled),
      }
    : null;

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start select-text">
      {/* Left Column: Stages Timeline */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        <RplAssessmentProgressCard
          stages={stagesData}
          currentStageKey={appDetail?.currentStageKey || application.currentStageKey}
          applicationStatus={appDetail?.status || application.status}
        />
        {openAppeal && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 shadow-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                Active Candidate Appeal
              </span>
              <span className="text-xs text-amber-700">
                {openAppeal.createdAt
                  ? new Date(openAppeal.createdAt).toLocaleDateString()
                  : "Recent"}
              </span>
            </div>
            <p className="text-sm text-amber-900 font-medium leading-relaxed">
              &ldquo;{openAppeal.comment}&rdquo;
            </p>
            {isUserLeadPanelist && (
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    resolveAppeal.mutate({
                      appealId: openAppeal.id,
                      decision: "reopen",
                      comment:
                        "Assessment stage reopened for further evaluation.",
                    })
                  }
                  disabled={resolveAppeal.isPending}
                  className="bg-[#1E7F4C] hover:bg-[#1E7F4C]/90 text-white font-bold text-xs px-4 py-2 rounded-xl transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  Reopen Assessment
                </button>
                <button
                  type="button"
                  onClick={() =>
                    resolveAppeal.mutate({
                      appealId: openAppeal.id,
                      decision: "dismiss",
                      comment: "Appeal dismissed after panel review.",
                    })
                  }
                  disabled={resolveAppeal.isPending}
                  className="bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold text-xs px-4 py-2 rounded-xl transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  Dismiss Appeal
                </button>
              </div>
            )}
          </div>
        )}

        {(() => {
          const isCurrentUserInPending = Boolean(
            pendingSignatures &&
            pendingSignatures.length > 0 &&
            pendingSignatures.some(
              (ps) =>
                isMemberMatch({ assessorId: ps.assessorId, name: ps.name }) ||
                (isUserIV && Boolean((ps as any)?.isObserver)),
            ),
          );

          const isInterviewDone = Boolean(
            (interviewStageRow?.status === "successful" ||
              interviewOutcome === "competent") &&
            interviewOutcome !== "awaiting_signature" &&
            interviewOutcome !== "incompetent" &&
            interviewOutcome !== "inconclusive",
          );

          const isAwaitingPanelSignatures = Boolean(
            !isInterviewDone ||
            interviewOutcome === "awaiting_signature" ||
            (pendingSignatures && pendingSignatures.length > 0),
          );

          return (
            <AssessorApplicationStagesList
              application={activeApplicationRecord}
              interviewOutcome={interviewOutcome}
              interviewFeedback={interviewFeedback}
              isUserLeadPanelist={isUserLeadPanelist}
              isUserPanelMember={isUserPanelMember}
              isUserIV={isUserIV}
              areAllCanonicalFormsCompleted={areAllCanonicalFormsCompleted}
              pendingSignatures={pendingSignatures || undefined}
              isCurrentUserInPending={isCurrentUserInPending}
              onViewApplicationForm={() => setSubView("application_form")}
              onOpenEvidenceVault={() => setSubView("evidence_vault")}
              onMarkCompetent={() => setIsConfirmCompetentOpen(true)}
              onMarkEvCompetent={() => setIsConfirmEvCompetentOpen(true)}
              onMarkCandidateCompetent={() =>
                setIsConfirmCandidateCompetentOpen(true)
              }
              onMarkCandidateIncompetent={() =>
                setIsConfirmCandidateIncompetentOpen(true)
              }
              onMarkCandidateInconclusive={handleConfirmCandidateInconclusive}
            />
          );
        })()}
      </div>

      {/* Right Column: Calendar, Events, Facilitator, and Assessment Forms Widgets */}
      <div className="lg:col-span-4 flex flex-col gap-6">
        <AssessorCalendarWidget
          applicationId={application.id}
          panelInterviewDate={
            isInterviewUpcoming && interviewSchedule?.scheduledAt
              ? interviewSchedule.scheduledAt
              : undefined
          }
        />
        <AssessorUpcomingEventsWidget
          event={upcomingEvent}
          applicationId={application.id}
        />
        {!isAtInterviewStage && (
          <StaffFacilitatorCard
            facilitator={activeFacilitator}
            tradeName={
              application.trade ||
              (appDetail as any)?.trade?.name ||
              (typeof (appDetail as any)?.trade === "string"
                ? (appDetail as any).trade
                : "")
            }
          />
        )}
        {isAtInterviewStage && (
          <AssessorAssessmentFormsWidget
            applicationId={application.id}
            isReadOnly={isAssessmentFormReadOnly}
            remoteForms={remoteForms}
            panelistRecords={myPanelistRecords}
            allPanelistRecords={panelistRecords}
            interviewPanel={interviewPanel}
            isLeadPanelist={isUserLeadPanelist}
            isInterviewDone={Boolean(
              (interviewStageRow?.status === "successful" ||
                interviewOutcome === "competent") &&
              interviewOutcome !== "awaiting_signature" &&
              interviewOutcome !== "incompetent" &&
              interviewOutcome !== "inconclusive",
            )}
            isAwaitingPanelSignatures={Boolean(
              !(
                interviewStageRow?.status === "successful" ||
                interviewOutcome === "competent"
              ) ||
              interviewOutcome === "awaiting_signature" ||
              (pendingSignatures && pendingSignatures.length > 0),
            )}
            onViewForm={(form) => {
              router.push(
                `/applications/${application.id}/assessment-forms/${form.id}?from=assessor`,
              );
            }}
          />
        )}
      </div>

      {/* Internal Verifier RPL Dossier Screen & Review Modal */}
      <RplIvDossierModal
        isOpen={isConfirmCompetentOpen}
        onClose={() => setIsConfirmCompetentOpen(false)}
        applicationId={application.id}
        isAssignedIv={isUserIV}
        candidateName={application.candidateName}
        tradeName={application.trade || (appDetail as any)?.trade?.name}
      />

      <MarkCompetentSuccessModal
        isOpen={isCompetentSuccessOpen}
        onClose={() => setIsCompetentSuccessOpen(false)}
      />

      {/* External Verifier Modals */}
      <ConfirmMarkCompetentModal
        isOpen={isConfirmEvCompetentOpen}
        onClose={() => setIsConfirmEvCompetentOpen(false)}
        onConfirm={handleConfirmEvCompetent}
        title="Confirm External Verification"
        description="Confirm you want to approve and mark external verification competent"
      />

      <MarkCompetentSuccessModal
        isOpen={isEvCompetentSuccessOpen}
        onClose={() => setIsEvCompetentSuccessOpen(false)}
      />

      {/* Lead Panelist / Interview Stage Competent Modals */}
      <ConfirmMarkCandidateCompetentModal
        isOpen={isConfirmCandidateCompetentOpen}
        onClose={() => setIsConfirmCandidateCompetentOpen(false)}
        onConfirm={handleConfirmCandidateCompetent}
        isLoading={evaluateInterview.isPending}
        isLead={isUserLeadPanelist}
      />

      <CandidateCompetentSuccessModal
        isOpen={isCandidateCompetentSuccessOpen}
        onClose={handleCandidateCompetentSuccessContinue}
        title={competentSuccessModalConfig.title}
        message={competentSuccessModalConfig.message}
      />

      {/* Lead Panelist / Interview Stage Incompetent Modals */}
      <ConfirmMarkCandidateIncompetentModal
        isOpen={isConfirmCandidateIncompetentOpen}
        onClose={() => setIsConfirmCandidateIncompetentOpen(false)}
        onConfirm={handleConfirmCandidateIncompetent}
        isLoading={evaluateInterview.isPending}
      />

      <CandidateIncompetentSuccessModal
        isOpen={isCandidateIncompetentSuccessOpen}
        onClose={handleCandidateIncompetentSuccessContinue}
      />

      {/* Candidate Inconclusive Success Modal */}
      <CandidateInconclusiveSuccessModal
        isOpen={isCandidateInconclusiveSuccessOpen}
        onClose={handleCandidateInconclusiveSuccessContinue}
      />
    </div>
  );
};
