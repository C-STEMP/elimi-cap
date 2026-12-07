"use client";

import React, { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  FiChevronRight,
  FiCalendar,
  FiCheck,
  FiClock,
  FiUser,
  FiX,
} from "react-icons/fi";
import { HeaderBanner } from "@/features/candidate/features/Dashboard/components/HeaderBanner";
import { CalendarWidget } from "@/features/candidate/features/Dashboard/components/CalendarWidget";
import { Button } from "@/src/components/ui/button";
import { Avatar } from "@/src/components/ui/avatar";
import { ASSETS_URL } from "@/assets";
import { useToast } from "@/src/components/ui/toast";
import { closeUrlSubView, openUrlSubView } from "@/src/lib/navigation/url-sub-view";
import { TransactionReceiptModal } from "@/features/assessment-centre/features/Payment/components/TransactionReceiptModal";
import { PaymentModal, type PaymentModalType } from "../PaymentModals";
import { WithdrawApplicationModal } from "../WithdrawApplicationModal";
import { canCandidateWithdrawApplication } from "../../utils/applicationDetailsHelpers";
import { getNsqScopedUnits } from "@/src/features/shared/applications/utils/nsqUnits";
import type { ApplicationStage, InductionForm } from "@/src/features/shared/applications/api/types";
import {
  useGetApplicationById,
  useGetApplicationStages,
  useGetInductionForm,
  useScheduleDirectObservation,
  usePaystackCheckout,
  useGetPaymentQuote,
  useGetApplicationReceipt,
  useWithdrawApplication,
  useGetDirectObservations,
} from "@/src/features/shared/applications/hooks";
import {
  APPLICATION_QUERY_KEYS,
  APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
} from "@/src/features/shared/applications/hooks/queryKeys";
import {
  useGetTradeDetail,
  useGetUnitsByTrade,
  useGetSectors,
} from "@/src/features/shared/reference/hooks";
import { useAppSelector } from "@/src/store/hooks";
import { formatCurrency } from "@/src/utils/currency";
import { NsqUnitDetailView } from "./NsqUnitDetailView";
import { NsqRequestObservationModal } from "./NsqRequestObservationModal";
import { NsqObservationRequestReviewModal } from "./NsqObservationRequestReviewModal";
import { NsqObservationSuccessModal } from "./NsqObservationSuccessModal";
import { NsqCompleteInductionFormModal } from "./NsqCompleteInductionFormModal";
import { useUrlModal } from "@/src/lib/hooks/usePersistentModal";
import { NSQ_INDUCTION_FORM_MODAL, NSQ_OBSERVATION_REVIEW_MODAL, NSQ_REQUEST_OBSERVATION_MODAL } from "@/src/lib/modal-keys";

const NSQ_PROGRESS_STEPS = [
  { key: "induction", label: "Induction Form" },
  { key: "regular_assessment", label: "QAA" },
  { key: "internal_verification", label: "IQA" },
  { key: "external_verification", label: "Awarding Body" },
  { key: "certification", label: "Certification" },
] as const;

interface NsqUnitItem {
  id: string;
  unitNo: string;
  title: string;
  status: "Not Started" | "In Progress" | "Completed" | "Approved";
  structure?: Record<string, unknown>;
}

interface NsqApplicationDetailViewProps {
  application: any;
}

