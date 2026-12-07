"use client";

import { Button } from "@/src/components/ui/button";
import { useToast } from "@/src/components/ui/toast";
import { ReviewVerifierModal } from "@/src/features/assessment-centre/features/Applications/components/ReviewVerifierModal";
import { submitUnitSignoffApi } from "@/src/features/shared/applications/api";
import { formatPhoneNumber } from "@/src/lib/utils/phone";
import { getNsqScopedUnits } from "@/src/features/shared/applications/utils/nsqUnits";
import type { ApplicationStage, DirectObservationSession, InductionForm } from "@/src/features/shared/applications/api/types";
import {
  useGetApplicationById,
  useGetApplicationStages,
  useGetInductionForm,
  useGetUnitsCriteria,
  useReviewApplication,
  useReviewDirectObservation,
  useGetDirectObservations,
  useGetDirectObservationSession,
} from "@/src/features/shared/applications/hooks";
import {
  APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  APPLICATION_QUERY_KEYS,
} from "@/src/features/shared/applications/hooks/queryKeys";
import {
  useGetTradeDetail,
} from "@/src/features/shared/reference/hooks";
import { useUrlModal, clearModalDraft } from "@/src/lib/hooks/usePersistentModal";
import {
  NSQ_ASSESSOR_OBSERVATION_MODAL,
  NSQ_REJECT_OBSERVATION_MODAL,
  REVIEW_VERIFIER_MODAL,
} from "@/src/lib/modal-keys";
import {
  closeUrlSubView,
  openUrlSubView,
} from "@/src/lib/navigation/url-sub-view";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FiArrowRight,
  FiAlertCircle,
  FiAward,
  FiCheck,
  FiCheckCircle,
  FiEdit3,
  FiX,
} from "react-icons/fi";
import { useGetMeProfile } from "@/src/features/shared/account/hooks";
import { useGetAssessorProfile } from "@/src/features/assessor/hooks";
import { useAssessorProfileSignature } from "@/src/features/shared/assessor/hooks";
import { useAppSelector } from "@/src/store/hooks";
import { getAssessorRoleContext } from "@/src/features/shared/applications/utils/assessorRole";
import { IqamToolsDashboard } from "../../../iqam/IqamToolsDashboard";
import { ComprehensiveReportView } from "../../../iqam/components/con04/ComprehensiveReportView";
import { ObservationChecklistView } from "../../../iqam/components/con05/ObservationChecklistView";
import { FinalPortfolioReportView } from "../../../iqam/components/con06/FinalPortfolioReportView";
import type { AssessorApplicationRecord } from "../../types/applications.types";
import { CandidateInductionTriggerCard } from "./components/detail/CandidateInductionTriggerCard";
import { QualificationStandardCard } from "./components/detail/QualificationStandardCard";
import {
  QualificationUnitsList,
  type QualificationUnitItem,
} from "./components/detail/QualificationUnitsList";
import { NsqAssessorInductionModal } from "./NsqAssessorInductionModal";
import {
  ConfirmAcceptObservationModal,
  ConfirmSignoffUnitModal,
  ObservationAcceptedSuccessModal,
  ObservationRejectedSuccessModal,
  RejectEvidenceModal,
  UnitSignedOffSuccessModal,
} from "./NsqAssessorModals";
import { NsqAssessorObservationFormsView } from "./NsqAssessorObservationFormsView";
import {
  NsqAssessorObservationModal,
  type ObservationRequestDetails,
} from "./NsqAssessorObservationModal";
import { NsqAssessorSidebar } from "./NsqAssessorSidebar";
import { NsqAssessorUnitDetailView } from "./NsqAssessorUnitDetailView";

const mapSessionToObservation = (
  session?: DirectObservationSession | null,
): ObservationRequestDetails | null => {
  if (!session) return null;
  const [datePart, timePart] = (session.scheduledAt || "").split("T");
  const status: ObservationRequestDetails["status"] =
    session.status === "accepted" ||
    session.status === "completed" ||
    (session.status as string) === "confirmed" ||
    session.status === "scheduled"
      ? "confirmed"
      : session.status === "rejected" || session.status === "cancelled"
        ? "rejected"
        : "pending";
  return {
    units:
      session.unitIds && session.unitIds.length > 0
        ? session.unitIds
        : (session as any).units && (session as any).units.length > 0
          ? (session as any).units
          : ["01M4T755QK9HHHSAAYP7AKSGAC"],
    date:
      datePart ||
      (session as any).scheduledDate ||
      (session as any).date ||
      "2026-11-10",
    time: timePart
      ? timePart.slice(0, 5)
      : (session as any).scheduledTime || (session as any).time || "20:23",
    country: (session as any).country || "Nigeria",
    state: (session as any).state || "Abuja",
    lga: (session as any).lga || "Bwari",
    address:
      session.address ||
      (session as any).venue ||
      "Humphrey, Eket, Akwa Ibom, Nigeria",
    status,
    requirements:
      session.requirements && session.requirements.length > 0
        ? session.requirements
        : ["Candidate must be equipped with complete safety gear (PPE)."],
    isSigned: Boolean(
      session.signatures?.unitAssessor ||
        (session as any).assessorSignedAt ||
        (session as any).signedAt ||
        session.status === "accepted" ||
        session.status === "completed" ||
        (session.status as string) === "confirmed" ||
        session.status === "scheduled",
    ),
    rejectionReason: session.reviewComment || undefined,
  };
};

export type NsqAssessorSubView =
  | "overview"
  | "unit"
  | "observation_form"
  | "iqam_con04"
  | "iqam_con05"
  | "iqam_con06"
  | "iqam_workspace";

