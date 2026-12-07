import { Avatar } from "@/src/components/ui/avatar";
import { Button } from "@/src/components/ui/button";
import { useToast } from "@/src/components/ui/toast";
import { useCreateShareToken } from "@/src/features/shared/centre/hooks";
import React, { useState } from "react";
import {
  FiCheck,
  FiClipboard,
  FiCopy,
  FiExternalLink,
  FiEye,
  FiFlag,
  FiLink,
} from "react-icons/fi";
import { getStatusBadge } from "../utils/detailHelpers";
import { NotifyAwardingBodyModal } from "./NotifyAwardingBodyModal";
import { RplIvDossierModal } from "@/src/features/shared/applications/components/RplIvDossierModal";
import { RplAssessmentProgressCard } from "@/src/features/shared/applications/components/RplAssessmentProgressCard";
import type { ApplicationStage } from "@/src/features/shared/applications/api/types";

interface DetailStagesListProps {
  applicationId?: string;
  stagesData?: ApplicationStage[];
  currentStageKey?: string | null;
  applicationStatus?: string | null;
  candidateName?: string;
  candidatePhotoUrl?: string | null;
  submittedDate: string;
  onOpenCandidateForm: () => void;
  onOpenEvidenceVault?: () => void;
  appFormStatus: string;
  paymentStatus: string;
  paymentDate: string;
  isPaymentPaid: boolean;
  isAppFormExplicitlyApproved: boolean;
  activeFacilitator: any;
  isAtInterviewStage: boolean;
  evidenceStatus: string;
  evidenceDate: string;
  interviewStatus: string;
  interviewDate: string;
  interviewDateFormatted: string;
  isInterviewScheduled: boolean;
  interviewAssessorsList: any[];
  resolvedTradeName: string;
  ivStatus: string;
  ivDate: string;
  activeIv: any;
  evStatus: string;
  evDate: string;
  activeEv: any;
  certStatus: string;
  certDate: string;
  onOpenAssignFacilitator: () => void;
  onOpenRescheduleModal: () => void;
  onOpenScheduleModal: () => void;
  activeInduction?: any;
  onOpenScheduleInduction?: () => void;
  onOpenAssignVerifier: (type: "internal" | "external") => void;
  onOpenReviewVerifier: (type: "internal" | "external") => void;
}