export const NsqApplicationDetailView: React.FC<NsqApplicationDetailViewProps> = ({
  application: propApplication,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const appId = propApplication?.id || "nsq";
  const { data: liveApp } = useGetApplicationById(appId, {
    enabled: Boolean(appId && appId !== "nsq"),
    refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  });
  const application = liveApp || propApplication;

  const savedOnboarding = useAppSelector((state) => state.onboarding.nsqApplication);

  const [selectedUnit, setSelectedUnit] = useState<NsqUnitItem | null>(null);

  const handleSelectUnit = (unit: NsqUnitItem) => {
    setSelectedUnit(unit);
    openUrlSubView(router, pathname, searchParams, unit.id);
  };

  const handleBackFromUnit = () => {
    setSelectedUnit(null);
    closeUrlSubView(router, pathname, searchParams);
  };

  // Browser back/forward: keep the open unit in step with `?unit=`.
  const urlUnitId = searchParams.get("unit");
  const [prevUrlUnitId, setPrevUrlUnitId] = useState(urlUnitId);
  if (urlUnitId !== prevUrlUnitId) {
    setPrevUrlUnitId(urlUnitId);
    if (!urlUnitId) setSelectedUnit(null);
  }
  const [isObservationModalOpen, setIsObservationModalOpen] = useUrlModal(NSQ_REQUEST_OBSERVATION_MODAL);
  const [isReviewModalOpen, setIsReviewModalOpen] = useUrlModal(NSQ_OBSERVATION_REVIEW_MODAL);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isInductionViewModalOpen, setIsInductionViewModalOpen] = useState(false);
  const [isInductionFillModalOpen, setIsInductionFillModalOpen] = useUrlModal(NSQ_INDUCTION_FORM_MODAL);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isWithdrawnLocally, setIsWithdrawnLocally] = useState(false);
  const withdrawApplication = useWithdrawApplication();

  // Stages for NSQ: prefer live stages from GET /applications/{id}/stages, fallback to application.stages
  const { data: remoteStages = [] } = useGetApplicationStages(appId, {
    enabled: Boolean(appId && appId !== "nsq"),
    refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  });

  const stagesData: ApplicationStage[] = useMemo(() => {
    if (remoteStages && remoteStages.length > 0) return remoteStages;
    return (application as any)?.stages || [];
  }, [remoteStages, (application as any)?.stages]);

  const applicationFormStage = stagesData?.find((s) => s.stageKey === "application_form");
  const paymentStage = stagesData?.find((s) => s.stageKey === "payment");

  // Payment status/flow — mirrors the RPL application detail payment integration
  // (POST /applications/{id}/pay -> Paystack checkoutUrl redirect, confirmed on
  // return via the `payment`/`reference` query params).
  const [isPaymentConfirmed, setIsPaymentConfirmed] = useState(false);
  const [activePaymentModal, setActivePaymentModal] = useState<PaymentModalType>(null);
  const [paymentErrorInfo, setPaymentErrorInfo] = useState<{
    title?: string;
    description?: string;
  }>({});

  const isPaid = isPaymentConfirmed || paymentStage?.status === "successful";
  const isWithdrawn = isWithdrawnLocally || application?.status === "withdrawn";
  const isDraft = !isWithdrawn && application?.status === "draft" && !application?.submittedAt;
  const isAppFormApproved = Boolean(
    !isWithdrawn &&
      (applicationFormStage?.status === "successful" ||
        (application?.currentStageKey &&
          !["application_form", "draft"].includes(application.currentStageKey))),
  );
  const isPaymentUnlocked = !isWithdrawn && (isAppFormApproved || isPaid);
  const canWithdraw = !isWithdrawn && canCandidateWithdrawApplication(application, stagesData);

  const { data: paymentQuote } = useGetPaymentQuote(application?.id || "", {
    enabled: Boolean(application?.id && !isPaid),
  });
  const { data: receiptData } = useGetApplicationReceipt(application?.id || "", {
    enabled: Boolean(application?.id && isPaid),
  });
  const paystackCheckout = usePaystackCheckout();

  const paymentAmountText = receiptData?.amount?.amountMinorUnits
    ? formatCurrency(receiptData.amount.amountMinorUnits, receiptData.amount.currency)
    : paymentQuote?.amountMinorUnits
      ? formatCurrency(paymentQuote.amountMinorUnits, paymentQuote.currency)
      : paymentStage?.amountMinorUnits
        ? formatCurrency(paymentStage.amountMinorUnits, paymentStage.currency || "NGN")
        : "—";

  // Assessment Progress timeline nodes, resolved against the real stage rows.
  const progressSteps = useMemo(
    () =>
      NSQ_PROGRESS_STEPS.map((step) => ({
        ...step,
        status: stagesData?.find((s) => s.stageKey === step.key)?.status ?? "not_started",
      })),
    [stagesData],
  );
  const completedStepsCount = progressSteps.filter((s) => s.status === "successful").length;
  const progressPercent =
    progressSteps.length > 1 ? (completedStepsCount / (progressSteps.length - 1)) * 100 : 0;

  const effectiveStageKey = application?.currentStageKey || (application as any)?.stageKey;
  // Only the application's current stage decides this. Stage rows can change
  // status per unit (e.g. after one unit is approved), which would wrongly
  // show the application as in IQA before the assessor hands it over.
  const isInternalVerificationStage = Boolean(
    effectiveStageKey &&
      NSQ_PROGRESS_STEPS.findIndex((s) => s.key === effectiveStageKey) >=
        NSQ_PROGRESS_STEPS.findIndex((s) => s.key === "internal_verification"),
  );

  const applicationStatusBadge = isWithdrawn ? (
    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-gray-100 text-gray-700">
      Withdrawn
    </span>
  ) : isDraft ? (
    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-gray-100 text-gray-700">
      Draft
    </span>
  ) : applicationFormStage?.status === "successful" || isAppFormApproved ? (
    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#ecfdf5] text-[#10b981]">
      Approved
    </span>
  ) : applicationFormStage?.status === "rejected" ||
    application?.status === "rejected" ? (
    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-red-50 text-red-600">
      Rejected
    </span>
  ) : applicationFormStage?.status === "under_review" ||
    applicationFormStage?.status === "in_progress" ? (
    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#FFF7ED] text-[#C2410C]">
      Under Review
    </span>
  ) : (
    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#FFF7ED] text-[#C2410C]">
      Application Submitted
    </span>
  );

  const paymentStatusBadge = isPaid ? (
    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#ecfdf5] text-[#10b981]">
      Successful
    </span>
  ) : paymentStage?.status === "awaiting_payment" || paymentStage?.status === "in_progress" ? (
    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-700">
      Pending
    </span>
  ) : (
    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-gray-100 text-gray-600">
      Not Started
    </span>
  );

  // Handle Paystack redirect back to this page.
  useEffect(() => {
    const paymentParam = searchParams.get("payment");
    const refParam = searchParams.get("reference") || searchParams.get("trxref");
    if (!application?.id) return;

    if (paymentParam === "success" || refParam) {
      setIsPaymentConfirmed(true);
      const refreshPaymentData = () => {
        queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.stages(application.id) });
        queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.receipt(application.id) });
        queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.detail(application.id) });
      };
      // Payment completion is processed asynchronously on the backend (a
      // payment.completed webhook), so it may not be reflected the instant
      // Paystack redirects back — refetch now and again shortly after to
      // catch up once the webhook lands.
      refreshPaymentData();
      const retryTimer = setTimeout(refreshPaymentData, 3000);
      setActivePaymentModal("success");
      toast({
        type: "success",
        title: "Payment Confirmed",
        description: "Your NSQ assessment fee payment has been confirmed.",
      });
      if (typeof window !== "undefined" && window.history?.replaceState) {
        window.history.replaceState({}, "", window.location.pathname);
      }
      return () => clearTimeout(retryTimer);
    } else if (paymentParam === "cancelled" || paymentParam === "failed") {
      setActivePaymentModal("unsuccessful");
      if (typeof window !== "undefined" && window.history?.replaceState) {
        window.history.replaceState({}, "", window.location.pathname);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, application?.id]);

  const [successModalInfo, setSuccessModalInfo] = useState({
    title: "Direct Observation Request Sent",
    subtitle: "You have successfully sent your direct observation request",
  });

  const isRawId = (str?: string) => {
    if (!str) return false;
    if (/^[0-9A-Z]{20,}$/.test(str) || /^[0-9a-f]{8}-[0-9a-f]{4}/i.test(str))
      return true;
    return false;
  };

  const tradeId =
    application?.tradeId ||
    (typeof application?.trade === "object" ? application?.trade?.id : null) ||
    (typeof application?.trade === "string" && isRawId(application?.trade)
      ? application?.trade
      : "") ||
    savedOnboarding?.tradeId ||
    "";

  const sectorId =
    application?.sectorId ||
    (typeof application?.sector === "object" ? application?.sector?.id : null) ||
    (typeof application?.sector === "string" && isRawId(application?.sector)
      ? application?.sector
      : "") ||
    savedOnboarding?.sectorId ||
    "";

  const centreId =
    application?.centreId ||
    (typeof application?.centre === "object" ? application?.centre?.id : null) ||
    (typeof application?.centre === "string" && isRawId(application?.centre)
      ? application?.centre
      : "") ||
    savedOnboarding?.centreId ||
    "";

  // Dynamic trade and sector reference data
  const { data: tradeDetail } = useGetTradeDetail(tradeId);
  const { data: remoteUnits = [], isLoading: isLoadingUnits } =
    useGetUnitsByTrade(tradeId);
  const { data: remoteSectors = [] } = useGetSectors();

  // NSQ induction form and observation data from application
  const { data: remoteInductionForm } = useGetInductionForm(appId, {
    enabled: Boolean(appId && appId !== "nsq"),
  });
  const inductionForm: InductionForm | undefined =
    remoteInductionForm || (application as any)?.inductionForm || undefined;
  const inductionStage = stagesData?.find(
    (s) => s.stageKey === "induction" || s.stageKey === "induction_form",
  );
  const isInductionCompleted = Boolean(
    inductionForm?.submittedAt ||
      inductionStage?.status === "successful" ||
      (inductionStage?.status as string) === "completed" ||
      (effectiveStageKey &&
        [
          "regular_assessment",
          "qaa",
          "internal_verification",
          "external_verification",
          "certification",
        ].includes(effectiveStageKey)) ||
      stagesData?.some(
        (s) =>
          [
            "regular_assessment",
            "internal_verification",
            "external_verification",
            "certification",
          ].includes(s.stageKey) &&
          (s.status === "in_progress" ||
            s.status === "under_review" ||
            s.status === "successful" ||
            (s.status as string) === "completed"),
      ) ||
      application?.status === "certified" ||
      (application?.status as string) === "completed",
  );
  const { mutateAsync: scheduleObservationMutation } =
    useScheduleDirectObservation(application?.id);

  const [scheduledObservation, setScheduledObservation] = useState<{
    id?: string;
    units?: string[];
    date: string;
    time: string;
    country?: string;
    state?: string;
    lga?: string;
    address?: string;
    status?:
      | "pending"
      | "attention_required"
      | "scheduled"
      | "completed"
      | "rejected"
      | "cancelled";
    isSigned?: boolean;
  } | null>(
    application?.directObservation
      ? {
          units: application.directObservation.units || [],
          date:
            application.directObservation.scheduledAt?.split("T")[0] || "",
          time:
            application.directObservation.scheduledAt
              ?.split("T")[1]
              ?.slice(0, 5) || "",
          status: application.directObservation.status || "pending",
          isSigned: false,
        }
      : null,
  );

  const nsqData = (application as any)?.nsq;
  const wishedQualificationLevel = nsqData?.wishedQualificationLevel;
  const levelName = wishedQualificationLevel
    ? `Level ${wishedQualificationLevel.level}`
    : "";

  const nsqUnits = getNsqScopedUnits(nsqData, inductionForm);
  const unitsList: NsqUnitItem[] =
    nsqUnits.length > 0
      ? nsqUnits.map((u) => {
          const status: NsqUnitItem["status"] =
            u.status === "approved"
              ? "Approved"
              : u.status === "in_progress" || u.criteriaPending > 0
                ? "In Progress"
                : "Not Started";
          return {
            id: u.id,
            unitNo: u.referenceNumber,
            title: u.title,
            status,
            structure: (u as any)?.structure,
          };
        })
      : [];

  const resolveUnitLabel = (id: string, index: number) => {
    const match =
      unitsList.find((u) => u.id === id) ||
      (application as any)?.nsq?.units?.find((u: any) => u.id === id);
    if (match) {
      return match.unitNo || (match as any).referenceNumber || match.title || `UNIT ${index + 1}`;
    }
    if (id && id.length >= 20) {
      return `UNIT ${index + 1}`;
    }
    return id;
  };

  const { data: candidateDirectObsList } = useGetDirectObservations(application?.id, {
    enabled: Boolean(application?.id),
    refetchInterval: APPLICATION_DETAIL_REFRESH_INTERVAL_MS,
  });
  const candidateDirectObsSessions = Array.isArray(candidateDirectObsList)
    ? candidateDirectObsList
    : (candidateDirectObsList as any)?.sessions ||
      (candidateDirectObsList as any)?.items ||
      (candidateDirectObsList as any)?.data ||
      [];

  const rawSessions =
    candidateDirectObsSessions.length > 0
      ? candidateDirectObsSessions
      : (application as any)?.directObservationSessions ||
        (application as any)?.nsq?.directObservationSessions ||
        ((application as any)?.directObservation ? [(application as any).directObservation] : []);
  const sortedSessions = rawSessions.slice().sort((a: any, b: any) => {
    const timeA = new Date(a.createdAt || a.scheduledAt || 0).getTime();
    const timeB = new Date(b.createdAt || b.scheduledAt || 0).getTime();
    return timeB - timeA;
  });
  const liveSitting = sortedSessions[0];
  const mapSittingStatus = (
    status: string,
  ): "pending" | "attention_required" | "scheduled" | "completed" | "rejected" | "cancelled" => {
    switch (status) {
      case "requested":
        return "attention_required";
      case "accepted":
        return "scheduled";
      case "rejected":
        return "rejected";
      case "cancelled":
        return "cancelled";
      case "completed":
        return "completed";
      default:
        return (status as any) || "pending";
    }
  };
  const activeObservation = liveSitting
    ? {
        id: liveSitting.id,
        units: liveSitting.unitIds?.length
          ? liveSitting.unitIds.map(resolveUnitLabel)
          : [],
        date: liveSitting.scheduledAt?.split("T")[0] || "",
        time:
          liveSitting.scheduledAt?.split("T")[1]?.slice(0, 5) || "",
        address: liveSitting.address,
        status: mapSittingStatus(liveSitting.status),
        isSigned: Boolean(
          liveSitting.signatures?.learner?.signedAt ||
            liveSitting.signatures?.learner ||
            scheduledObservation?.isSigned,
        ),
      }
    : scheduledObservation;

  const nsqCalendarEvents = useMemo(() => {
    const evts: any[] = [];
    const obsDate = liveSitting?.scheduledAt || activeObservation?.date;
    if (obsDate) {
      evts.push({
        id: liveSitting?.id || "observation",
        title: "Direct Observation",
        name: "Direct Observation",
        date: obsDate,
        time: activeObservation?.time,
        eventType: "observation",
        location: activeObservation?.address,
        status: activeObservation?.status,
      });
    }
    return evts;
  }, [liveSitting?.scheduledAt, liveSitting?.id, activeObservation]);

  const resolvedTradeName =
    tradeDetail?.name ||
    application?.trade?.name ||
    (typeof application?.trade === "string" && !isRawId(application?.trade)
      ? application?.trade
      : "") ||
    savedOnboarding?.tradeName ||
    "";

  const resolvedSectorName =
    (tradeDetail as any)?.sector?.name ||
    application?.sector?.name ||
    (typeof application?.sector === "string" && !isRawId(application?.sector)
      ? application?.sector
      : "") ||
    remoteSectors.find((s) => s.id === sectorId)?.name ||
    savedOnboarding?.sectorName ||
    "Construction";

  const resolvedCentreName =
    (application as any)?.centre?.name ||
    (typeof application?.centre === "string" && !isRawId(application?.centre)
      ? application?.centre
      : "") ||
    (application as any)?.centreName ||
    savedOnboarding?.centreName ||
    "CStemp Tvet Centre";

  const rawAssessor =
    (application as any)?.unitAssessor ||
    (application as any)?.facilitator ||
    (application as any)?.assessor ||
    null;

  const assignedFacilitator = rawAssessor
    ? {
        name: rawAssessor.name,
        role:
          rawAssessor.role ||
          (rawAssessor.qualifications?.length
            ? `${rawAssessor.qualifications.join(", ")} Assessor`
            : "Unit Assessor"),
        photo: rawAssessor.photo || null,
        tags:
          rawAssessor.tags ||
          rawAssessor.qualifications ||
          ["QAA"],
      }
    : null;

  useEffect(() => {
    if (selectedUnit) return;
    const unitParam = searchParams.get("unit");
    if (!unitParam || unitsList.length === 0) return;
    const match = unitsList.find((u) => u.id === unitParam);
    if (match) setSelectedUnit(match);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, unitsList.length]);

  const qualificationCode =
    nsqUnits[0]?.referenceNumber ||
    (tradeDetail?.activeNosDocument as any)?.qualificationLevels?.[0]?.slug ||
    (tradeDetail?.activeNosDocument as any)?.title ||
    "—";

  const evidenceTypesText =
    (application as any)?.evidenceTypes && (application as any).evidenceTypes.length > 0
      ? (application as any).evidenceTypes.join("/")
      : "—";

  // Handle Make Payment action — initiates a real checkout via
  // POST /applications/{id}/pay and opens the Paystack checkout in a pop-up
  // that closes once payment is confirmed (same flow as the RPL page).
  const handleMakePayment = () => {
    if (!application?.id) return;

    if (!isPaymentUnlocked) {
      toast({
        type: "error",
        title: "Centre Approval Required",
        description: "Your centre must approve your application before payment.",
      });
      return;
    }

    setActivePaymentModal("processing");
    setPaymentErrorInfo({});

    paystackCheckout.startCheckout(application.id, {
      onPaid: () => {
        setIsPaymentConfirmed(true);
        setActivePaymentModal("success");
        toast({
          type: "success",
          title: "Payment Confirmed",
          description: "Your NSQ assessment fee payment has been confirmed.",
        });
      },
      onClosedUnpaid: () => setActivePaymentModal(null),
      onError: (err: any) => {
        setPaymentErrorInfo({
          title: "Payment Unsuccessful",
          description: err?.message || "Payment was not successful. Please try again.",
        });
        setActivePaymentModal("unsuccessful");
      },
    });
  };

  // If a unit is selected, show the Unit Detail View
  if (selectedUnit) {
    return (
      <NsqUnitDetailView
        applicationId={application?.id}
        unitId={selectedUnit.id}
        unitNumber={selectedUnit.unitNo}
        unitTitle={selectedUnit.title}
        tradeName={resolvedTradeName}
        currentStageKey={effectiveStageKey}
        structure={selectedUnit.structure}
        onBack={handleBackFromUnit}
      />
    );
  }

  const handleObservationRequestSubmitted = async (details: {
    unitIds: string[];
    date: string;
    time: string;
    country: string;
    state: string;
    lga: string;
    address: string;
  }) => {
    if (!application?.id) {
      throw new Error("Application not loaded yet. Please try again.");
    }

    // Attempt the real request first — only show success once the backend
    // actually confirms it, instead of unconditionally announcing "sent".
    const isoDate = `${details.date}T${details.time || "10:00"}:00Z`;
    const fullAddress = [details.address, details.lga, details.state, details.country]
      .filter(Boolean)
      .join(", ");
    await scheduleObservationMutation({
      unitIds: details.unitIds,
      scheduledAt: isoDate,
      address: fullAddress || details.address || "",
    });

    const unitLabels = details.unitIds.map(
      (id) => unitsList.find((u) => u.id === id)?.unitNo || id,
    );
    setScheduledObservation({
      units: unitLabels,
      date: details.date,
      time: details.time,
      country: details.country,
      state: details.state,
      lga: details.lga,
      address: details.address,
      status: "attention_required",
      isSigned: false,
    });
    setSuccessModalInfo({
      title: "Direct Observation Request Sent",
      subtitle: "You have successfully sent your direct observation request",
    });
    setIsSuccessModalOpen(true);
  };

  const handleConfirmSchedule = (updated: any) => {
    setScheduledObservation(updated);
    setSuccessModalInfo({
      title: "Schedule Confirmed",
      subtitle: "You have successfully confirmed this schedule",
    });
    setIsSuccessModalOpen(true);
  };

  return (
    <div className="w-full flex flex-col items-center bg-[#f8f9fa] min-h-screen pb-12">
      {/* Edge to edge header banner */}
      <HeaderBanner
        title={resolvedTradeName}
        backTitle={resolvedTradeName}
        backHref="/dashboard/applications"
        rightAction={
          <Button
            type="button"
            variant="amber"
            size="md"
            rightIcon={<FiCalendar className="w-4 h-4 ml-1.5" />}
            onClick={() => setIsObservationModalOpen(true)}
            className="px-4 sm:px-5 h-10 text-white font-bold text-xs sm:text-sm bg-[#fbab2a] hover:bg-[#e89b1f] rounded-xl shadow-md cursor-pointer shrink-0 flex items-center gap-1"
          >
            <span>Request Observation</span>
          </Button>
        }
        breadcrumbs={[
          { label: "My Applications", href: "/dashboard/applications" },
          { label: resolvedTradeName },
        ]}
      />

      {/* Main Container */}
      <div className="w-full max-w-7xl xl:max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Main Column */}
          <div className="lg:col-span-8 flex flex-col gap-5">
            {/* 1. Assessment Progress Timeline Card */}
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100 flex flex-col gap-6">
              <h3 className="text-base sm:text-lg font-extrabold text-neutral-primary tracking-tight">
                Assessment Progress
              </h3>

              {/* Steps Progress — driven by GET /applications/{id}/stages.
                  Application Form and Payment have their own cards below,
                  so the timeline covers the remaining five workflow stages. */}
              <div className="relative flex items-start justify-between w-full px-1 sm:px-6">
                {/* Horizontal Background Line */}
                <div className="absolute left-6 right-6 top-3 h-0.5 bg-gray-200 z-0" />
                <div
                  className="absolute left-6 top-3 h-0.5 z-0 bg-emerald-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />

                {progressSteps.map((step) => {
                  const isComplete = step.status === "successful";
                  const isRejected = step.status === "rejected";
                  const isActive =
                    !isComplete && !isRejected && step.status !== "not_started";

                  return (
                    <div
                      key={step.key}
                      className="flex flex-col items-center gap-2 z-10 flex-1 min-w-0 px-0.5"
                    >
                      {isComplete || isActive || isRejected ? (
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center shadow-xs shrink-0 ${
                            isComplete
                              ? "bg-[#10b981]"
                              : isRejected
                                ? "bg-red-500"
                                : "bg-[#fbab2a]"
                          }`}
                        >
                          <div className="w-2 h-2 rounded-full bg-white" />
                        </div>
                      ) : (
                        <div className="w-6 h-6 rounded-full border border-gray-300 bg-white flex items-center justify-center shrink-0" />
                      )}
                      <span
                        className={`w-full text-[8px] xs:text-[9px] sm:text-[11px] leading-tight text-center wrap-break-word ${
                          isComplete
                            ? "font-bold text-[#10b981]"
                            : isRejected
                              ? "font-bold text-red-500"
                              : isActive
                                ? "font-bold text-[#fbab2a]"
                                : "font-medium text-gray-400"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Application Status Card */}
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h4 className="text-base sm:text-lg font-extrabold text-neutral-primary tracking-tight">
                    Application Status
                  </h4>
                  {applicationStatusBadge}
                </div>
                {canWithdraw && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {isDraft && (
                      <button
                        type="button"
                        onClick={() => router.push("/nsq/centre-info")}
                        className="px-3.5 py-1.5 bg-white border border-amber-300 text-amber-900 font-bold text-xs rounded-lg hover:bg-amber-50 transition-all cursor-pointer whitespace-nowrap"
                      >
                        Change Centre
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsWithdrawModalOpen(true)}
                      className="px-3.5 py-1.5 bg-white border border-rose-200 text-[#a31d38] font-bold text-xs rounded-lg hover:bg-rose-50 transition-all cursor-pointer whitespace-nowrap"
                    >
                      Withdraw Application
                    </button>
                  </div>
                )}
              </div>
              <p className="text-xs sm:text-sm text-neutral-secondary font-medium break-words">
                {resolvedCentreName} | {resolvedSectorName} | {resolvedTradeName}
              </p>
            </div>

            {/* 3. Payment Card */}
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-lg sm:text-xl font-black text-neutral-primary">
                    {paymentAmountText}
                  </span>
                  {paymentStatusBadge}
                </div>
                <span className="text-xs sm:text-sm text-neutral-secondary font-medium">
                  NSQ Standard Assessment Fee
                </span>
              </div>

              {isPaid ? (
                <button
                  type="button"
                  onClick={() => setIsReceiptModalOpen(true)}
                  className="text-sm font-extrabold text-[#fbab2a] hover:text-[#e89b1f] hover:underline cursor-pointer select-none shrink-0 self-start sm:self-center"
                >
                  Receipt
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleMakePayment}
                  disabled={paystackCheckout.isPending}
                  className="text-sm font-extrabold text-[#fbab2a] hover:text-[#e89b1f] hover:underline cursor-pointer select-none shrink-0 self-start sm:self-center disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Make Payment
                </button>
              )}
            </div>

            {/* 4. Candidate Induction Form Card */}
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100 flex items-center justify-between gap-4">
              <span className="text-sm sm:text-base font-extrabold text-neutral-primary tracking-tight">
                Candidate Induction Form
              </span>

              <button
                type="button"
                onClick={() =>
                  isInductionCompleted
                    ? setIsInductionViewModalOpen(true)
                    : setIsInductionFillModalOpen(true)
                }
                className="text-sm font-extrabold text-[#fbab2a] hover:text-[#e89b1f] hover:underline cursor-pointer select-none shrink-0"
              >
                {isInductionCompleted ? "View Form" : "Complete Form"}
              </button>
            </div>

            {/* 5. Units List (Promoted directly after Induction Form for visibility) */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-md border-2 border-[#fbab2a]/40 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-amber-100">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base sm:text-lg font-extrabold text-neutral-primary tracking-tight">
                      {levelName ? `${resolvedTradeName} ${levelName}` : resolvedTradeName}
                    </h3>
                    {unitsList.length > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#fdf2f5] text-[#a31d38] text-[11px] font-bold">
                        {unitsList.length} {unitsList.length === 1 ? "Unit" : "Units"}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 font-medium">
                    Tap any unit below to view performance criteria and upload your evidences.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {isLoadingUnits ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-xl border border-gray-100/80 bg-[#f8f9fa] flex items-center justify-between gap-4 animate-pulse"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 flex-1">
                        <div className="h-3.5 bg-gray-200 rounded w-16 shrink-0" />
                        <div className="h-3.5 bg-gray-200 rounded w-48" />
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="h-5 bg-gray-200 rounded-full w-20" />
                        <div className="w-4 h-4 bg-gray-200 rounded" />
                      </div>
                    </div>
                  ))
                ) : unitsList.length > 0 ? (
                  unitsList.map((unit) => (
                    <div
                      key={unit.id}
                      onClick={() => handleSelectUnit(unit)}
                      className={`p-4 rounded-xl border border-gray-200/90 border-l-4 hover:border-[#fbab2a] bg-white hover:bg-[#fffdf7] flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-all group shadow-xs hover:shadow-sm ${
                        unit.status === "Approved"
                          ? "border-l-[#10b981]"
                          : "border-l-[#fbab2a]"
                      }`}
                    >
                      <div className="flex flex-col gap-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-[#fdf2f5] text-[#a31d38] font-extrabold text-[11px] uppercase shrink-0">
                            {unit.unitNo}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold ${
                              unit.status === "Approved"
                                ? "bg-[#ecfdf5] text-[#10b981]"
                                : unit.status === "In Progress"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {unit.status}
                          </span>
                        </div>
                        <span className="text-xs sm:text-sm text-neutral-primary font-semibold line-clamp-2">
                          {unit.title}
                        </span>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100 shrink-0">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#fff8eb] group-hover:bg-[#fbab2a] text-[#b45309] group-hover:text-white text-xs font-bold transition-colors">
                          <span>{unit.status === "Approved" ? "View Unit" : "Upload Evidence"}</span>
                          <FiChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-gray-400 font-medium py-2">
                    {isInductionCompleted
                      ? "Units will appear here once your qualification standard is loaded."
                      : "Complete and submit your Candidate Induction Form to view your selected qualification units."}
                  </p>
                )}
              </div>
            </div>

            {/* 6. Middle Cards Grid: NOS Details & Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left Card: NOS Details */}
              <div className="bg-[#fcfaf7] rounded-2xl p-4 sm:p-5 border border-amber-100/50 shadow-xs flex flex-col justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <span className="self-start px-2.5 py-0.5 rounded-md bg-[#fce7f3] text-[#be185d] font-bold text-[10px] tracking-wide">
                    Mandatory
                  </span>
                  <h4 className="text-base font-extrabold text-neutral-primary tracking-tight">
                    {resolvedTradeName} National Occupational Standard
                  </h4>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-200/40">
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                      Qualification Code
                    </span>
                    <span
                      className="text-xs sm:text-sm font-extrabold text-neutral-primary truncate mt-0.5"
                      title={qualificationCode}
                    >
                      {qualificationCode}
                    </span>
                  </div>

                  <div className="flex flex-col min-w-0">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                      Evidence Type
                    </span>
                    <span
                      className="text-xs sm:text-sm font-extrabold text-neutral-primary truncate mt-0.5"
                      title={evidenceTypesText}
                    >
                      {evidenceTypesText}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Card: Metrics */}
              <div className="bg-[#fcfaf7] rounded-2xl p-5 border border-amber-100/50 shadow-xs grid grid-cols-2 gap-4 items-center">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                    Sector
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-neutral-primary truncate mt-0.5">
                    {resolvedSectorName}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                    Mandatory Unit Score
                  </span>
                  <span className="text-base sm:text-lg font-black text-neutral-primary mt-0.5">
                    0
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                    Level
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-neutral-primary mt-0.5">
                    {levelName}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                    Optional Unit Score
                  </span>
                  <span className="text-base sm:text-lg font-black text-neutral-primary mt-0.5">
                    0
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar Column */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            {/* Calendar: collapsible on mobile so it doesn't overshadow units */}
            <details className="lg:hidden bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden group">
              <summary className="px-5 py-3.5 flex items-center justify-between cursor-pointer list-none select-none text-sm font-extrabold text-neutral-primary">
                <span>Schedule &amp; Calendar</span>
                <FiChevronRight className="w-4 h-4 text-gray-400 transition-transform group-open:rotate-90" />
              </summary>
              <div className="px-2 pb-2">
                <CalendarWidget events={nsqCalendarEvents} />
              </div>
            </details>
            <div className="hidden lg:block">
              <CalendarWidget events={nsqCalendarEvents} />
            </div>

            {/* Observation Request Card */}
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col gap-3">
              <h4 className="text-sm font-extrabold text-neutral-primary tracking-tight">
                Observation Request
              </h4>

              {activeObservation ? (
                <div className="flex flex-col gap-2">
                  <div
                    onClick={() => setIsReviewModalOpen(true)}
                    className={`hover:bg-white border border-gray-100 hover:border-gray-200 rounded-xl p-4 flex items-center justify-between gap-3 cursor-pointer transition-all group shadow-2xs select-none border-l-[5px] ${
                      activeObservation.status === "attention_required"
                        ? "bg-input-bg border-l-[#fbab2a]"
                        : activeObservation.status === "scheduled" ||
                            activeObservation.status === "completed"
                          ? "bg-[#f8f9fa] border-l-[#1E7F4C]"
                          : activeObservation.status === "rejected" ||
                              activeObservation.status === "cancelled"
                            ? "bg-[#f8f9fa] border-l-rose-500"
                            : "bg-input-bg border-l-[#fbab2a]"
                    }`}
                  >
                    <div className="flex flex-col gap-2">
                      {/* Status Badge */}
                      <span
                        className={`self-start text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          activeObservation.status === "attention_required"
                            ? "bg-primary/10 text-primary"
                            : activeObservation.status === "scheduled" ||
                                activeObservation.status === "completed"
                              ? "bg-[#1E7F4C]/10 text-[#1E7F4C]"
                              : activeObservation.status === "pending"
                                ? "bg-amber-100 text-amber-800"
                                : activeObservation.status === "rejected" ||
                                    activeObservation.status === "cancelled"
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-primary/10 text-primary"
                        }`}
                      >
                        {activeObservation.status === "scheduled"
                          ? "Scheduled"
                          : activeObservation.status === "completed"
                            ? "Completed"
                            : activeObservation.status === "pending"
                              ? "Pending"
                              : activeObservation.status === "attention_required"
                                ? "Attention Required"
                                : activeObservation.status === "rejected"
                                  ? "Rejected"
                                  : activeObservation.status === "cancelled"
                                    ? "Cancelled"
                                    : "Attention Required"}
                      </span>

                      <h5 className="font-extrabold text-xs sm:text-sm text-neutral-primary tracking-tight">
                        Physically Observation
                      </h5>

                      {/* Time & Date Grid */}
                      <div className="flex items-center gap-6 text-gray-600">
                        <div className="flex flex-col">
                          <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wide">
                            Time
                          </span>
                          <span className="text-xs font-bold text-neutral-primary">
                            {activeObservation.time || "—"}
                          </span>
                        </div>

                        <div className="flex flex-col">
                          <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wide">
                            Date
                          </span>
                          <span className="text-xs font-bold text-neutral-primary">
                            {activeObservation.date || "—"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {activeObservation.status === "scheduled" ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsObservationModalOpen(true);
                        }}
                        className="p-2 text-gray-400 hover:text-neutral-900 transition-colors cursor-pointer"
                        title="Reschedule observation"
                      >
                        <FiClock className="w-4 h-4" />
                      </button>
                    ) : activeObservation.status === "completed" ? null : (
                      <FiChevronRight className="w-5 h-5 text-gray-400 group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0" />
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-6 text-center gap-2">
                  <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center text-gray-400">
                    <FiCalendar className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-neutral-primary">
                    No request
                  </span>
                  <p className="text-[11px] text-gray-400 font-medium max-w-50">
                    Your scheduled events will appear here
                  </p>
                </div>
              )}
            </div>

            {/* Assessor / Facilitator Card — real GET /applications/{id}
                `facilitator` field, not a fabricated identity. */}
            {assignedFacilitator ? (
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm flex items-center gap-3.5">
                <Avatar
                  src={assignedFacilitator.photo?.url || null}
                  name={assignedFacilitator.name}
                  className="w-14 h-14 shrink-0 rounded-full border border-gray-100"
                  alt="Assessor"
                />

                <div className="flex flex-col min-w-0">
                  <span className="font-extrabold text-sm text-neutral-primary truncate">
                    {assignedFacilitator.name}
                  </span>
                  <span className="text-[11px] text-neutral-secondary font-medium truncate mt-0.5">
                    {assignedFacilitator.role || "Assessor"} • {resolvedTradeName}
                    {levelName ? ` (${levelName})` : ""}
                  </span>
                  {assignedFacilitator.tags && assignedFacilitator.tags.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      {assignedFacilitator.tags.map((tag: string) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-rose-50 text-rose-600"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm flex items-center gap-3.5">
                <div className="w-14 h-14 shrink-0 rounded-full bg-gray-50 flex items-center justify-center text-gray-300">
                  <FiUser className="w-6 h-6" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-sm text-neutral-primary">
                    No assessor assigned yet
                  </span>
                  <span className="text-[11px] text-neutral-secondary font-medium mt-0.5">
                    You&apos;ll see your assessor&apos;s details here once one is assigned.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Observation Request Creation Form Modal */}
      <NsqRequestObservationModal
        isOpen={isObservationModalOpen}
        onClose={() => setIsObservationModalOpen(false)}
        tradeName={resolvedTradeName}
        availableUnits={unitsList.map((u) => ({ id: u.id, label: u.unitNo }))}
        onRequestSubmitted={handleObservationRequestSubmitted}
      />

      {/* Observation Request Review & Signature Modal */}
      <NsqObservationRequestReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        details={activeObservation}
        applicationId={application?.id}
        availableUnits={unitsList.map((u, idx) => ({
          id: u.id,
          label: u.unitNo || u.title || `UNIT ${idx + 1}`,
          unitNo: u.unitNo,
          title: u.title,
        }))}
        onConfirmSchedule={handleConfirmSchedule}
      />

      {/* Observation Success Confirmation Modal */}
      <NsqObservationSuccessModal
        isOpen={isSuccessModalOpen}
        onClose={() => setIsSuccessModalOpen(false)}
        title={successModalInfo.title}
        subtitle={successModalInfo.subtitle}
      />

      {/* Transaction Receipt Modal — backed by GET /applications/{id}/receipt */}
      <TransactionReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        transaction={{
          id: receiptData?.paymentId || appId,
          candidateName:
            receiptData?.candidateName ||
            application?.candidate?.name ||
            application?.user?.name ||
            "Candidate",
          assessmentType: "NSQ Standard",
          description: "NSQ Standard Assessment Fee",
          amountPaid: paymentAmountText,
          date: receiptData?.paidAt
            ? new Date(receiptData.paidAt).toLocaleDateString("en-GB")
            : new Date().toLocaleDateString("en-GB"),
          paymentMethod: receiptData?.provider || "Paystack",
          status: "Paid",
          transactionId:
            receiptData?.paymentId ||
            `TXN-${appId.replace(/-/g, "").slice(0, 10).toUpperCase()}`,
        }}
      />

      {/* Candidate Induction Form — fill/submit (real POST /applications/{id}/induction-form) */}
      <NsqCompleteInductionFormModal
        isOpen={isInductionFillModalOpen}
        onClose={() => setIsInductionFillModalOpen(false)}
        applicationId={appId}
        tradeName={resolvedTradeName}
        levelName={levelName}
        qualificationLevels={
          inductionForm?.options?.qualificationLevels &&
          inductionForm.options.qualificationLevels.length > 0
            ? inductionForm.options.qualificationLevels
            : (tradeDetail?.activeNosDocument?.qualificationLevels || []).map(
                (ql) => ({
                  id: ql.id,
                  level: ql.level,
                  slug: ql.slug,
                }),
              )
        }
        defaultQualificationLevelId={
          (application as any)?.nsq?.wishedQualificationLevel?.id ||
          inductionForm?.qualificationLevel?.id
        }
        candidateName={
          application?.candidate?.name || application?.user?.name || ""
        }
        lockedName={
          application?.frozenProfile?.personalDetails ||
          application?.frozenProfile?.personalInformation?.personalDetails ||
          application?.personalInformation?.personalDetails ||
          null
        }
        availableUnits={
          inductionForm?.options?.units && inductionForm.options.units.length > 0
            ? inductionForm.options.units.map((u) => ({
                id: u.id,
                unitNo: u.referenceNumber,
                title: u.title,
                qualificationLevelId: u.qualificationLevelId,
              }))
            : ((application as any)?.nsq?.units || []).length > 0
              ? ((application as any)?.nsq?.units || []).map((u: any, idx: number) => ({
                  id: u.id,
                  unitNo: u.referenceNumber || `UNIT ${idx + 1}`,
                  title: u.title,
                  qualificationLevelId: u.qualificationLevelId,
                }))
              : remoteUnits.length > 0
                ? remoteUnits.map((u, idx) => ({
                    id: u.id,
                    unitNo: u.referenceNumber || `UNIT ${idx + 1}`,
                    title: u.title,
                    qualificationLevelId: u.qualificationLevelId,
                  }))
                : (tradeDetail?.activeNosDocument?.qualificationLevels || []).flatMap(
                    (ql) =>
                      (ql.units || []).map((u, idx) => ({
                        id: u.id,
                        unitNo: u.referenceNumber || `UNIT ${idx + 1}`,
                        title: u.title,
                        qualificationLevelId: u.qualificationLevelId || ql.id,
                      })),
                  )
        }
        defaultSelectedUnitIds={
          (application as any)?.nsq?.wishedUnitIds ||
          (application as any)?.nsq?.units?.map((u: any) => u.id)
        }
      />

      {/* Candidate Induction View Modal */}
      {isInductionViewModalOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200 select-text"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsInductionViewModalOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl relative flex flex-col max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200">
            <button
              type="button"
              onClick={() => setIsInductionViewModalOpen(false)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-rose-50 text-rose-500 hover:bg-rose-100 flex items-center justify-center transition-colors cursor-pointer"
            >
              <FiX className="w-4 h-4" />
            </button>

            <div className="text-left mb-5">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                National Skills Qualification (NSQ)
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-neutral-primary tracking-tight mt-0.5">
                Candidate Induction Form
              </h3>
              <p className="text-xs text-neutral-secondary font-normal mt-0.5">
                Verified candidate registration details, selected trade units, and self-declaration
              </p>
            </div>

            <div className="flex flex-col gap-4 text-xs">
              <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                    CANDIDATE NAME
                  </span>
                  <span className="font-bold text-neutral-primary text-xs mt-0.5 block">
                    {inductionForm?.data?.firstName
                      ? `${inductionForm.data.firstName} ${inductionForm.data.lastName || ""}`.trim()
                      : application?.candidate?.name ||
                        application?.user?.name ||
                        "Candidate"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                    REGISTERED TRADE
                  </span>
                  <span className="font-bold text-neutral-primary text-xs mt-0.5 block">
                    {inductionForm?.trade?.name || resolvedTradeName}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                    REGISTRATION STATUS
                  </span>
                  <span className="text-emerald-700 font-bold text-xs mt-0.5 inline-flex items-center gap-1">
                    <FiCheck className="w-3.5 h-3.5" />{" "}
                    {isInductionCompleted
                      ? "Induction Completed"
                      : "Induction Form"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                    SUBMISSION DATE
                  </span>
                  <span className="font-medium text-neutral-primary text-xs mt-0.5 block">
                    {inductionForm?.submittedAt
                      ? new Date(inductionForm.submittedAt).toLocaleDateString(
                          "en-GB",
                        )
                      : application?.submittedAt
                        ? new Date(application.submittedAt).toLocaleDateString(
                            "en-GB",
                          )
                        : "—"}
                  </span>
                </div>
              </div>

              <div className="border border-gray-200 rounded-2xl p-4 flex flex-col gap-2.5">
                <span className="font-bold text-xs text-neutral-primary">
                  Registered Qualification Units
                </span>
                <div className="flex flex-wrap gap-2">
                  {(inductionForm?.units && inductionForm.units.length > 0
                    ? inductionForm.units.map((u) => ({
                        id: u.id,
                        unitNo: u.referenceNumber,
                        title: u.title,
                      }))
                    : unitsList
                  ).map((u) => (
                    <span
                      key={u.id}
                      className="px-3 py-1.5 bg-rose-50 border border-rose-100 text-[#a31d38] font-bold text-[11px] rounded-xl"
                    >
                      {u.unitNo}: {u.title}
                    </span>
                  ))}
                </div>
              </div>

              {(() => {
                const rawStrengths = inductionForm?.data?.learningStrengths;
                const rawWeaknesses = inductionForm?.data?.learningWeaknesses;
                const strengths = Array.isArray(rawStrengths)
                  ? rawStrengths.map((s) => String(s).trim()).filter(Boolean)
                  : typeof rawStrengths === "string"
                    ? (rawStrengths as string)
                        .split(/[\r\n,]+/)
                        .map((s) => s.trim())
                        .filter(Boolean)
                    : [];
                const weaknesses = Array.isArray(rawWeaknesses)
                  ? rawWeaknesses.map((s) => String(s).trim()).filter(Boolean)
                  : typeof rawWeaknesses === "string"
                    ? (rawWeaknesses as string)
                        .split(/[\r\n,]+/)
                        .map((s) => s.trim())
                        .filter(Boolean)
                    : [];

                if (strengths.length === 0 && weaknesses.length === 0) {
                  return null;
                }

                return (
                  <div className="border border-gray-200 rounded-2xl p-4 flex flex-col gap-3">
                    {strengths.length > 0 && (
                      <div>
                        <span className="font-bold text-xs text-neutral-primary block">
                          Identified Strengths
                        </span>
                        <ul className="list-disc pl-5 mt-1.5 space-y-1 text-gray-600 text-xs leading-relaxed">
                          {strengths.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {weaknesses.length > 0 && (
                      <div
                        className={
                          strengths.length > 0
                            ? "pt-2 border-t border-gray-100"
                            : undefined
                        }
                      >
                        <span className="font-bold text-xs text-neutral-primary block">
                          Identified Weaknesses / Areas for Development
                        </span>
                        <ul className="list-disc pl-5 mt-1.5 space-y-1 text-gray-600 text-xs leading-relaxed">
                          {weaknesses.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-4">
                <div>
                  <span className="font-bold text-xs text-emerald-900 block">
                    Candidate Declaration & Verification
                  </span>
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    Candidate confirmed agreement to NOS assessment requirements and code of conduct.
                  </p>
                </div>
                <span className="px-3 py-1 bg-emerald-600 text-white font-bold text-xs rounded-xl shrink-0">
                  Signed
                </span>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <Button
                type="button"
                onClick={() => setIsInductionViewModalOpen(false)}
                variant="amber"
                className="bg-[#fbab2a] text-white"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Payment status modals (processing / success / cancelled / unsuccessful) —
          same flow as the RPL application detail payment integration. */}
      <PaymentModal
        isOpen={Boolean(activePaymentModal)}
        type={activePaymentModal}
        title={paymentErrorInfo.title}
        description={paymentErrorInfo.description}
        // NSQ has no folder arrangement — after paying, the next step is the
        // induction form.
        actionLabel={
          activePaymentModal === "success"
            ? isInductionCompleted
              ? "Continue"
              : "Fill Induction Form"
            : undefined
        }
        onClose={() => setActivePaymentModal(null)}
        onAction={() => {
          const wasSuccess = activePaymentModal === "success";
          setActivePaymentModal(null);
          if (wasSuccess && !isInductionCompleted) {
            setIsInductionFillModalOpen(true);
          }
        }}
      />

      <WithdrawApplicationModal
        isOpen={isWithdrawModalOpen}
        isLoading={withdrawApplication.isPending}
        isDraft={isDraft}
        onConfirm={async () => {
          if (!application?.id) return;
          try {
            await withdrawApplication.mutateAsync(application.id);
            setIsWithdrawnLocally(true);
            setIsWithdrawModalOpen(false);
          } catch {
            setIsWithdrawModalOpen(false);
          }
        }}
        onClose={() => setIsWithdrawModalOpen(false)}
      />
    </div>
  );
};
