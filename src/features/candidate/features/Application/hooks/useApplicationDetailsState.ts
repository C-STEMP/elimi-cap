"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/src/components/ui/toast";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import {
  useGetApplicationById, useGetApplicationStages,
  useGetPaymentQuote, useGetApplicationReceipt,
  useWithdrawApplication,
} from "./useApplication";
import {
  useGetInterviewSchedule,
  useGetInterviewPanel,
  useGetInterviewForms,
  useGetInterviewFormsBundle,
  usePaystackCheckout,
} from "@/src/features/shared/applications/hooks";
import { useGetApplicationEvents } from "@/src/features/shared/notifications/hooks/useNotifications";
import {
  APPLICATION_QUERY_KEYS,
  APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
} from "@/src/features/shared/applications/hooks/useApplication";
import { getFolderArrangementStatus, getFormStatus, getStagesConfig } from "../utils/constants";
import {
  statusToFormState, resolveTradeName, buildFacilitatorData,
  buildInterviewAssessors, buildTransactionReceipt, populateOnboardingFromAppDetail,
  canCandidateWithdrawApplication,
} from "../utils/applicationDetailsHelpers";
import type { PaymentModalType } from "../components/PaymentModals";
import { formatCurrency } from "@/src/utils/currency";
import { useUrlModal } from "@/src/lib/hooks/usePersistentModal";
import { CANDIDATE_APPEAL_MODAL, CANDIDATE_SIGNATURE_MODAL } from "@/src/lib/modal-keys";
import {  } from "../components/CandidateAppealModal";