export interface NsqAssessorApplicationDetailViewProps {
  application: AssessorApplicationRecord;
  onBack: () => void;
  showHeader?: boolean;
  onSubViewChange?: (subViewTitle: string | null) => void;
  onRegisterMoveToIqam?: (fn: () => void) => void;
  onMoveToIqamStatusChange?: (hasMoved: boolean) => void;
  onCanMoveToIqamChange?: (canMove: boolean) => void;
  subViewNavState?: NsqAssessorSubView;
  onSubViewNavStateChange?: (state: NsqAssessorSubView) => void;
  onUpdateHeader?: (config: {
    title: string;
    breadcrumb: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null) => void;
}

const STAGE_ORDER = [
  "application_form",
  "payment",
  "induction",
  "regular_assessment",
  "internal_verification",
  "external_verification",
  "certification",
];

const NSQ_PROGRESS_STEPS = [
  { key: "induction", label: "Induction Form" },
  { key: "regular_assessment", label: "QAA" },
  { key: "internal_verification", label: "IQA" },
  { key: "external_verification", label: "Awarding Body" },
  { key: "certification", label: "Certification" },
] as const;

export const NsqAssessorApplicationDetailView: React.FC<
  NsqAssessorApplicationDetailViewProps
> = ({
  application,
  onBack,
  showHeader = false,
  onSubViewChange,
  onRegisterMoveToIqam,
  onMoveToIqamStatusChange,
  onCanMoveToIqamChange,
  subViewNavState: externalNavState,
  onSubViewNavStateChange,
  onUpdateHeader,
}) => {
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [internalSubView, setInternalSubView] =
    useState<NsqAssessorSubView>("overview");
  const activeSubView = externalNavState || internalSubView;

  useEffect(() => {
    if (externalNavState) {
      setInternalSubView(externalNavState);
    }
  }, [externalNavState]);
  const [isReviewIvModalOpen, setIsReviewIvModalOpen] = useUrlModal(
    REVIEW_VERIFIER_MODAL,
  );

  const setActiveSubView = (next: NsqAssessorSubView) => {
    setInternalSubView(next);
    onSubViewNavStateChange?.(next);
    if (next === "overview") {
      onSubViewChange?.(null);
      onUpdateHeader?.(null);
    } else if (next === "unit") {
      onSubViewChange?.(selectedUnit?.unitNo || "Unit Details");
      onUpdateHeader?.(null);
    } else if (next === "observation_form") {
      onSubViewChange?.("Physical Observation Form");
      onUpdateHeader?.(null);
    } else if (next === "iqam_con04") {
      onSubViewChange?.("Comprehensive Internal Verifier Report Form");
    } else if (next === "iqam_con05") {
      onSubViewChange?.("IV Observation & Questioning Checklist");
    } else if (next === "iqam_con06") {
      onSubViewChange?.("Final Portfolio / Award Report Form");
    } else if (next === "iqam_workspace") {
      onSubViewChange?.("IQAM Tools Workspace");
    }
  };

  const { data: apiApp, isLoading: isLoadingApp } = useGetApplicationById(
    application.id,
    {
      refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
    },
  );
  const { data: remoteInductionForm } = useGetInductionForm(application.id, {
    enabled: Boolean(application.id),
  });
  const inductionForm: InductionForm | undefined =
    remoteInductionForm || (apiApp as any)?.inductionForm || undefined;

  const user = useAppSelector((state) => state.auth.user);
  const { data: meProfile } = useGetMeProfile();
  const { data: assessorProfile } = useGetAssessorProfile();
  const { data: assessorProfileSig } = useAssessorProfileSignature();

  const roleCtx = useMemo(() => {
    return getAssessorRoleContext({
      application: apiApp
        ? {
            ...apiApp,
            role: (application as any)?.role,
            roles: (application as any)?.roles,
          }
        : (application as any),
      user,
      meProfile,
      assessorProfile,
    });
  }, [apiApp, application, user, meProfile, assessorProfile]);

  const assignedIv =
    apiApp?.internalVerifier ||
    (apiApp as any)?.verification?.internalVerifier ||
    (application as any)?.internalVerifier ||
    (application as any)?.verification?.internalVerifier;

  const resolvedIvName =
    assignedIv?.name ||
    (assignedIv?.firstName
      ? `${assignedIv.firstName} ${assignedIv.lastName || ""}`.trim()
      : undefined) ||
    roleCtx.internalVerifierName ||
    (typeof assignedIv === "string" ? assignedIv : null) ||
    "Assigned Internal Verifier";

  const assignedEv =
    (apiApp as any)?.externalVerifier ||
    (apiApp as any)?.verification?.externalVerifier ||
    (application as any)?.externalVerifier ||
    (application as any)?.verification?.externalVerifier;

  const resolvedEvName =
    assignedEv?.name ||
    (assignedEv?.firstName
      ? `${assignedEv.firstName} ${assignedEv.lastName || ""}`.trim()
      : undefined) ||
    roleCtx.externalVerifierName ||
    (typeof assignedEv === "string" ? assignedEv : null) ||
    "Assigned External Verifier";

  const isAssignedIv = Boolean(
    roleCtx.isCurrentIqa ||
      (application as any)?.role?.toLowerCase() === "internal verifier" ||
      (application as any)?.role?.toLowerCase() === "internal_verifier" ||
      (apiApp as any)?.role?.toLowerCase() === "internal verifier" ||
      (apiApp as any)?.role?.toLowerCase() === "internal_verifier",
  );

  const isAssignedEv = Boolean(
    roleCtx.isCurrentEv ||
      (application as any)?.role?.toLowerCase() === "external verifier" ||
      (application as any)?.role?.toLowerCase() === "external_verifier" ||
      (apiApp as any)?.role?.toLowerCase() === "external verifier" ||
      (apiApp as any)?.role?.toLowerCase() === "external_verifier",
  );

  const tradeId = apiApp?.tradeId || "";
  const { data: tradeDetail } = useGetTradeDetail(tradeId);
  const remoteEvidenceTypes: string[] = [];

  const nsqUnitsForLevel = getNsqScopedUnits(apiApp?.nsq, inductionForm);
  const realUnits: QualificationUnitItem[] | null = useMemo(() => {
    return nsqUnitsForLevel?.length
      ? nsqUnitsForLevel.map((u) => ({
          id: u.id,
          unitNo: u.referenceNumber,
          title: u.title,
          approvedCount: u.criteriaApproved,
          totalCount: u.criteriaTotal,
          hasNewUpload: u.criteriaPending > 0,
          status: u.status,
          criteriaPending: u.criteriaPending,
          criteriaRejected: u.criteriaRejected,
        }))
      : null;
  }, [nsqUnitsForLevel]);
  const unitsList = realUnits || [];

  const [selectedUnit, setSelectedUnit] =
    useState<QualificationUnitItem | null>(null);

  const prevUnitParamRef = useRef<string | null>(searchParams.get("unit"));

  useEffect(() => {
    const unitParam = searchParams.get("unit");

    if (!unitParam) {
      if (prevUnitParamRef.current && (internalSubView === "unit" || activeSubView === "unit")) {
        setActiveSubView("overview");
      }
      prevUnitParamRef.current = null;
      return;
    }

    const isNewUnit = prevUnitParamRef.current !== unitParam;
    prevUnitParamRef.current = unitParam;

    if (!realUnits || realUnits.length === 0) return;
    const match = realUnits.find((u) => u.id === unitParam);
    if (match) {
      if (selectedUnit?.id !== match.id) setSelectedUnit(match);
      if (isNewUnit && externalNavState !== "overview") {
        setInternalSubView("unit");
        onSubViewNavStateChange?.("unit");
        onSubViewChange?.(match.unitNo);
      }
    } else if (!selectedUnit) {
      setSelectedUnit(realUnits[0]);
    }
  }, [realUnits, searchParams, externalNavState]);

  const sessions =
    (apiApp as any)?.directObservationSessions ||
    (apiApp as any)?.nsq?.directObservationSessions ||
    ((apiApp as any)?.directObservation ? [(apiApp as any).directObservation] : []);

  const { data: directObsList } = useGetDirectObservations(application.id, {
    enabled: Boolean(application.id),
    refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  });
  const directObsSessions = Array.isArray(directObsList)
    ? directObsList
    : (directObsList as any)?.sessions ||
      (directObsList as any)?.items ||
      (directObsList as any)?.data ||
      [];

  const allSessions = directObsSessions.length > 0 ? directObsSessions : sessions;
  const sortedSessions = allSessions.slice().sort((a: any, b: any) => {
    const timeA = new Date(a.createdAt || a.scheduledAt || 0).getTime();
    const timeB = new Date(b.createdAt || b.scheduledAt || 0).getTime();
    return timeB - timeA;
  });

  const submittedSession = sortedSessions.find(
    (s: any) =>
      s.physicalStatus === "submitted" ||
      s.physicalStatus === "completed" ||
      Boolean(s.physical?.submittedAt) ||
      (Array.isArray(s.physical?.rows) && s.physical.rows.length > 0),
  );
  const liveObs =
    submittedSession ||
    sortedSessions.find(
      (s: any) =>
        s.status === "confirmed" ||
        s.status === "scheduled" ||
        s.status === "completed" ||
        s.status === "accepted",
    ) ||
    sortedSessions[0];
  const effectiveSessionId =
    (liveObs as any)?.id || (liveObs as any)?._id || "session-1";

  const { data: sessionDetail } = useGetDirectObservationSession(
    application.id,
    effectiveSessionId,
    {
      enabled: Boolean(application.id && (liveObs?.id || (liveObs as any)?._id)),
      refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
    },
  );

  const currentObs = sessionDetail || liveObs;

  const isPhysicalSubmitted = Boolean(
    currentObs?.physicalStatus === "submitted" ||
      currentObs?.physicalStatus === "completed" ||
      Boolean(currentObs?.physical?.submittedAt) ||
      (currentObs?.physical as any)?.status === "submitted" ||
      (Array.isArray(currentObs?.physical?.rows) && currentObs.physical.rows.length > 0) ||
      (Array.isArray((currentObs as any)?.rows) && (currentObs as any).rows.length > 0) ||
      Boolean((currentObs as any)?.physicalSubmitted),
  );
  const isOralSubmitted = Boolean(
    currentObs?.oralStatus === "submitted" ||
      currentObs?.oralStatus === "completed" ||
      Boolean(currentObs?.oral?.submittedAt) ||
      (currentObs?.oral as any)?.status === "submitted" ||
      (Array.isArray(currentObs?.oral?.rows) && currentObs.oral.rows.length > 0) ||
      Boolean((currentObs as any)?.oralSubmitted),
  );
  const anySessionPhysicalSubmitted = sortedSessions.some(
    (s: any) =>
      s.physicalStatus === "submitted" ||
      s.physicalStatus === "completed" ||
      Boolean(s.physical?.submittedAt) ||
      (s.physical as any)?.status === "submitted" ||
      (Array.isArray(s.physical?.rows) && s.physical.rows.length > 0),
  );
  const hasFilledPhysicalObservationForm =
    isPhysicalSubmitted || anySessionPhysicalSubmitted;
  const hasFilledObservationForm = isPhysicalSubmitted && isOralSubmitted;

  const { mutateAsync: reviewObservationMutation } = useReviewDirectObservation(
    application.id,
    effectiveSessionId,
  );
  const { mutateAsync: reviewApplicationMutation } = useReviewApplication();
  const queryClient = useQueryClient();

  const [localObservationOverride, setLocalObservationOverride] =
    useState<ObservationRequestDetails | null>(null);

  const mappedObservation = useMemo(
    () => mapSessionToObservation(currentObs),
    [
      currentObs?.id,
      (currentObs as any)?._id,
      currentObs?.status,
      currentObs?.scheduledAt,
      (currentObs as any)?.scheduledDate,
      (currentObs as any)?.scheduledTime,
      currentObs?.physicalStatus,
      currentObs?.oralStatus,
      sessionDetail,
    ],
  );

  const observation = localObservationOverride || mappedObservation;
  const setObservation = (next: ObservationRequestDetails | null) => {
    setLocalObservationOverride(next);
  };

  const [isInductionModalOpen, setIsInductionModalOpen] = useState(false);
  const [isObsModalOpen, setIsObsModalOpen] = useUrlModal(
    NSQ_ASSESSOR_OBSERVATION_MODAL,
  );
  const [isConfirmAcceptObsOpen, setIsConfirmAcceptObsOpen] = useState(false);
  const [isRejectObsReasonOpen, setIsRejectObsReasonOpen] = useUrlModal(
    NSQ_REJECT_OBSERVATION_MODAL,
  );
  const [isAcceptObsSuccessOpen, setIsAcceptObsSuccessOpen] = useState(false);
  const [isRejectObsSuccessOpen, setIsRejectObsSuccessOpen] = useState(false);
  const [pendingAcceptRequirements, setPendingAcceptRequirements] = useState<
    string[]
  >([]);

  const candidateName = application.candidateName || "Candidate";
  const tradeName = tradeDetail?.name || application.trade || "—";
  const candidateEmail =
    apiApp?.personalInformation?.contactInformation?.emailAddress;
  const candidatePhoneNumber =
    apiApp?.personalInformation?.contactInformation?.phoneNumber;
  const candidatePhone =
    formatPhoneNumber(candidatePhoneNumber) || undefined;

  const evidenceTypesText =
    remoteEvidenceTypes.length > 0 ? remoteEvidenceTypes.join("/") : undefined;

  const handleSelectUnit = (unit: QualificationUnitItem) => {
    setSelectedUnit(unit);
    setActiveSubView("unit");
    openUrlSubView(router, pathname, searchParams, unit.id);
  };

  const handleBackFromUnit = () => {
    setActiveSubView("overview");
    closeUrlSubView(router, pathname, searchParams);
  };

  // Stages for NSQ: prefer live stages from GET /applications/{id}/stages, fallback to application.stages
  const { data: remoteStages = [] } = useGetApplicationStages(application.id, {
    enabled: Boolean(application.id),
    refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  });
  const stagesData: ApplicationStage[] = useMemo(() => {
    if (remoteStages && remoteStages.length > 0) return remoteStages;
    return (apiApp as any)?.stages || (application as any)?.stages || [];
  }, [remoteStages, (apiApp as any)?.stages, (application as any)?.stages]);

  const progressSteps = useMemo(
    () =>
      NSQ_PROGRESS_STEPS.map((step) => ({
        ...step,
        status:
          stagesData?.find((s) => s.stageKey === step.key)?.status ??
          "not_started",
      })),
    [stagesData],
  );
  const completedStepsCount = progressSteps.filter(
    (s) => s.status === "successful",
  ).length;
  const progressPercent =
    progressSteps.length > 1
      ? (completedStepsCount / (progressSteps.length - 1)) * 100
      : 0;

  const effectiveStageKey =
    apiApp?.currentStageKey ||
    (application as any)?.currentStageKey ||
    (application as any)?.stageKey ||
    stagesData?.find((s) => s.status === "in_progress" || s.status === "under_review")?.stageKey ||
    "regular_assessment";

  const isInternalVerificationStage = effectiveStageKey === "internal_verification";
  const isExternalVerificationStage = effectiveStageKey === "external_verification";
  const isCertificationStage = effectiveStageKey === "certification";
  const isAtOrPastInternalVerification = Boolean(
    effectiveStageKey &&
    STAGE_ORDER.indexOf(effectiveStageKey) >=
      STAGE_ORDER.indexOf("internal_verification"),
  );
  const isPastInternalVerification = Boolean(
    effectiveStageKey &&
    STAGE_ORDER.indexOf(effectiveStageKey) >
      STAGE_ORDER.indexOf("internal_verification"),
  );
  const isAtOrPastExternalVerification = Boolean(
    effectiveStageKey &&
    STAGE_ORDER.indexOf(effectiveStageKey) >=
      STAGE_ORDER.indexOf("external_verification"),
  );

  // Only the assigned IV works in the prominent IQA view once the
  // application reaches internal verification. Regular assessors stay on the units overview.
  const isIqaView = isAssignedIv && isInternalVerificationStage;

  const hasMovedToIqam = isAtOrPastInternalVerification;
  const isRegularAssessmentStage = effectiveStageKey === "regular_assessment";

  // Qualification Units Readiness Validation
  // Backend `status: "approved"` means every NOS PC's latest evidence row is
  // approved (criteriaApproved === criteriaTotal); it is not unit sign-off.
  const isUnitFullyApproved = (u: QualificationUnitItem) => {
    if (u.status === "approved") return true;
    const total = u.totalCount ?? 0;
    const approved = u.approvedCount ?? 0;
    return total > 0 && approved >= total;
  };

  const unitsWithNoEvidence = unitsList.filter(
    (u) =>
      !isUnitFullyApproved(u) &&
      (u.approvedCount ?? 0) === 0 &&
      (u.criteriaPending ?? 0) === 0 &&
      u.status !== "in_progress",
  );

  const unitsPendingApproval = unitsList.filter(
    (u) =>
      !isUnitFullyApproved(u) &&
      !unitsWithNoEvidence.some((m) => m.id === u.id),
  );

  const areAllUnitsApproved =
    unitsList.length > 0 && unitsList.every(isUnitFullyApproved);

  // Every NOS criterion in every in-scope unit has at least one upload
  // (pending, rejected or approved latest row). Read from each unit's criteria:
  // the unit summary's criteriaPending also counts unmatched upload codes, so
  // it can't tell whether every criterion has evidence.
  const unitsCriteria = useGetUnitsCriteria(
    application.id,
    unitsList.map((u) => u.id),
    { enabled: isRegularAssessmentStage },
  );
  const hasAllEvidenceUploaded = Boolean(
    unitsCriteria &&
      unitsCriteria.every((uc) => {
        const nos = uc.criteria.filter((c) => !c.unmatched);
        return nos.length > 0 && nos.every((c) => c.status !== "none");
      }),
  );

  // Physical Observation Validation
  const hasObservation = Boolean(currentObs);
  const isObsPending = Boolean(
    currentObs && (currentObs.status === "pending" || currentObs.status === "requested"),
  );
  const isObsRejected = Boolean(
    currentObs && (currentObs.status === "rejected" || currentObs.status === "cancelled"),
  );
  const hasAssessorSignature = Boolean(
    currentObs?.signatures?.unitAssessor?.signedAt ||
      currentObs?.signatures?.unitAssessor,
  );
  const hasLearnerSignature = Boolean(
    currentObs?.signatures?.learner?.signedAt ||
      currentObs?.signatures?.learner,
  );
  const isObservationFullyCompleted = Boolean(
    hasObservation &&
      !isObsPending &&
      !isObsRejected &&
      hasFilledObservationForm &&
      hasAssessorSignature &&
      hasLearnerSignature,
  );

  const canMoveToIqam = Boolean(
    !hasMovedToIqam &&
      isRegularAssessmentStage &&
      areAllUnitsApproved &&
      isObservationFullyCompleted,
  );

  const [isMoveToIqamModalOpen, setIsMoveToIqamModalOpen] = useState(false);
  const [isMovingToIqam, setIsMovingToIqam] = useState(false);

  // Unit sign-off is recorded once for every in-scope unit, after the
  // candidate has uploaded all evidence. The backend exposes no read of past
  // sign-offs, so this only tracks sign-offs made in the current session.
  const [hasSignedOffUnits, setHasSignedOffUnits] = useState(false);
  const [isSigningOffUnits, setIsSigningOffUnits] = useState(false);
  const [isConfirmSignoffOpen, setIsConfirmSignoffOpen] = useState(false);
  const [isSignoffSuccessOpen, setIsSignoffSuccessOpen] = useState(false);

  const signOffAllUnits = async (signatureAssetId?: string | null): Promise<boolean> => {
    try {
      const signedAt = new Date().toISOString();
      const resolvedAssetId = signatureAssetId || assessorProfileSig?.assetId || undefined;
      await Promise.all(
        unitsList.map((u) =>
          submitUnitSignoffApi(application.id, u.id, {
            role: "unit_assessor",
            signedAt,
            ...(resolvedAssetId ? { signatureAssetId: resolvedAssetId } : {}),
          }),
        ),
      );
    } catch (err) {
      toast({
        type: "error",
        title: "Sign-Off Failed",
        description:
          err instanceof Error
            ? err.message
            : "Could not sign off one or more units. Please try again.",
      });
      return false;
    }

    setHasSignedOffUnits(true);
    queryClient.invalidateQueries({
      queryKey: APPLICATION_QUERY_KEYS.detail(application.id),
    });
    unitsList.forEach((u) => {
      queryClient.invalidateQueries({
        queryKey: APPLICATION_QUERY_KEYS.unitCriteria(application.id, u.id),
      });
    });
    return true;
  };

  const handleConfirmSignoffAll = async (signatureAssetId?: string) => {
    setIsConfirmSignoffOpen(false);
    setIsSigningOffUnits(true);
    const ok = await signOffAllUnits(signatureAssetId);
    setIsSigningOffUnits(false);
    if (ok) setIsSignoffSuccessOpen(true);
  };

  const handleMoveToIqam = () => {
    if (unitsList.length === 0) {
      toast({
        type: "error",
        title: "Units Not Loaded",
        description:
          "The qualification units for this candidate are not yet loaded. Please refresh the page.",
      });
      return;
    }

    if (unitsWithNoEvidence.length > 0) {
      const missingNames = unitsWithNoEvidence
        .map((u) => u.unitNo)
        .join(", ");
      toast({
        type: "error",
        title: "Candidate Evidence Incomplete",
        description: `Evidence has not been submitted for all qualification units. Missing: ${missingNames}. The candidate must upload evidence for every unit before advancing to Internal Quality Assurance (IQA).`,
      });
      return;
    }

    if (unitsPendingApproval.length > 0) {
      const pendingNames = unitsPendingApproval
        .map((u) => u.unitNo)
        .join(", ");
      toast({
        type: "error",
        title: "Evidence Pending Assessor Approval",
        description: `There is pending or unapproved evidence in: ${pendingNames}. Please review and approve all submitted evidence before handing over this application to IQAM.`,
      });
      return;
    }

    if (!hasObservation) {
      toast({
        type: "error",
        title: "Physical Observation Required",
        description:
          "A direct physical observation has not been conducted for this candidate. The candidate must request an observation session, and both the Physical Observation Log (ARF 02A) and Oral Questioning Record (ARF 04A) must be completed and signed before advancing.",
      });
      return;
    }

    if (isObsPending) {
      toast({
        type: "error",
        title: "Physical Observation Pending Review",
        description:
          "The candidate has requested a physical observation session that is awaiting your acceptance. Please review and accept the session from the sidebar before advancing.",
      });
      return;
    }

    if (isObsRejected) {
      toast({
        type: "error",
        title: "Physical Observation Incomplete",
        description:
          "The physical observation session was rejected or cancelled. A valid observation session must be completed before handing over to IQAM.",
      });
      return;
    }

    if (!hasFilledObservationForm) {
      toast({
        type: "error",
        title: "Observation Forms Incomplete",
        description:
          "Both the Physical Observation Log (ARF 02A) and Oral Questioning Record (ARF 04A) must be filled out and submitted before handing over to IQAM.",
      });
      return;
    }

    if (!hasAssessorSignature && !hasLearnerSignature) {
      toast({
        type: "error",
        title: "Observation Signatures Required",
        description:
          "Both you (the unit assessor) and the candidate must sign off on the completed physical observation report before the application can advance to Internal Quality Assurance.",
      });
      return;
    }

    if (!hasAssessorSignature) {
      toast({
        type: "error",
        title: "Assessor Signature Required",
        description:
          "Please open the observation form and append your signature to sign off on the observation report before advancing.",
      });
      return;
    }

    if (!hasLearnerSignature) {
      toast({
        type: "error",
        title: "Candidate Signature Pending",
        description:
          "The candidate has not yet appended their signature to the completed physical observation report. Both assessor and candidate signatures are mandatory before moving to Internal Quality Assurance.",
      });
      return;
    }

    setIsMoveToIqamModalOpen(true);
  };

  const executeMoveToIqam = async () => {
    if (!areAllUnitsApproved || !isObservationFullyCompleted) {
      handleMoveToIqam();
      return;
    }

    setIsMovingToIqam(true);

    if (!hasSignedOffUnits && !(await signOffAllUnits(assessorProfileSig?.assetId))) {
      setIsMovingToIqam(false);
      return;
    }

    try {
      await reviewApplicationMutation({
        id: application.id,
        payload: {
          decision: "approve",
          stageKey: "regular_assessment",
          feedback: `QAA assessment complete for ${candidateName} — all ${unitsList.length} units and physical observation verified and signed off for Internal Quality Assurance.`,
        },
      });
    } catch {
      setIsMovingToIqam(false);
      return;
    }

    setIsMovingToIqam(false);
    setIsMoveToIqamModalOpen(false);

    toast({
      type: "success",
      title: "Handed over to IQAM",
      description: `All ${unitsList.length} units and physical observation signed off. Application for ${candidateName} has moved to Internal Quality Assurance.`,
    });
  };

  useEffect(() => {
    onRegisterMoveToIqam?.(handleMoveToIqam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    onRegisterMoveToIqam,
    handleMoveToIqam,
    candidateName,
    apiApp?.nsq?.units,
    liveObs,
  ]);

  const isCon04Submitted = Boolean(
    apiApp?.iqamForms?.find((f) => f.key === "iv_report")?.submittedAt ||
      apiApp?.iqamForms?.find((f) => f.key === "iv_report")?.status === "submitted" ||
      apiApp?.iqamForms?.find((f) => f.key === "iv_report")?.status === "completed",
  );
  const isCon05Submitted = Boolean(
    apiApp?.iqamForms?.find((f) => f.key === "assessor_outcomes")?.submittedAt ||
      apiApp?.iqamForms?.find((f) => f.key === "assessor_outcomes")?.status === "submitted" ||
      apiApp?.iqamForms?.find((f) => f.key === "assessor_outcomes")?.status === "completed",
  );
  const isCon06Submitted = Boolean(
    apiApp?.iqamForms?.find((f) => f.key === "final_portfolio")?.submittedAt ||
      apiApp?.iqamForms?.find((f) => f.key === "final_portfolio")?.status === "submitted" ||
      apiApp?.iqamForms?.find((f) => f.key === "final_portfolio")?.status === "completed",
  );
  const isIqamFormsComplete = Boolean(
    (isCon04Submitted && isCon05Submitted && isCon06Submitted) ||
      (apiApp?.iqamForms?.length &&
        apiApp.iqamForms.every(
          (f) =>
            f.status === "submitted" ||
            f.status === "completed" ||
            Boolean(f.submittedAt),
        )),
  );
  // IV approval moves the application past internal_verification (or sets ivOutcome).
  const [hasApprovedIv, setHasApprovedIv] = useState(false);
  const [hasRejectedIv, setHasRejectedIv] = useState(false);
  const [isReviewIvRejectModalOpen, setIsReviewIvRejectModalOpen] = useState(false);
  const isIvApproved =
    hasApprovedIv ||
    Boolean(
      (apiApp as any)?.verification?.ivOutcome === "approve" ||
      (apiApp as any)?.verification?.ivOutcome === "successful" ||
      (application as any)?.verification?.ivOutcome === "approve" ||
      (application as any)?.verification?.ivOutcome === "successful" ||
      (apiApp as any)?.ivReview?.decision === "approve" ||
      (application as any)?.ivApproved ||
      isPastInternalVerification,
    );
  const isIvRejected =
    hasRejectedIv ||
    Boolean(
      (apiApp as any)?.verification?.ivOutcome === "reject" ||
      (apiApp as any)?.verification?.ivOutcome === "rejected" ||
      (application as any)?.verification?.ivOutcome === "reject" ||
      (application as any)?.verification?.ivOutcome === "rejected" ||
      (apiApp as any)?.ivReview?.decision === "reject",
    );

  // EV Review states
  const [isReviewEvApproveModalOpen, setIsReviewEvApproveModalOpen] = useState(false);
  const [isReviewEvRejectModalOpen, setIsReviewEvRejectModalOpen] = useState(false);
  const [hasReviewedEv, setHasReviewedEv] = useState(false);
  const [hasRejectedEv, setHasRejectedEv] = useState(false);
  const isEvApproved =
    hasReviewedEv ||
    Boolean(
      (apiApp as any)?.verification?.evOutcome === "approve" ||
      (apiApp as any)?.verification?.evOutcome === "successful" ||
      (application as any)?.verification?.evOutcome === "approve" ||
      (application as any)?.verification?.evOutcome === "successful" ||
      (apiApp as any)?.evReview?.decision === "approve" ||
      (effectiveStageKey &&
        STAGE_ORDER.indexOf(effectiveStageKey) >
          STAGE_ORDER.indexOf("external_verification")),
    );
  const isEvRejected =
    hasRejectedEv ||
    Boolean(
      (apiApp as any)?.verification?.evOutcome === "reject" ||
      (apiApp as any)?.verification?.evOutcome === "rejected" ||
      (application as any)?.verification?.evOutcome === "reject" ||
      (application as any)?.verification?.evOutcome === "rejected" ||
      (apiApp as any)?.evReview?.decision === "reject",
    );

  useEffect(() => {
    onMoveToIqamStatusChange?.(hasMovedToIqam);
  }, [onMoveToIqamStatusChange, hasMovedToIqam]);

  useEffect(() => {
    onCanMoveToIqamChange?.(canMoveToIqam);
  }, [onCanMoveToIqamChange, canMoveToIqam]);

  const acceptObservation = async (requirements: string[]) => {
    await reviewObservationMutation({
      decision: "accept",
      requirements: requirements.length > 0 ? requirements : undefined,
    });
    clearModalDraft(NSQ_ASSESSOR_OBSERVATION_MODAL);
    if (observation) {
      setObservation({
        ...observation,
        status: "confirmed",
        isSigned: true,
        requirements,
      });
    }
  };

  const rejectObservation = async (reason: string) => {
    await reviewObservationMutation({ decision: "reject", comment: reason });
    if (observation) {
      setObservation({
        ...observation,
        status: "rejected",
        rejectionReason: reason,
      });
    }
  };

  const handleFinalConfirmAcceptObs = async () => {
    setIsConfirmAcceptObsOpen(false);
    try {
      await acceptObservation(pendingAcceptRequirements);
    } catch {
      return;
    }
    setIsAcceptObsSuccessOpen(true);
  };

  const handleRejectObservation = async (reason: string) => {
    setIsRejectObsReasonOpen(false);
    try {
      await rejectObservation(reason);
    } catch {
      return;
    }
    setIsRejectObsSuccessOpen(true);
  };

  // Header callbacks for the IQAM sub-views must keep a stable identity: the
  // views re-run their header effect whenever the callback changes, and that
  // effect updates the parent header, which re-renders this component. Inline
  // arrows made that an infinite update loop. The latest props are read via a
  // ref instead.
  const headerPropsRef = useRef({ onSubViewChange, onUpdateHeader });
  useEffect(() => {
    headerPropsRef.current = { onSubViewChange, onUpdateHeader };
  });
  type IqamHeaderConfig = Parameters<NonNullable<typeof onUpdateHeader>>[0];
  const forwardIqamHeader = useCallback(
    (cfg: IqamHeaderConfig, fallbackTitle: string, withBreadcrumb: boolean) => {
      const { onSubViewChange: onSub, onUpdateHeader: onHeader } =
        headerPropsRef.current;
      onSub?.(cfg?.title || fallbackTitle);
      onHeader?.(
        cfg && withBreadcrumb
          ? { ...cfg, breadcrumb: cfg.breadcrumb || cfg.title }
          : cfg,
      );
    },
    [],
  );
  const handleCon04Header = useCallback(
    (cfg: IqamHeaderConfig) =>
      forwardIqamHeader(cfg, "Comprehensive Internal Verifier Report Form", true),
    [forwardIqamHeader],
  );
  const handleCon05Header = useCallback(
    (cfg: IqamHeaderConfig) =>
      forwardIqamHeader(cfg, "IV Observation & Questioning Checklist", true),
    [forwardIqamHeader],
  );
  const handleCon06Header = useCallback(
    (cfg: IqamHeaderConfig) =>
      forwardIqamHeader(cfg, "Final Portfolio / Award Report Form", true),
    [forwardIqamHeader],
  );
  const handleWorkspaceHeader = useCallback(
    (cfg: IqamHeaderConfig) =>
      forwardIqamHeader(cfg, "IQAM Tools Workspace", false),
    [forwardIqamHeader],
  );

  if (activeSubView === "unit" && selectedUnit) {
    return (
      <NsqAssessorUnitDetailView
        unitId={selectedUnit.id}
        unitNumber={selectedUnit.unitNo}
        unitTitle={selectedUnit.title}
        candidateName={candidateName}
        candidateEmail={candidateEmail}
        candidatePhone={candidatePhone}
        candidatePhotoUrl={application.candidatePhotoUrl}
        applicationId={application.id}
        observation={observation}
        availableUnits={unitsList}
        observationActionLabel={
          hasFilledPhysicalObservationForm || hasFilledObservationForm
            ? "View"
            : "Fill Form"
        }
        onAcceptObservation={acceptObservation}
        onRejectObservation={rejectObservation}
        onBack={handleBackFromUnit}
        onFillObservationForm={() => setActiveSubView("observation_form")}
      />
    );
  }

  if (activeSubView === "observation_form") {
    return (
      <NsqAssessorObservationFormsView
        sessionId={effectiveSessionId}
        candidateName={candidateName}
        applicationId={application.id}
        registrationNo={inductionForm?.data?.registrationNo}
        unitsAssessed={
          observation?.units && observation.units.length > 0
            ? observation.units
                .map(
                  (unitId) =>
                    unitsList.find((u) => u.id === unitId)?.unitNo || unitId,
                )
                .join("/")
            : undefined
        }
        onBack={() => setActiveSubView("overview")}
        onSubmitSuccess={() => {
          queryClient.invalidateQueries({
            queryKey: APPLICATION_QUERY_KEYS.directObservationSession(
              application.id,
              effectiveSessionId,
            ),
          });
          queryClient.invalidateQueries({
            queryKey: APPLICATION_QUERY_KEYS.directObservations(application.id),
          });
          if (observation)
            setObservation({ ...observation, status: "confirmed" });
        }}
      />
    );
  }

  if (isInternalVerificationStage && activeSubView === "iqam_con04") {
    return (
      <ComprehensiveReportView
        applicationId={application.id}
        candidateName={candidateName}
        onBack={() => {
          onUpdateHeader?.(null);
          setActiveSubView("overview");
        }}
        onUpdateHeader={handleCon04Header}
      />
    );
  }

  if (isInternalVerificationStage && activeSubView === "iqam_con05") {
    return (
      <ObservationChecklistView
        applicationId={application.id}
        candidateName={candidateName}
        onBack={() => {
          onUpdateHeader?.(null);
          setActiveSubView("overview");
        }}
        onUpdateHeader={handleCon05Header}
      />
    );
  }

  if (isInternalVerificationStage && activeSubView === "iqam_con06") {
    return (
      <FinalPortfolioReportView
        applicationId={application.id}
        candidateName={candidateName}
        onBack={() => {
          onUpdateHeader?.(null);
          setActiveSubView("overview");
        }}
        onUpdateHeader={handleCon06Header}
      />
    );
  }

  if (isInternalVerificationStage && activeSubView === "iqam_workspace") {
    return (
      <IqamToolsDashboard
        initialToolId="CON/04/IQAM"
        initialApplicationId={application.id}
        initialCentreId={apiApp?.centreId || (application as any)?.centreId}
        initialCandidateName={candidateName}
        onBack={() => {
          onUpdateHeader?.(null);
          setActiveSubView("overview");
        }}
        onUpdateHeader={handleWorkspaceHeader}
      />
    );
  }

  return (
    <div className="w-full flex flex-col items-center select-text">
      <div className="w-full max-w-7xl xl:max-w-360 mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 flex flex-col gap-6 w-full">
            {/* 1. Assessment Progress Stepper Card */}
            <div className="bg-white rounded-3xl p-4 sm:p-7 shadow-xs border border-gray-100 flex flex-col gap-6">
              <h3 className="text-base sm:text-lg font-bold text-gray-900 tracking-tight">
                Assessment Progress
              </h3>

              {/* Steps Progress — driven by GET /applications/{id}/stages */}
              <div className="relative flex items-start justify-between w-full px-1 sm:px-10">
                {/* Connector line background */}
                <div className="absolute left-8 right-8 top-3.5 h-[1.5px] bg-gray-200 z-0" />
                <div
                  className="absolute left-8 top-3.5 h-[1.5px] z-0 bg-[#10b981] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />

                {progressSteps.map((step) => {
                  const isComplete = step.status === "successful";
                  const isRejectedStep = step.status === "rejected";
                  const isActive =
                    !isComplete && !isRejectedStep && step.status !== "not_started";

                  return (
                    <div
                      key={step.key}
                      className="flex flex-col items-center gap-2.5 z-10 flex-1 min-w-0 px-0.5"
                    >
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-all shrink-0 ${
                          isComplete
                            ? "bg-[#10b981] shadow-xs"
                            : isRejectedStep
                              ? "bg-red-500 shadow-xs"
                              : isActive
                                ? "bg-[#fbab2a] shadow-xs"
                                : "border border-gray-400 bg-white"
                        }`}
                      >
                        {(isComplete || isRejectedStep || isActive) && (
                          <div className="w-2.5 h-2.5 rounded-full bg-white" />
                        )}
                      </div>
                      <span
                        className={`w-full text-[8px] xs:text-[9px] sm:text-xs text-center font-medium leading-tight wrap-break-word ${
                          isComplete
                            ? "text-[#10b981] font-semibold"
                            : isRejectedStep
                              ? "text-red-500 font-semibold"
                              : isActive
                                ? "text-[#fbab2a] font-semibold"
                                : "text-gray-400"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* External Verification (EV) Review Card — only rendered for the assigned EV or upon rejection */}
            {isAssignedEv && (isExternalVerificationStage || isEvRejected) && !isEvApproved && (
              <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-xs border border-gray-100 flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#8A1538]/10 text-[#8A1538] flex items-center justify-center font-extrabold text-sm shrink-0">
                      EQA
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-neutral-primary tracking-tight">
                        External Verification (EV) Review
                      </h3>
                      <p className="text-xs text-neutral-secondary">
                        Awarding Body quality audit confirming candidate competence against national occupational standards.
                      </p>
                    </div>
                  </div>
                  <span
                    className={`self-start sm:self-auto text-[11px] font-bold px-3 py-1 rounded-xl shrink-0 ${
                      isEvRejected
                        ? "text-rose-800 bg-rose-50 border border-rose-200/80"
                        : "text-[#8A1538] bg-[#8A1538]/10 border border-[#8A1538]/20"
                    }`}
                  >
                    {isEvRejected ? "Remediation Required" : "Awarding Body Stage"}
                  </span>
                </div>

                {/* Audit Context Checklist Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <div className="bg-[#f8f9fb] rounded-2xl p-3 border border-gray-100 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <FiCheckCircle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-neutral-primary truncate">
                        {unitsList.filter(isUnitFullyApproved).length} of {unitsList.length} Units
                      </p>
                      <p className="text-[11px] text-neutral-secondary truncate">Assessor Approved</p>
                    </div>
                  </div>

                  <div className="bg-[#f8f9fb] rounded-2xl p-3 border border-gray-100 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <FiCheckCircle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-neutral-primary truncate">
                        IV Review Cleared
                      </p>
                      <p className="text-[11px] text-neutral-secondary truncate">{resolvedIvName}</p>
                    </div>
                  </div>

                  <div className="bg-[#f8f9fb] rounded-2xl p-3 border border-gray-100 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#8A1538]/10 text-[#8A1538] flex items-center justify-center shrink-0">
                      <FiAward className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-neutral-primary truncate">
                        {resolvedEvName}
                      </p>
                      <p className="text-[11px] text-neutral-secondary truncate">External Verifier (EQA)</p>
                    </div>
                  </div>
                </div>

                {isEvRejected ? (
                  <div className="p-4 bg-rose-50/80 rounded-2xl border border-rose-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800">
                    <div className="flex items-start sm:items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                        <FiAlertCircle className="w-4 h-4 text-rose-600" />
                      </div>
                      <div>
                        <p className="font-bold text-rose-900 text-sm">External Verification Rejected</p>
                        <p className="text-rose-700 mt-0.5">
                          Remediation has been requested. The assessment centre and verifiers have been notified to address feedback.
                        </p>
                      </div>
                    </div>
                    <span className="self-start sm:self-center text-xs font-bold text-rose-800 bg-rose-100/80 px-3 py-1 rounded-lg shrink-0">
                      Remediation Required
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 pt-1">
                    <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/70 text-xs text-slate-700 flex items-start gap-2.5">
                      <FiAlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" />
                      <span>
                        As the assigned External Verifier, review the candidate's portfolio, unit criteria, and IV records above. Your decision confirms national occupational competence.
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-gray-100">
                      <span className="text-xs text-neutral-secondary">
                        Your review decision advances the candidate to the Certification stage.
                      </span>

                      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setIsReviewEvRejectModalOpen(true)}
                          className="h-10 px-4 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 active:bg-rose-100 text-rose-700 font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                          <FiX className="w-4 h-4 shrink-0" />
                          <span>Reject Application</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsReviewEvApproveModalOpen(true)}
                          className="h-10 px-5 rounded-xl bg-[#1E7F4C] hover:bg-[#16643B] active:bg-[#125230] text-white font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs hover:shadow"
                        >
                          <FiCheck className="w-4 h-4 shrink-0 stroke-[2.5]" />
                          <span>Approve Candidate (Mark Competent)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {isIqaView ? (
              <>
                {/* 1. IQAM Forms Card Prominent in IQA view */}
                <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-xs border border-gray-100 flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base sm:text-lg font-extrabold text-neutral-primary tracking-tight">
                        IQAM Verification Forms
                      </h3>
                      {(() => {
                        const ivReportSubmitted = Boolean(
                          apiApp?.iqamForms?.find((f) => f.key === "iv_report")
                            ?.submittedAt,
                        );
                        const finalPortfolioSubmitted = Boolean(
                          apiApp?.iqamForms?.find(
                            (f) => f.key === "final_portfolio",
                          )?.submittedAt,
                        );
                        return ivReportSubmitted && finalPortfolioSubmitted ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                            Up to Date
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-amber-500/10 text-amber-700">
                            Attention Required
                          </span>
                        );
                      })()}
                    </div>

                    <span className="self-start sm:self-auto text-[11px] font-bold text-neutral-secondary bg-gray-50 border border-gray-200/80 px-2.5 py-1 rounded-xl">
                      {isAssignedIv
                        ? "Assigned Internal Verifier"
                        : "Internal Verification"}
                    </span>
                  </div>

                  <div className="flex flex-col gap-3">
                    {/* CON 04 */}
                    {(() => {
                      const isSub = Boolean(apiApp?.iqamForms?.find((f) => f.key === "iv_report")?.submittedAt);
                      return (
                        <div className="p-3.5 sm:p-4.5 bg-gray-50/80 hover:bg-gray-100/80 rounded-2xl border border-gray-100/90 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#900B27]/10 text-[#900B27] tracking-wider uppercase shrink-0">
                                CON 04
                              </span>
                              <div className="sm:hidden">
                                {isSub ? (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                    Submitted
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/10 text-amber-700">
                                    Pending
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col min-w-0">
                              <h4 className="text-xs sm:text-sm font-bold text-neutral-primary leading-snug">
                                Comprehensive Internal Verifier Report Form
                              </h4>
                              <span className="text-[11px] text-gray-500 font-normal mt-0.5">
                                CON/04/IQAM • Verification & Quality Evaluation
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-200/50 sm:border-transparent">
                            <div className="hidden sm:block shrink-0">
                              {isSub ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                  Submitted
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700">
                                  Pending
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveSubView("iqam_con04")}
                              className={`w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
                                isSub
                                  ? "border border-gray-200 text-gray-700 hover:bg-gray-100 bg-white"
                                  : isAssignedIv
                                    ? "bg-[#900B27] hover:bg-[#72081f] text-white shadow-xs"
                                    : "text-[#fbab2a] hover:underline"
                              }`}
                            >
                              {!isSub && isAssignedIv ? (
                                <>
                                  <FiEdit3 className="w-3.5 h-3.5" />
                                  <span>Fill Form</span>
                                </>
                              ) : (
                                <span>View</span>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    {/* CON 05 & CON 06 — visible only to the assigned IQAM */}
                    {isAssignedIv && (
                      <>
                    {/* CON 05 */}
                    {(() => {
                      const isSub = Boolean(apiApp?.iqamForms?.find((f) => f.key === "assessor_outcomes")?.submittedAt);
                      return (
                        <div className="p-3.5 sm:p-4.5 bg-gray-50/80 hover:bg-gray-100/80 rounded-2xl border border-gray-100/90 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#900B27]/10 text-[#900B27] tracking-wider uppercase shrink-0">
                                CON 05
                              </span>
                              <div className="sm:hidden">
                                {isSub ? (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                    Submitted
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/10 text-amber-700">
                                    Pending
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col min-w-0">
                              <h4 className="text-xs sm:text-sm font-bold text-neutral-primary leading-snug">
                                IV Observation &amp; Questioning Checklist
                              </h4>
                              <span className="text-[11px] text-gray-500 font-normal mt-0.5">
                                CON/05/IQAM • Assessor Practice Observation
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-200/50 sm:border-transparent">
                            <div className="hidden sm:block shrink-0">
                              {isSub ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                  Submitted
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700">
                                  Pending
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveSubView("iqam_con05")}
                              className={`w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
                                isSub
                                  ? "border border-gray-200 text-gray-700 hover:bg-gray-100 bg-white"
                                  : isAssignedIv
                                    ? "bg-[#900B27] hover:bg-[#72081f] text-white shadow-xs"
                                    : "text-[#fbab2a] hover:underline"
                              }`}
                            >
                              {!isSub && isAssignedIv ? (
                                <>
                                  <FiEdit3 className="w-3.5 h-3.5" />
                                  <span>Fill Checklist</span>
                                </>
                              ) : (
                                <span>View</span>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    {/* CON 06 */}
                    {(() => {
                      const isSub = Boolean(apiApp?.iqamForms?.find((f) => f.key === "final_portfolio")?.submittedAt);
                      return (
                        <div className="p-3.5 sm:p-4.5 bg-gray-50/80 hover:bg-gray-100/80 rounded-2xl border border-gray-100/90 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#900B27]/10 text-[#900B27] tracking-wider uppercase shrink-0">
                                CON 06
                              </span>
                              <div className="sm:hidden">
                                {isSub ? (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                    Submitted
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/10 text-amber-700">
                                    Pending
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col min-w-0">
                              <h4 className="text-xs sm:text-sm font-bold text-neutral-primary leading-snug">
                                Final Portfolio / Award Report Form
                              </h4>
                              <span className="text-[11px] text-gray-500 font-normal mt-0.5">
                                CON/06/IQAM • Final Award & Verification Audit
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-200/50 sm:border-transparent">
                            <div className="hidden sm:block shrink-0">
                              {isSub ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                  Submitted
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700">
                                  Pending
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveSubView("iqam_con06")}
                              className={`w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
                                isSub
                                  ? "border border-gray-200 text-gray-700 hover:bg-gray-100 bg-white"
                                  : isAssignedIv
                                    ? "bg-[#900B27] hover:bg-[#72081f] text-white shadow-xs"
                                    : "text-[#fbab2a] hover:underline"
                              }`}
                            >
                              {!isSub && isAssignedIv ? (
                                <>
                                  <FiEdit3 className="w-3.5 h-3.5" />
                                  <span>Fill Report</span>
                                </>
                              ) : (
                                <span>View</span>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="pt-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 border-t border-gray-100">
                      <span className="text-xs text-neutral-secondary font-medium leading-relaxed">
                        Need to review sampling plans, records or candidate allocations?
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveSubView("iqam_workspace")}
                        className="text-xs font-bold text-[#fbab2a] hover:text-[#e89b1f] hover:underline flex items-center gap-1.5 cursor-pointer shrink-0 py-1"
                      >
                        <span>Open Full IQAM Workspace (CON 01 – CON 06)</span>
                        <FiArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                      </>
                    )}
                  </div>

                  {isIvRejected ? (
                    <div className="p-3.5 bg-rose-50 rounded-xl border border-rose-200/80 flex items-center justify-between gap-3 text-xs text-rose-800">
                      <div className="flex items-center gap-2 font-bold">
                        <FiAlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>Internal Verification Rejected</span>
                      </div>
                      <span className="text-[11px] font-semibold text-rose-700 bg-rose-100/70 px-2.5 py-0.5 rounded-lg">
                        Remediation Required
                      </span>
                    </div>
                  ) : !isIvApproved ? (
                    isAssignedIv ? (
                      <div className="pt-2 flex flex-col gap-2.5">
                        <div
                          className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                            isIqamFormsComplete
                              ? "bg-emerald-50 border-emerald-200/70 text-emerald-900"
                              : "bg-amber-50 border-amber-200/70 text-amber-900"
                          }`}
                        >
                          {isIqamFormsComplete ? (
                            <FiCheckCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                          ) : (
                            <FiAlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                          )}
                          <span>
                            {isIqamFormsComplete
                              ? "All required IQAM verification forms have been submitted. You can now approve the IV stage and mark the candidate competent."
                              : "Complete and submit all required IQAM verification forms (CON 04, CON 05, and CON 06) above to unlock candidate approval and mark competent."}
                          </span>
                        </div>
                        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setIsReviewIvRejectModalOpen(true)}
                            className="h-10 px-4 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 active:bg-rose-100 text-rose-700 font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                          >
                            <FiX className="w-4 h-4 shrink-0" />
                            <span>Reject IV Stage</span>
                          </button>
                          {isIqamFormsComplete && (
                            <button
                              type="button"
                              onClick={() => setIsReviewIvModalOpen(true)}
                              className="h-10 px-5 rounded-xl bg-[#fbab2a] hover:bg-[#e89b1f] active:bg-[#d68b16] text-white font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs hover:shadow"
                            >
                              <FiCheck className="w-4 h-4 shrink-0 stroke-[2.5]" />
                              <span>Approve Candidate (Mark Competent)</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3.5 bg-amber-50/80 rounded-xl border border-amber-200/70 flex items-center justify-between gap-3 text-xs text-amber-900">
                        <div className="flex items-center gap-2 font-semibold">
                          <FiAlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>Internal Verification in Progress</span>
                        </div>
                        <span className="text-[11px] text-amber-800 font-medium">
                          Awaiting review decision by assigned IV ({resolvedIvName})
                        </span>
                      </div>
                    )
                  ) : (
                    <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200/80 flex items-center justify-between gap-3 text-xs text-emerald-800">
                      <div className="flex items-center gap-2 font-bold">
                        <FiCheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Internal Verification Approved</span>
                      </div>
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/70 px-2.5 py-0.5 rounded-lg">
                        Ready to Forward
                      </span>
                    </div>
                  )}
                </div>

                <QualificationStandardCard
                  tradeName={tradeName}
                  qualificationCode={unitsList[0]?.unitNo}
                  evidenceTypes={evidenceTypesText}
                  sector={apiApp?.sector?.name}
                  level={
                    apiApp?.nsq?.wishedQualificationLevel
                      ? `Level ${apiApp.nsq.wishedQualificationLevel.level}`
                      : undefined
                  }
                />

                <QualificationUnitsList
                  tradeName={tradeName}
                  level={
                    apiApp?.nsq?.wishedQualificationLevel
                      ? `Level ${apiApp.nsq.wishedQualificationLevel.level}`
                      : undefined
                  }
                  units={unitsList}
                  onSelectUnit={handleSelectUnit}
                  isLoading={isLoadingApp}
                />
              </>
            ) : (
              <>
                <QualificationStandardCard
                  tradeName={tradeName}
                  qualificationCode={unitsList[0]?.unitNo}
                  evidenceTypes={evidenceTypesText}
                  sector={apiApp?.sector?.name}
                  level={
                    apiApp?.nsq?.wishedQualificationLevel
                      ? `Level ${apiApp.nsq.wishedQualificationLevel.level}`
                      : undefined
                  }
                />
                <CandidateInductionTriggerCard
                  onView={() => setIsInductionModalOpen(true)}
                />

                {/* Unit Sign-Off — one sign-off for every in-scope unit, shown
                    once the candidate has uploaded evidence for every criterion. */}
                {isRegularAssessmentStage && !hasMovedToIqam && hasAllEvidenceUploaded && (
                  <div
                    className={`rounded-3xl p-5 sm:p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      hasSignedOffUnits
                        ? "bg-[#1E7F4C]/5 border-[#1E7F4C]/30"
                        : "bg-white border-gray-100 shadow-sm"
                    }`}
                  >
                    <div className="flex flex-col gap-0.5">
                      <h4 className="text-sm sm:text-base font-extrabold text-neutral-primary">
                        {hasSignedOffUnits ? "Units Signed Off" : "Unit Sign-Off"}
                      </h4>
                      <p className="text-xs text-neutral-secondary">
                        {hasSignedOffUnits
                          ? `You've signed off all ${unitsList.length} unit(s) as the assigned assessor.`
                          : areAllUnitsApproved
                            ? `The candidate has uploaded all evidence and it's approved — sign off all ${unitsList.length} unit(s).`
                            : "The candidate has uploaded all evidence. Approve every item before signing off the units."}
                      </p>
                    </div>

                    {hasSignedOffUnits ? (
                      <span className="flex items-center gap-1.5 text-[#1E7F4C] font-bold text-xs shrink-0">
                        <FiCheckCircle className="w-4 h-4" />
                        Signed
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!areAllUnitsApproved || isSigningOffUnits}
                        onClick={() => setIsConfirmSignoffOpen(true)}
                        className="w-full sm:w-auto px-5 py-2.5 bg-[#fbab2a] hover:bg-[#e89b1f] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm rounded-xl shadow-md cursor-pointer transition-all shrink-0"
                      >
                        {isSigningOffUnits ? "Signing Off..." : "Sign Off All Units"}
                      </button>
                    )}
                  </div>
                )}

                <QualificationUnitsList
                  tradeName={tradeName}
                  level={
                    apiApp?.nsq?.wishedQualificationLevel
                      ? `Level ${apiApp.nsq.wishedQualificationLevel.level}`
                      : undefined
                  }
                  units={unitsList}
                  onSelectUnit={handleSelectUnit}
                  isLoading={isLoadingApp}
                />

                {/* 4. IQAM Forms Card — status from GET /applications/{id} `iqamForms` */}
                {isInternalVerificationStage && (
                  <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-xs border border-gray-100 flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base sm:text-lg font-extrabold text-neutral-primary tracking-tight">
                          IQAM Forms
                        </h3>
                        {(() => {
                          const ivReportSubmitted = Boolean(
                            apiApp?.iqamForms?.find((f) => f.key === "iv_report")
                              ?.submittedAt,
                          );
                          const finalPortfolioSubmitted = Boolean(
                            apiApp?.iqamForms?.find(
                              (f) => f.key === "final_portfolio",
                            )?.submittedAt,
                          );
                          return ivReportSubmitted && finalPortfolioSubmitted ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                              Up to Date
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-amber-500/10 text-amber-700">
                              Attention Required
                            </span>
                          );
                        })()}
                      </div>

                      {isAssignedIv && (
                        <span className="self-start sm:self-auto text-[11px] font-bold text-neutral-secondary bg-gray-50 border border-gray-200/80 px-2.5 py-1 rounded-xl">
                          Assigned Verifier
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-3">
                      {/* CON 04 */}
                      {(() => {
                        const isSub = Boolean(apiApp?.iqamForms?.find((f) => f.key === "iv_report")?.submittedAt);
                        return (
                          <div className="p-3.5 sm:p-4.5 bg-gray-50/80 hover:bg-gray-100/80 rounded-2xl border border-gray-100/90 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                            <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#900B27]/10 text-[#900B27] tracking-wider uppercase shrink-0">
                                  CON 04
                                </span>
                                <div className="sm:hidden">
                                  {isSub ? (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                      Submitted
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/10 text-amber-700">
                                      Pending
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex flex-col min-w-0">
                                <h4 className="text-xs sm:text-sm font-bold text-neutral-primary leading-snug">
                                  Comprehensive Internal Verifier Report Form
                                </h4>
                                <span className="text-[11px] text-gray-500 font-normal mt-0.5">
                                  CON/04/IQAM • Verification & Quality Evaluation
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-200/50 sm:border-transparent">
                              <div className="hidden sm:block shrink-0">
                                {isSub ? (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                    Submitted
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700">
                                    Pending
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveSubView("iqam_con04")}
                                className={`w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
                                  isSub
                                    ? "border border-gray-200 text-gray-700 hover:bg-gray-100 bg-white"
                                    : isAssignedIv
                                      ? "bg-[#900B27] hover:bg-[#72081f] text-white shadow-xs"
                                      : "text-[#fbab2a] hover:underline"
                                }`}
                              >
                                {!isSub && isAssignedIv ? (
                                  <>
                                    <FiEdit3 className="w-3.5 h-3.5" />
                                    <span>Fill Form</span>
                                  </>
                                ) : (
                                  <span>View</span>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      {/* CON 05 & CON 06 — visible only to the assigned IQAM */}
                      {isAssignedIv && (
                        <>
                      {/* CON 05 */}
                      {(() => {
                        const isSub = Boolean(apiApp?.iqamForms?.find((f) => f.key === "assessor_outcomes")?.submittedAt);
                        return (
                          <div className="p-3.5 sm:p-4.5 bg-gray-50/80 hover:bg-gray-100/80 rounded-2xl border border-gray-100/90 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                            <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#900B27]/10 text-[#900B27] tracking-wider uppercase shrink-0">
                                  CON 05
                                </span>
                                <div className="sm:hidden">
                                  {isSub ? (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                      Submitted
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/10 text-amber-700">
                                      Pending
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex flex-col min-w-0">
                                <h4 className="text-xs sm:text-sm font-bold text-neutral-primary leading-snug">
                                  IV Observation &amp; Questioning Checklist
                                </h4>
                                <span className="text-[11px] text-gray-500 font-normal mt-0.5">
                                  CON/05/IQAM • Assessor Practice Observation
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-200/50 sm:border-transparent">
                              <div className="hidden sm:block shrink-0">
                                {isSub ? (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                    Submitted
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700">
                                    Pending
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveSubView("iqam_con05")}
                                className={`w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
                                  isSub
                                    ? "border border-gray-200 text-gray-700 hover:bg-gray-100 bg-white"
                                    : isAssignedIv
                                      ? "bg-[#900B27] hover:bg-[#72081f] text-white shadow-xs"
                                      : "text-[#fbab2a] hover:underline"
                                }`}
                              >
                                {!isSub && isAssignedIv ? (
                                  <>
                                    <FiEdit3 className="w-3.5 h-3.5" />
                                    <span>Fill Checklist</span>
                                  </>
                                ) : (
                                  <span>View</span>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      {/* CON 06 */}
                      {(() => {
                        const isSub = Boolean(apiApp?.iqamForms?.find((f) => f.key === "final_portfolio")?.submittedAt);
                        return (
                          <div className="p-3.5 sm:p-4.5 bg-gray-50/80 hover:bg-gray-100/80 rounded-2xl border border-gray-100/90 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                            <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#900B27]/10 text-[#900B27] tracking-wider uppercase shrink-0">
                                  CON 06
                                </span>
                                <div className="sm:hidden">
                                  {isSub ? (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                      Submitted
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/10 text-amber-700">
                                      Pending
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex flex-col min-w-0">
                                <h4 className="text-xs sm:text-sm font-bold text-neutral-primary leading-snug">
                                  Final Portfolio / Award Report Form
                                </h4>
                                <span className="text-[11px] text-gray-500 font-normal mt-0.5">
                                  CON/06/IQAM • Final Award & Verification Audit
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-200/50 sm:border-transparent">
                              <div className="hidden sm:block shrink-0">
                                {isSub ? (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#1E7F4C]/10 text-[#1E7F4C]">
                                    Submitted
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700">
                                    Pending
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveSubView("iqam_con06")}
                                className={`w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
                                  isSub
                                    ? "border border-gray-200 text-gray-700 hover:bg-gray-100 bg-white"
                                    : isAssignedIv
                                      ? "bg-[#900B27] hover:bg-[#72081f] text-white shadow-xs"
                                      : "text-[#fbab2a] hover:underline"
                                }`}
                              >
                                {!isSub && isAssignedIv ? (
                                  <>
                                    <FiEdit3 className="w-3.5 h-3.5" />
                                    <span>Fill Report</span>
                                  </>
                                ) : (
                                  <span>View</span>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="pt-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 border-t border-gray-100">
                        <span className="text-xs text-neutral-secondary font-medium leading-relaxed">
                          Need to review sampling plans, records or candidate allocations?
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveSubView("iqam_workspace")}
                          className="text-xs font-bold text-[#fbab2a] hover:text-[#e89b1f] hover:underline flex items-center gap-1.5 cursor-pointer shrink-0 py-1"
                        >
                          <span>Open Full IQAM Workspace (CON 01 – CON 06)</span>
                          <FiArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                        </>
                      )}
                    </div>

                    {isIvRejected ? (
                      <div className="p-3.5 bg-rose-50 rounded-xl border border-rose-200/80 flex items-center justify-between gap-3 text-xs text-rose-800">
                        <div className="flex items-center gap-2 font-bold">
                          <FiAlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>Internal Verification Rejected</span>
                        </div>
                        <span className="text-[11px] font-semibold text-rose-700 bg-rose-100/70 px-2.5 py-0.5 rounded-lg">
                          Remediation Required
                        </span>
                      </div>
                    ) : !isIvApproved ? (
                      isAssignedIv ? (
                        <div className="pt-2 flex flex-col gap-2.5">
                          <div
                            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                              isIqamFormsComplete
                                ? "bg-emerald-50 border-emerald-200/70 text-emerald-900"
                                : "bg-amber-50 border-amber-200/70 text-amber-900"
                            }`}
                          >
                            {isIqamFormsComplete ? (
                              <FiCheckCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                            ) : (
                              <FiAlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                            )}
                            <span>
                              {isIqamFormsComplete
                                ? "All required IQAM verification forms have been submitted. You can now approve the IV stage and mark the candidate competent."
                                : "Complete and submit all required IQAM verification forms (CON 04, CON 05, and CON 06) above to unlock candidate approval and mark competent."}
                            </span>
                          </div>
                          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                            <button
                              type="button"
                              onClick={() => setIsReviewIvRejectModalOpen(true)}
                              className="h-10 px-4 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 active:bg-rose-100 text-rose-700 font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                            >
                              <FiX className="w-4 h-4 shrink-0" />
                              <span>Reject IV Stage</span>
                            </button>
                            {isIqamFormsComplete && (
                              <button
                                type="button"
                                onClick={() => setIsReviewIvModalOpen(true)}
                                className="h-10 px-5 rounded-xl bg-[#fbab2a] hover:bg-[#e89b1f] active:bg-[#d68b16] text-white font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs hover:shadow"
                              >
                                <FiCheck className="w-4 h-4 shrink-0 stroke-[2.5]" />
                                <span>Approve Candidate (Mark Competent)</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="p-3.5 bg-amber-50/80 rounded-xl border border-amber-200/70 flex items-center justify-between gap-3 text-xs text-amber-900">
                          <div className="flex items-center gap-2 font-semibold">
                            <FiAlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Internal Verification in Progress</span>
                          </div>
                          <span className="text-[11px] text-amber-800 font-medium">
                            Awaiting review decision by assigned IV ({resolvedIvName})
                          </span>
                        </div>
                      )
                    ) : (
                      <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200/80 flex items-center justify-between gap-3 text-xs text-emerald-800">
                        <div className="flex items-center gap-2 font-bold">
                          <FiCheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>Internal Verification Approved</span>
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/70 px-2.5 py-0.5 rounded-lg">
                          Ready to Forward
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="lg:col-span-4 w-full">
            <NsqAssessorSidebar
              candidate={{
                name: candidateName,
                email: candidateEmail,
                phone: candidatePhone,
                photoUrl: application.candidatePhotoUrl,
              }}
              observation={observation}
              observationActionLabel={
                hasFilledPhysicalObservationForm || hasFilledObservationForm
                  ? "View"
                  : "Fill Form"
              }
              onOpenObservationModal={() => setIsObsModalOpen(true)}
              onFillObservationForm={() => setActiveSubView("observation_form")}
            />
          </div>
        </div>
      </div>

      <NsqAssessorInductionModal
        isOpen={isInductionModalOpen}
        onClose={() => setIsInductionModalOpen(false)}
        candidateName={candidateName}
        tradeName={tradeName}
        inductionData={inductionForm}
      />

      {observation && (
        <NsqAssessorObservationModal
          isOpen={isObsModalOpen}
          onClose={() => setIsObsModalOpen(false)}
          details={observation}
          availableUnits={unitsList}
          onAccept={(payload) => {
            setPendingAcceptRequirements(payload.requirements);
            setIsObsModalOpen(false);
            setIsConfirmAcceptObsOpen(true);
          }}
          onReject={() => {
            setIsObsModalOpen(false);
            setIsRejectObsReasonOpen(true);
          }}
        />
      )}

      <ConfirmAcceptObservationModal
        isOpen={isConfirmAcceptObsOpen}
        onClose={() => setIsConfirmAcceptObsOpen(false)}
        onConfirm={handleFinalConfirmAcceptObs}
      />

      <RejectEvidenceModal
        isOpen={isRejectObsReasonOpen}
        modalKey={NSQ_REJECT_OBSERVATION_MODAL}
        onClose={() => setIsRejectObsReasonOpen(false)}
        onSubmit={handleRejectObservation}
        title="Reject Observation Request"
        subtitle="Let the candidate know why this request is being rejected"
        submitLabel="Reject Request"
      />

      <ObservationAcceptedSuccessModal
        isOpen={isAcceptObsSuccessOpen}
        onClose={() => setIsAcceptObsSuccessOpen(false)}
      />

      <ObservationRejectedSuccessModal
        isOpen={isRejectObsSuccessOpen}
        onClose={() => setIsRejectObsSuccessOpen(false)}
      />

      <ReviewVerifierModal
        isOpen={isReviewIvModalOpen}
        onClose={() => setIsReviewIvModalOpen(false)}
        applicationId={application.id}
        verifierType="internal"
        verifierName={resolvedIvName}
        decision="approve"
        onSuccess={() => {
          setHasApprovedIv(true);
          queryClient.invalidateQueries({
            queryKey: APPLICATION_QUERY_KEYS.detail(application.id),
          });
          queryClient.invalidateQueries({
            queryKey: APPLICATION_QUERY_KEYS.stages(application.id),
          });
        }}
      />

      <ReviewVerifierModal
        isOpen={isReviewIvRejectModalOpen}
        onClose={() => setIsReviewIvRejectModalOpen(false)}
        applicationId={application.id}
        verifierType="internal"
        verifierName={resolvedIvName}
        decision="reject"
        onSuccess={() => {
          setHasRejectedIv(true);
          queryClient.invalidateQueries({
            queryKey: APPLICATION_QUERY_KEYS.detail(application.id),
          });
          queryClient.invalidateQueries({
            queryKey: APPLICATION_QUERY_KEYS.stages(application.id),
          });
        }}
      />

      <ReviewVerifierModal
        isOpen={isReviewEvApproveModalOpen}
        onClose={() => setIsReviewEvApproveModalOpen(false)}
        applicationId={application.id}
        verifierType="external"
        verifierName={resolvedEvName}
        decision="approve"
        onSuccess={() => {
          setHasReviewedEv(true);
          queryClient.invalidateQueries({
            queryKey: APPLICATION_QUERY_KEYS.detail(application.id),
          });
          queryClient.invalidateQueries({
            queryKey: APPLICATION_QUERY_KEYS.stages(application.id),
          });
        }}
      />

      <ReviewVerifierModal
        isOpen={isReviewEvRejectModalOpen}
        onClose={() => setIsReviewEvRejectModalOpen(false)}
        applicationId={application.id}
        verifierType="external"
        verifierName={resolvedEvName}
        decision="reject"
        onSuccess={() => {
          setHasReviewedEv(true);
          queryClient.invalidateQueries({
            queryKey: APPLICATION_QUERY_KEYS.detail(application.id),
          });
          queryClient.invalidateQueries({
            queryKey: APPLICATION_QUERY_KEYS.stages(application.id),
          });
        }}
      />

      <AnimatePresence>
        {isMoveToIqamModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs select-text" onClick={(e) => { if (e.target === e.currentTarget) setIsMoveToIqamModalOpen(false); }}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative border border-gray-100 flex flex-col gap-5"
            >
              <button
                type="button"
                onClick={() => setIsMoveToIqamModalOpen(false)}
                className="absolute top-6 right-6 p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all cursor-pointer"
              >
                <FiX className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <FiCheckCircle className="w-6 h-6 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">
                    Hand Over to Internal Verification (IQAM)?
                  </h3>
                  <p className="text-xs text-gray-500">
                    Candidate:{" "}
                    <span className="font-semibold text-gray-700">
                      {candidateName}
                    </span>
                  </p>
                </div>
              </div>

              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500 font-medium">
                    Total Qualification Units:
                  </span>
                  <span className="font-bold text-gray-900">
                    {unitsList.length}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500 font-medium">
                    Units with Approved Evidence:
                  </span>
                  <span className="font-bold text-emerald-600">
                    {unitsList.length} of {unitsList.length} (100% Complete)
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500 font-medium">
                    Physical Observation &amp; Oral Exam:
                  </span>
                  <span className="font-bold text-emerald-600 flex items-center gap-1">
                    <FiCheck className="w-3.5 h-3.5" />
                    Completed &amp; Signed
                  </span>
                </div>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-800 flex items-start gap-2.5">
                <FiCheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Assessment Requirements Met: </span>
                  All qualification units have approved evidence and the physical observation record is signed by both assessor and candidate.
                </div>
              </div>

              <p className="text-xs text-gray-500 leading-relaxed">
                Advancing will sign off all qualification units and transition the
                application to the <strong>Internal Verification (IQA)</strong>{" "}
                stage for sampling and quality assurance by the Internal Verifier.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsMoveToIqamModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <Button
                  type="button"
                  variant="amber"
                  loading={isMovingToIqam}
                  onClick={executeMoveToIqam}
                  className="px-6 py-2.5 bg-[#fbab2a] hover:bg-[#e89b1f] text-white text-xs font-bold rounded-xl shadow-md cursor-pointer border-none"
                >
                  Confirm &amp; Move to IQAM
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmSignoffUnitModal
        isOpen={isConfirmSignoffOpen}
        onClose={() => setIsConfirmSignoffOpen(false)}
        onConfirm={handleConfirmSignoffAll}
        unitLabel={`All ${unitsList.length} Unit(s)`}
        description="You're confirming every criterion in every unit has been reviewed and its evidence approved. This cannot be undone."
        confirmLabel="Yes, Sign Off All Units"
        isLoading={isSigningOffUnits}
      />
      <UnitSignedOffSuccessModal
        isOpen={isSignoffSuccessOpen}
        onClose={() => setIsSignoffSuccessOpen(false)}
        title="Units Signed Off"
        description="Your sign-off for all units has been recorded."
      />
    </div>
  );
};