export const DetailStagesList: React.FC<DetailStagesListProps> = ({
  applicationId,
  stagesData,
  currentStageKey,
  applicationStatus,
  candidateName,
  candidatePhotoUrl,
  submittedDate,
  onOpenCandidateForm,
  onOpenEvidenceVault,
  appFormStatus,
  paymentStatus,
  paymentDate,
  isPaymentPaid,
  isAppFormExplicitlyApproved,
  activeFacilitator,
  isAtInterviewStage,
  evidenceStatus,
  evidenceDate,
  interviewStatus,
  interviewDate,
  interviewDateFormatted,
  isInterviewScheduled,
  interviewAssessorsList,
  resolvedTradeName,
  ivStatus,
  ivDate,
  activeIv,
  evStatus,
  evDate,
  activeEv,
  certStatus,
  certDate,
  onOpenAssignFacilitator,
  onOpenRescheduleModal,
  onOpenScheduleModal,
  activeInduction,
  onOpenScheduleInduction,
  onOpenAssignVerifier,
  onOpenReviewVerifier,
}) => {
  const { toast } = useToast();
  const [generatedLink, setGeneratedLink] = useState<string>("");
  const [hasCopiedLink, setHasCopiedLink] = useState<boolean>(false);
  const [notifiedAwardingBody, setNotifiedAwardingBody] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [isNotifyAwardingBodyModalOpen, setIsNotifyAwardingBodyModalOpen] =
    useState<boolean>(false);
  const [isIvDossierOpen, setIsIvDossierOpen] = useState<boolean>(false);

  const createShareTokenMutation = useCreateShareToken(applicationId || "");

  const handleGenerateLink = async () => {
    if (!applicationId) {
      toast({
        type: "error",
        title: "Missing Application ID",
        description: "Cannot generate link without an application ID.",
      });
      return;
    }
    try {
      const res = await createShareTokenMutation.mutateAsync();
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const fullUrl = res?.token
        ? `${origin}/shared/applications/${res.token}`
        : `${origin}/applications/${applicationId}?from=centre`;
      setGeneratedLink(fullUrl);
      toast({
        type: "success",
        title: "Link Generated",
        description: "Public link to candidate dossier generated successfully.",
      });
    } catch {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const fallbackUrl = `${origin}/applications/${applicationId}?from=centre`;
      setGeneratedLink(fallbackUrl);
    }
  };

  const handlePasteLink = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          setGeneratedLink(text.trim());
          toast({
            type: "info",
            title: "Link Pasted",
            description: "Link pasted from clipboard.",
          });
          return;
        }
      }
    } catch {
      // Clipboard permission denied or not supported
    }
    const manual =
      typeof window !== "undefined"
        ? window.prompt("Paste your link here:")
        : null;
    if (manual) {
      setGeneratedLink(manual.trim());
      toast({
        type: "info",
        title: "Link Pasted",
        description: "Link updated successfully.",
      });
    }
  };

  const handleCopyLink = () => {
    if (!generatedLink) return;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(generatedLink);
      setHasCopiedLink(true);
      toast({
        type: "success",
        title: "Link Copied",
        description: "Link copied to clipboard.",
      });
      setTimeout(() => setHasCopiedLink(false), 2500);
    }
  };

  const handleNotifyBodySuccess = (bodyId: string, bodyName: string) => {
    setNotifiedAwardingBody({ id: bodyId, name: bodyName });
    setIsNotifyAwardingBodyModalOpen(false);
    toast({
      type: "success",
      title: "Awarding Body Notified",
      description: `Successfully notified ${bodyName} with candidate dossier.`,
    });
  };

  const isIvDone =
    ivStatus === "Completed" ||
    Boolean(
      notifiedAwardingBody ||
        generatedLink ||
        evStatus === "Completed" ||
        certStatus === "Competent",
    );
  const isNotifyCompleted = Boolean(
    notifiedAwardingBody || (isIvDone && generatedLink),
  );
  return (
    <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-4">
      <RplAssessmentProgressCard
        stages={stagesData}
        currentStageKey={currentStageKey}
        applicationStatus={applicationStatus}
      />
      {/* Stage 1: Application Form */}
      <div
        onClick={onOpenCandidateForm}
        className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 cursor-pointer group hover:border-gray-200 transition-all"
      >
        <div className="flex flex-col gap-1 sm:gap-1.5 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            <h3 className="text-black font-bold text-base sm:text-lg lg:text-xl tracking-tight group-hover:text-primary transition-colors">
              Application Form
            </h3>
            <span
              className={`${getStatusBadge(appFormStatus).className} text-xs font-semibold px-3 py-0.5 rounded-full capitalize`}
            >
              {getStatusBadge(appFormStatus).text}
            </span>
          </div>
          <p className="text-gray-400 text-xs sm:text-sm font-normal">
            Submitted on: {submittedDate}
          </p>
        </div>
        <div className="flex sm:self-center self-end shrink-0">
          <Button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenCandidateForm();
            }}
            variant="outline"
            size="sm"
            className="bg-white! text-[#fbab2a]! border border-gray-200! hover:bg-gray-50! font-bold text-xs sm:text-sm px-6 py-2.5 rounded-xl cursor-pointer shrink-0"
          >
            View
          </Button>
        </div>
      </div>

      {/* Stage 2: Payment */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col gap-1 sm:gap-1.5 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            <h3 className="text-black font-bold text-base sm:text-lg lg:text-xl tracking-tight">
              Payment
            </h3>
            <span
              className={`${getStatusBadge(paymentStatus).className} text-xs font-semibold px-3 py-0.5 rounded-full capitalize`}
            >
              {getStatusBadge(paymentStatus).text}
            </span>
          </div>
          <p className="text-gray-400 text-xs sm:text-sm font-normal">
            {isPaymentPaid
              ? `Paid On: ${paymentDate}`
              : isAppFormExplicitlyApproved
                ? "Awaiting candidate payment"
                : "Awaiting centre approval"}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap sm:self-center self-end shrink-0">
          {paymentStatus === "Successful" ? (
            <>
              {onOpenScheduleInduction && !activeInduction && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenScheduleInduction}
                  className="bg-white! text-[#A31D38]! border border-gray-200! hover:bg-gray-50! font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl cursor-pointer shrink-0 shadow-none!"
                >
                  Schedule Induction
                </Button>
              )}
              {activeInduction && (
                <span className="bg-[#E6F4EA] text-[#1E7F4C] text-xs font-semibold px-3 py-1.5 rounded-xl">
                  Induction: {activeInduction.title || activeInduction.name || "Scheduled"}
                </span>
              )}
              {activeFacilitator ||
              isAtInterviewStage ||
              isInterviewScheduled ||
              evidenceStatus === "Marked as complete" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenAssignFacilitator}
                  className="bg-white! text-[#fbab2a]! border border-gray-200! hover:bg-gray-50! font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shrink-0 shadow-none!"
                >
                  <FiFlag className="w-4 h-4 text-[#fbab2a]" />
                  <span>Change Facilitator</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onOpenAssignFacilitator}
                  className="bg-[#fbab2a]! hover:bg-[#e89b1f]! text-white! font-bold text-xs sm:text-sm px-6 py-2.5 rounded-xl cursor-pointer shrink-0 shadow-none!"
                >
                  Assign Facilitator
                </Button>
              )}
            </>
          ) : (
            <span className="text-gray-400 font-bold text-sm shrink-0">
              {paymentDate}
            </span>
          )}
        </div>
      </div>

      {/* Stage 3: Folder Arrangement */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col gap-1 sm:gap-1.5 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            <h3 className="text-black font-bold text-base sm:text-lg lg:text-xl tracking-tight">
              Evidence Vault
            </h3>
            {evidenceStatus === "Under Review" ? (
              <span className="bg-[#EBF3FF] text-[#1D4ED8] text-xs font-semibold px-3 py-0.5 rounded-full capitalize">
                Awaiting Feedback
              </span>
            ) : evidenceStatus === "In Progress" ? (
              <span className="bg-[#FFF4E5] text-[#B45309] border border-[#FDE6B0] text-xs font-semibold px-3 py-0.5 rounded-full capitalize">
                14 Days Left
              </span>
            ) : (
              <span
                className={`${getStatusBadge(evidenceStatus).className} text-xs font-semibold px-3 py-0.5 rounded-full capitalize`}
              >
                {getStatusBadge(evidenceStatus).text}
              </span>
            )}
          </div>
          <p className="text-gray-400 text-xs sm:text-sm font-normal">
            Started on: {evidenceDate}
          </p>
        </div>
        <div className="flex sm:self-center self-end shrink-0">
          <Button
            type="button"
            onClick={() => onOpenEvidenceVault?.()}
            variant="outline"
            size="sm"
            className="bg-white! text-[#fbab2a]! border border-gray-200! hover:bg-gray-50! font-bold text-xs sm:text-sm px-6 py-2.5 rounded-xl cursor-pointer shrink-0 shadow-none!"
          >
            Evidence Vault
          </Button>
        </div>
      </div>

      {/* Stage 4: Interview Stage */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-2xs flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-col gap-1 sm:gap-1.5 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
              <h3 className="text-black font-bold text-base sm:text-lg lg:text-xl tracking-tight">
                Interview Stage
              </h3>
              <span
                className={`${interviewStatus === "Completed" ? "bg-[#E6F4EA] text-[#1E7F4C]" : isInterviewScheduled || interviewStatus === "In Progress" ? "bg-[#FEF3C7] text-[#92400E]" : "bg-gray-100 text-gray-500"} text-xs font-semibold px-3 py-0.5 rounded-full capitalize`}
              >
                {interviewStatus === "Completed"
                  ? "Completed"
                  : isInterviewScheduled
                    ? "Awaiting Interview"
                    : interviewStatus === "In Progress"
                      ? "In Progress"
                      : "Not Started"}
              </span>
            </div>
            <p className="text-gray-400 text-xs sm:text-sm font-normal">
              {interviewStatus === "Completed"
                ? `Completed on: ${interviewDate}`
                : isInterviewScheduled && interviewDateFormatted
                  ? `Scheduled for: ${interviewDateFormatted}`
                  : "Not scheduled yet"}
            </p>
          </div>

          <div className="flex sm:self-center self-end shrink-0">
            {interviewStatus === "Completed" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="bg-white! text-[#fbab2a]! border border-gray-200! hover:bg-gray-50! font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl cursor-pointer shrink-0 shadow-none!"
              >
                View
              </Button>
            ) : isInterviewScheduled ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenRescheduleModal}
                className="bg-white! text-[#fbab2a]! border border-[#fbab2a]! hover:bg-[#FFFBEB]! font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl cursor-pointer shrink-0 shadow-none!"
              >
                Reschedule Interview
              </Button>
            ) : (
              <div className="flex flex-col items-end gap-1 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!isPaymentPaid}
                  onClick={() => isPaymentPaid && onOpenScheduleModal()}
                  className={`font-bold text-xs sm:text-sm px-6 py-2.5 rounded-xl shadow-none! shrink-0 transition-all ${isPaymentPaid ? "bg-[#fbab2a]! hover:bg-[#e89b1f]! text-white! cursor-pointer" : "bg-gray-200! text-gray-400! border-gray-200! cursor-not-allowed opacity-60 pointer-events-auto"}`}
                >
                  Schedule Interview
                </Button>
                {!isPaymentPaid && (
                  <span className="text-[10px] text-gray-400 font-medium">
                    Requires completed payment
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {isInterviewScheduled && (
          <div className="mt-2 pt-3 border-t border-gray-100">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-3">
              YOUR ASSESSORS
            </span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {interviewAssessorsList.slice(0, 3).map((assessor, idx) => (
                <div
                  key={assessor.id || idx}
                  className={`bg-white rounded-2xl p-4 flex items-center gap-3.5 border transition-all ${idx === 1 || assessor.isHighlighted ? "border-2 border-[#FBAB2A] shadow-xs" : "border-gray-100 shadow-2xs"}`}
                >
                  <Avatar
                    src={assessor.avatar}
                    name={assessor.name}
                    className="w-12 h-12 shrink-0 border border-gray-100 rounded-full"
                  />
                  <div className="flex flex-col min-w-0">
                    <h4 className="text-black font-bold text-sm leading-snug truncate">
                      {assessor.name}
                    </h4>
                    <p className="text-gray-400 text-xs font-normal truncate mt-0.5">
                      {assessor.role ||
                        (idx === 0 ? "Lead Panelist" : "Panel Member")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Stage 5: Internal Verifier */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col gap-1 sm:gap-1.5 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            <h3 className="text-black font-bold text-base sm:text-lg lg:text-xl tracking-tight">
              Internal Verifier
            </h3>
            <span
              className={`${getStatusBadge(ivStatus).className} text-xs font-semibold px-3 py-0.5 rounded-full capitalize`}
            >
              {getStatusBadge(ivStatus).text}
            </span>
          </div>
          <p className="text-gray-400 text-xs sm:text-sm font-normal">
            {activeIv
              ? `Assigned to: ${activeIv.name || "Assigned IV"}`
              : ivStatus === "In Progress"
                ? "Under review by Internal Verifier"
                : ivStatus === "Completed"
                  ? "Internal verification completed"
                  : "---"}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          <span className="text-gray-400 font-bold text-sm hidden sm:inline">
            {ivDate}
          </span>
          {!activeIv &&
            ivStatus !== "Not Started" &&
            ivStatus !== "Completed" && (
              <Button
                type="button"
                variant="amber"
                size="sm"
                onClick={() => onOpenAssignVerifier("internal")}
                className="cursor-pointer text-xs"
              >
                Assign IV
              </Button>
            )}
          {activeIv && (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsIvDossierOpen(true)}
                className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 font-bold text-xs px-3.5 py-1.5 rounded-xl cursor-pointer shadow-2xs inline-flex items-center gap-1.5"
              >
                <FiEye className="w-3.5 h-3.5 text-gray-500" />
                <span>View Dossier</span>
              </Button>

              {ivStatus !== "Completed" && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onOpenAssignVerifier("internal")}
                  className="bg-white! text-[#fbab2a]! border border-gray-200! hover:bg-gray-50! font-bold text-xs px-3.5 py-1.5 rounded-xl cursor-pointer shrink-0 shadow-none!"
                >
                  Change IV
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Stage: Notify Awarding Body */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-2xs flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="text-black font-bold text-base sm:text-lg lg:text-xl tracking-tight">
                Notify Awarding Body
              </h3>
              <span
                className={`${
                  isNotifyCompleted
                    ? "bg-[#1E7F4C]/10 text-[#1E7F4C]"
                    : isIvDone
                      ? "bg-[#FBAB2A]/10 text-[#D97706]"
                      : "bg-gray-100 text-gray-400"
                } text-xs font-semibold px-3 py-0.5 rounded-full capitalize`}
              >
                {isNotifyCompleted
                  ? "Completed"
                  : isIvDone
                    ? "Under Review"
                    : "Not Started"}
              </span>
            </div>
            <p className="text-gray-400 text-xs sm:text-sm font-normal">
              {notifiedAwardingBody
                ? `Awarding Body (${notifiedAwardingBody.name}) notified`
                : isIvDone
                  ? `Started on: ${ivDate || submittedDate}`
                  : "---"}
            </p>
          </div>
        </div>

        {/* Generate Link Interactive Section */}
        {isIvDone && (
          <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <Button
                type="button"
                onClick={handleGenerateLink}
                loading={createShareTokenMutation.isPending}
                disabled={createShareTokenMutation.isPending}
                variant="amber"
                size="sm"
                className="h-9 px-4 text-xs font-bold rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1.5 shrink-0"
              >
                <FiLink className="w-3.5 h-3.5" />
                <span>
                  {createShareTokenMutation.isPending
                    ? "Generating..."
                    : "Generate Link"}
                </span>
              </Button>

              <button
                type="button"
                onClick={handlePasteLink}
                title="Paste from clipboard"
                className="h-9 px-3.5 bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 font-semibold text-xs rounded-xl shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <FiClipboard className="w-3.5 h-3.5 text-gray-500" />
                <span>Paste</span>
              </button>

              {generatedLink && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    title="Copy link"
                    className="h-9 px-3.5 bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 font-semibold text-xs rounded-xl shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {hasCopiedLink ? (
                      <>
                        <FiCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <FiCopy className="w-3.5 h-3.5 text-gray-500" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <a
                    href={generatedLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 w-9 bg-white hover:bg-gray-50 border border-gray-200 text-gray-600 hover:text-black rounded-xl shadow-2xs transition-colors flex items-center justify-center shrink-0"
                    title="Open link in new tab"
                  >
                    <FiExternalLink className="w-4 h-4" />
                  </a>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Stage 6: External Verifier */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col gap-1 sm:gap-1.5 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            <h3 className="text-black font-bold text-base sm:text-lg lg:text-xl tracking-tight">
              External Verifier
            </h3>
            <span
              className={`${getStatusBadge(evStatus).className} text-xs font-semibold px-3 py-0.5 rounded-full capitalize`}
            >
              {getStatusBadge(evStatus).text}
            </span>
          </div>
          <p className="text-gray-400 text-xs sm:text-sm font-normal">
            {evStatus}
          </p>
        </div>
      </div>

      {/* Stage 7: Certification */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col gap-1 sm:gap-1.5 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            <h3 className="text-black font-bold text-base sm:text-lg lg:text-xl tracking-tight">
              Certification
            </h3>
            <span
              className={`${getStatusBadge(certStatus).className} text-xs font-semibold px-3 py-0.5 rounded-full capitalize`}
            >
              {getStatusBadge(certStatus).text}
            </span>
          </div>
          <p className="text-gray-400 text-xs sm:text-sm font-normal">
            {certStatus === "Competent"
              ? "All requirements completed. Candidate qualification certified."
              : certStatus === "In Progress"
                ? "Certification pending awarding body signoff"
                : "---"}
          </p>
        </div>
        <span className="text-gray-400 font-bold text-sm shrink-0 self-end sm:self-center">
          {certDate}
        </span>
      </div>

      {applicationId && (
        <RplIvDossierModal
          isOpen={isIvDossierOpen}
          onClose={() => setIsIvDossierOpen(false)}
          applicationId={applicationId}
          isAssignedIv={false}
          candidateName={candidateName}
          tradeName={resolvedTradeName}
        />
      )}

      <NotifyAwardingBodyModal
        isOpen={isNotifyAwardingBodyModalOpen}
        onClose={() => setIsNotifyAwardingBodyModalOpen(false)}
        onSuccess={handleNotifyBodySuccess}
      />
    </div>
  );
};