export function useApplicationDetailsState(id?: string) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const paystackCheckout = usePaystackCheckout();

  const [isPaymentConfirmed, setIsPaymentConfirmed] = useState(false);
  const [activePaymentModal, setActivePaymentModal] = useState<PaymentModalType>(null);
  const [paymentErrorInfo, setPaymentErrorInfo] = useState<{ title?: string; description?: string }>({});
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isCallRequestModalOpen, setIsCallRequestModalOpen] = useState(false);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useUrlModal(CANDIDATE_SIGNATURE_MODAL);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isInterviewCollapsed, setIsInterviewCollapsed] = useState(false);
  const [selectedInterviewFormType, setSelectedInterviewFormType] = useState<
    "records" | "assessment_grid" | "practical_observation" | "skill_demonstration" | null
  >(null);
  const [isInterviewFormModalOpen, setIsInterviewFormModalOpen] = useState(false);
  const [isAppealModalOpen, setIsAppealModalOpen] = useUrlModal(CANDIDATE_APPEAL_MODAL);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isWithdrawnLocally, setIsWithdrawnLocally] = useState(false);
  const withdrawApplication = useWithdrawApplication();

  const authUser = useAppSelector((state) => state.auth.user);
  const { data: apiApp, isLoading } = useGetApplicationById(id || "", {
    refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  });
  const isNsq = apiApp?.type === "NSQ" || id === "nsq";
  const { data: stagesData } = useGetApplicationStages(id || "", {
    refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
    enabled: Boolean(id && !isNsq),
  });

  const paymentStage = stagesData?.find((s) => s.stageKey === "payment" || s.stageKey === "payment_quote");
  const isPaymentPaid =
    isPaymentConfirmed ||
    paymentStage?.status === "successful" ||
    (paymentStage?.status as string) === "completed" ||
    (paymentStage?.status as string) === "approved" ||
    Boolean((apiApp as any)?.paymentCompleted);
  const isWithdrawn = isWithdrawnLocally || apiApp?.status === "withdrawn";
  const isDraft = !isWithdrawn && apiApp?.status === "draft" && !(apiApp as any)?.submittedAt;
  const canWithdraw = !isWithdrawn && canCandidateWithdrawApplication(apiApp, stagesData);
  const isInterviewStageActive = Boolean(
    !isNsq && (
      apiApp?.currentStageKey === "interview" || (apiApp as any)?.interviewScheduled ||
      stagesData?.some((s) => (s.stageKey === "interview" || s.stageKey === "observation" || s.stageKey === "direct_observation") && s.status !== "not_started") ||
      (apiApp?.status && ["interview_scheduled", "interview_completed", "certification"].includes(apiApp.status))
    ),
  );

  const { data: paymentQuote } = useGetPaymentQuote(id || "", { enabled: Boolean(id && !isDraft && !isPaymentPaid && !isNsq) });
  const { data: receiptData } = useGetApplicationReceipt(id || "", { enabled: Boolean(id && isPaymentPaid && !isNsq) });
  const { data: interviewSchedule } = useGetInterviewSchedule(id || "", { enabled: Boolean(id && !isDraft && !isNsq) });
  const { data: interviewPanel } = useGetInterviewPanel(id || "", { enabled: Boolean(id && !isDraft && isInterviewStageActive && !isNsq) });
  const { data: interviewForms } = useGetInterviewForms(id || "", { enabled: Boolean(id && !isDraft && isInterviewStageActive && !isNsq) });
  const { data: interviewFormsBundle } = useGetInterviewFormsBundle(id || "", { enabled: Boolean(id && !isDraft && isInterviewStageActive && !isNsq) });
  const { data: applicationEvents = [] } = useGetApplicationEvents(id || "", { enabled: Boolean(id && !isNsq) });

  const isInterviewScheduled = Boolean(
    interviewSchedule?.scheduledAt &&
      interviewSchedule.status !== "cancelled" &&
      isInterviewStageActive,
  );
  const formattedInterviewDate =
    isInterviewScheduled && interviewSchedule?.scheduledAt
      ? new Date(interviewSchedule.scheduledAt).toLocaleDateString("en-US", {
          month: "numeric",
          day: "numeric",
          year: "numeric",
        })
      : undefined;

  const resolvedTrade = resolveTradeName((apiApp as any)?.trade, apiApp?.type ?? "RPL");
  const appFormStage = stagesData?.find((s) => s.stageKey === "application_form" || s.stageKey === "application_review" || s.stageKey === "application");
  const isAppFormApproved = Boolean(
    !isWithdrawn &&
      (appFormStage?.status === "successful" ||
        (appFormStage?.status as string) === "approved" ||
        (appFormStage?.status as string) === "completed" ||
        apiApp?.currentStageKey === "payment" ||
        (apiApp?.status as string) === "approved" ||
        apiApp?.status === "certified" ||
        (apiApp?.currentStageKey &&
          !["application_form", "application_review", "draft", "submitted"].includes(apiApp.currentStageKey))),
  );
  const isAppFormUnderReview = Boolean(
    !isWithdrawn && !isDraft && !isAppFormApproved &&
    (appFormStage?.status === "under_review" || appFormStage?.status === "in_progress" ||
      apiApp?.currentStageKey === "application_form" || apiApp?.currentStageKey === "application_review" || (apiApp as any)?.submittedAt),
  );
  const isPaymentUnlocked = Boolean(!isWithdrawn && !isDraft && (isPaymentPaid || isAppFormApproved));

  const effectiveApiApp = useMemo(
    () =>
      apiApp
        ? isWithdrawn
          ? { ...apiApp, status: "withdrawn" as const }
          : apiApp
        : undefined,
    [apiApp, isWithdrawn],
  );

  const application = effectiveApiApp ? {
    id: effectiveApiApp.id, title: `${resolvedTrade} (${effectiveApiApp.type ?? "RPL"})`,
    status: isWithdrawn ? "withdrawn" : effectiveApiApp.status === "draft" && (effectiveApiApp as any)?.submittedAt ? "submitted" : (effectiveApiApp.status as string),
    createdAt: effectiveApiApp.createdAt, submittedAt: (effectiveApiApp as any)?.submittedAt,
    selfAssessmentCompleted: Boolean((effectiveApiApp as any)?.selfAssessmentCompleted),
    paymentCompleted: isPaymentPaid, evidenceUploaded: Boolean((effectiveApiApp as any)?.evidenceUploaded),
  } : null;

  const facilitatorData = useMemo(() => buildFacilitatorData((apiApp as any)?.assignedFacilitator || (apiApp as any)?.facilitator, resolvedTrade), [apiApp, resolvedTrade]);
  const interviewAssessors = useMemo(
    () =>
      isInterviewScheduled
        ? buildInterviewAssessors(interviewPanel, resolvedTrade)
        : undefined,
    [isInterviewScheduled, interviewPanel, resolvedTrade],
  );

  useEffect(() => {
    const paymentParam = searchParams.get("payment");
    const refParam = searchParams.get("reference") || searchParams.get("trxref");
    if (paymentParam === "success" || refParam) {
      setIsPaymentConfirmed(true);
      const refreshPaymentData = () => {
        if (!id) return;
        queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.stages(id) });
        queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.detail(id) });
        queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.receipt(id) });
        queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.all });
      };
      // Payment completion is processed asynchronously on the backend (a
      // payment.completed webhook), so it may not be reflected the instant
      // Paystack redirects back — refetch once now and again shortly after
      // to catch up once the webhook lands.
      refreshPaymentData();
      const retryTimer = setTimeout(refreshPaymentData, 3000);
      setActivePaymentModal("success");
      toast({ type: "success", title: "Payment Confirmed", description: "Your payment was processed successfully via Paystack." });
      if (typeof window !== "undefined" && window.history?.replaceState) window.history.replaceState({}, "", window.location.pathname);
      return () => clearTimeout(retryTimer);
    } else if (paymentParam === "cancelled" || paymentParam === "failed") {
      setActivePaymentModal("unsuccessful");
      if (typeof window !== "undefined" && window.history?.replaceState) window.history.replaceState({}, "", window.location.pathname);
    }
  }, [searchParams, id, toast, queryClient]);

  const formState = application ? statusToFormState(application.status, application.selfAssessmentCompleted, application.paymentCompleted) : "pending";
  const isVaultActive = formState.startsWith("vault_") || formState.startsWith("figma_") || (application?.paymentCompleted ?? false);
  const folderStatus = getFolderArrangementStatus(isVaultActive, formState);
  const formStatus = getFormStatus(formState);
  const isAtInterviewStage = Boolean(isInterviewScheduled);

  const handleMakePayment = () => {
    if (!application) return;
    if (!isPaymentUnlocked && !isPaymentPaid) {
      toast({ type: "error", title: "Centre Approval Required", description: "Your centre must approve your application before payment." });
      return;
    }
    setActivePaymentModal("processing");
    setPaymentErrorInfo({});
    paystackCheckout.startCheckout(application.id, {
      onPaid: () => {
        setIsPaymentConfirmed(true);
        setActivePaymentModal("success");
        toast({ type: "success", title: "Payment Confirmed", description: "Your payment was processed successfully via Paystack." });
      },
      onClosedUnpaid: () => setActivePaymentModal(null),
      onError: (err: unknown) => {
        const message = err instanceof Error ? err.message : (err as { message?: string })?.message;
        setPaymentErrorInfo({ title: "Payment Unsuccessful", description: message || "Payment was not successful. Please try again." });
        setActivePaymentModal("unsuccessful");
      },
    });
  };

  const paymentAmountText = paymentQuote?.amountMinorUnits
    ? formatCurrency(paymentQuote.amountMinorUnits, paymentQuote.currency || "NGN")
    : paymentStage?.amountMinorUnits
      ? formatCurrency(paymentStage.amountMinorUnits, paymentStage.currency || "NGN")
      : "—";

  const FORMS_CONFIG: Array<{
    id: "records" | "assessment_grid" | "practical_observation" | "skill_demonstration";
    title: string;
    description: string;
  }> = [
    {
      id: "records",
      title: "Interview Record Form",
      description: "Form recording interview questions and demonstration notes",
    },
    {
      id: "assessment_grid",
      title: "Assessment Grid/Mapping Form",
      description: "Form mapping competency criteria and scores",
    },
    {
      id: "practical_observation",
      title: "Practical Observation Checklist Form",
      description: "Form recording practical observation findings",
    },
    {
      id: "skill_demonstration",
      title: "Skills Demonstration Form",
      description: "Form recording candidate practical skills demonstration and safety standards",
    },
  ];

  const formsToSign = useMemo(() => {
    if (!isInterviewScheduled) return undefined;
    const nonLeadMembers = (interviewPanel?.members || []).filter(
      (m: any) => !m.isLead && !m.isObserver,
    );
    const panelistRecords = interviewFormsBundle?.panelistRecords || [];

    return FORMS_CONFIG.map((f) => {
      const matched = interviewForms?.find((rf) => rf.formType === f.id);
      const isSigned = Boolean(matched?.candidateSignedAt);
      const isLeadSigned = Boolean(
        matched?.assessorSignedAt ||
          matched?.status === "completed" ||
          (matched?.data as any)?.leadSignature ||
          (matched?.data as any)?.assessorSignature ||
          (matched?.data as any)?.leadPanelistSigned ||
          (matched?.data as any)?.assessorSigned ||
          (matched?.data as any)?.submittedAt,
      );

      const signedPanelistsCount = nonLeadMembers.filter((m) =>
        panelistRecords.some(
          (pr) =>
            pr.formType === f.id &&
            pr.assessorId === m.assessorId &&
            ((pr.data as any)?.assessorSignature ||
              (pr.data as any)?.assessorSigned ||
              (pr.data as any)?.panelMemberSigned),
        ),
      ).length;

      const canSign = Boolean(isLeadSigned && !isSigned);

      let statusBadge: string | undefined = undefined;
      if (isSigned) {
        statusBadge = "Signed";
      } else if (canSign) {
        statusBadge =
          signedPanelistsCount > 0 && signedPanelistsCount === nonLeadMembers.length
            ? "Panel Endorsed · Ready to Sign"
            : "Lead Signed · Ready to Sign";
      } else if (isLeadSigned) {
        statusBadge = "Lead Signed";
      }

      return {
        id: f.id,
        title: f.title,
        description: f.description,
        signed: isSigned,
        status: matched?.status || "not_started",
        canSign,
        statusBadge,
      };
    });
  }, [
    FORMS_CONFIG,
    interviewForms,
    interviewFormsBundle?.panelistRecords,
    interviewPanel?.members,
    isInterviewScheduled,
  ]);

  const stages = application ? getStagesConfig({
    formState, isVaultActive, folderStatus, formStatus, isInterviewCollapsed,
    onToggleInterviewCollapse: () => setIsInterviewCollapsed(!isInterviewCollapsed),
    onOpenFormModal: () => isDraft ? (populateOnboardingFromAppDetail(dispatch, application.id, apiApp), router.push("/rpl/personal-info")) : router.push(`/applications/${application.id}/application-form`),
    onMakePayment: handleMakePayment,
    onDownloadReceipt: () => setIsReceiptModalOpen(true),
    onNavigateToVault: () => {
      if (typeof document !== "undefined") {
        const vaultEl = document.getElementById("evidence-vault-section");
        if (vaultEl) {
          vaultEl.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
      }
      router.push(`/applications/${application.id}/evidence-vault`);
    },
    onAppeal: () => setIsAppealModalOpen(true),
    onTakeCourse: () => toast({ type: "info", title: "Navigating to Course", description: "Redirecting to course..." }),
    onOpenSignatureModal: (formId: string) => {
      const matchingType = (["records", "assessment_grid", "practical_observation", "skill_demonstration"] as const).find(
        (t) => t === formId,
      );
      if (matchingType && application) {
        router.push(`/applications/${application.id}/assessment-forms/${matchingType}?from=candidate`);
      } else {
        setIsSignatureModalOpen(true);
      }
    },
    onOpenFormView: (formId: string) => {
      if (!application) return;
      router.push(`/applications/${application.id}/assessment-forms/${formId}?from=candidate`);
    },
    onProceedToExternalVerifier: () => { queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.stages(application.id) }); },
    onProceedToCertification: () => { queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.stages(application.id) }); },
    submittedDate: (application as any).submittedAt || application.createdAt,
    isDraft, isPaymentUnlocked, isAppFormApproved, isAppFormUnderReview,
    tradeName: resolvedTrade, paymentAmountText, paymentCompleted: application.paymentCompleted,
    evidenceUploaded: application.evidenceUploaded || application.selfAssessmentCompleted,
    stagesData, currentStageKey: apiApp?.currentStageKey,
    assessors: interviewAssessors, interviewDateText: formattedInterviewDate,
    formsToSign,
  }) : [];

  const transactionReceipt = useMemo(
    () => buildTransactionReceipt(receiptData, application, apiApp, authUser, paymentQuote, paymentStage),
    [receiptData, application, apiApp, authUser, paymentQuote, paymentStage],
  );

  return {
    apiApp: effectiveApiApp, application, stagesData, isLoading, isDraft, isWithdrawn, canWithdraw, isWithdrawing: withdrawApplication.isPending,
    isPaymentPaid, isAppFormApproved, isPaymentUnlocked, paymentAmountText, stages, activeInterviewSchedule: interviewSchedule,
    applicationEvents,
    isInterviewScheduled, isAtInterviewStage, facilitatorData, activePaymentModal, paymentErrorInfo,
    isCallRequestModalOpen, isFormModalOpen, isSignatureModalOpen, isReceiptModalOpen, transactionReceipt,
    interviewForms, selectedInterviewFormType, isInterviewFormModalOpen, isAppealModalOpen,
    isWithdrawModalOpen, setIsWithdrawModalOpen,
    handleMakePayment,
    handleEditApplication: () => { if (application) { populateOnboardingFromAppDetail(dispatch, application.id, effectiveApiApp); router.push("/rpl/personal-info"); } },
    handleChangeCentre: () => { if (application) { populateOnboardingFromAppDetail(dispatch, application.id, effectiveApiApp); router.push("/onboarding/start-application"); } },
    handleConfirmWithdraw: async () => {
      if (!application) return;
      try {
        await withdrawApplication.mutateAsync(application.id);
        setIsWithdrawnLocally(true);
        setIsWithdrawModalOpen(false);
      } catch {
        setIsWithdrawModalOpen(false);
      }
    },
    handleStartFolderArrangement: () => {
      setActivePaymentModal(null);
      if (typeof document !== "undefined") {
        const vaultEl = document.getElementById("evidence-vault-section");
        if (vaultEl) {
          vaultEl.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
      }
      router.push(`/dashboard/applications/${application?.id}/evidence-vault`);
    },
    handleConfirmCallModal: () => { setIsCallRequestModalOpen(false); toast({ type: "success", title: "Call Requested", description: "Facilitator will contact you soon." }); },
    setActivePaymentModal, setIsCallRequestModalOpen, setIsFormModalOpen, setIsSignatureModalOpen, setIsReceiptModalOpen,
    setSelectedInterviewFormType, setIsInterviewFormModalOpen, setIsAppealModalOpen,
    formsToSign,
    handleOpenForm: (formId: string) => {
      if (!application) return;
      router.push(`/applications/${application.id}/assessment-forms/${formId}?from=candidate`);
    },
  };
}
