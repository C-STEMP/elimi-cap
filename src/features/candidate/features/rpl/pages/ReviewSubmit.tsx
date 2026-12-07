"use client";

import React, { useState } from "react";
import { Button } from "@/src/components/ui/button";
import { useToast } from "@/src/components/ui/toast";
import {
  FiAlertCircle,
  FiArrowLeft,
  FiArrowRight,
  FiCheck,
  FiEdit2,
  FiEdit3,
} from "react-icons/fi";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { toPhoneInputValue } from "@/src/lib/utils/phone";
import Image from "next/image";
import { ASSETS_URL } from "@/assets";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setSidebarVariant, setRplStep } from "@/store/slices/authSlice";
import { useOnboarding } from "@/src/features/candidate/features/Onboarding/hooks";
import { saveOnboardedStatus } from "@/src/lib/auth-storage";

import { StatusModal } from "@/components/status-modal";

import {
  useCandidateProfile,
  useCandidateProfileSignature,
} from "@/src/features/shared/onboarding/hooks";
import { useGetMeProfile } from "@/src/features/shared/account/hooks";
import {
  useGetApplications,
  useGetApplicationById,
} from "@/src/features/candidate/features/Application/hooks";
import { useResolveAssets } from "@/src/features/shared/storage/hooks";
import { UploadSignatureModal } from "@/src/features/candidate/features/Application/components/UploadSignatureModal";
import { markVerified } from "@/store/slices/authSlice";
import { setPersonalInfo, setRPLExperienceTrade } from "@/store/slices/onboardingSlice";
import { useRplApplicationSubmission } from "../hooks/useRplApplicationSubmission";
import {
  evaluateRplCompletion,
  buildIncompleteApplicationMessage,
  formatRplSubmissionError,
} from "../utils/rplValidation";

export interface RPLReviewSubmitProps {
  onBack?: () => void;
  onSubmit?: () => void;
  onEditStep?: (step: 1 | 2 | 3) => void;
}

export const RPLReviewSubmit: React.FC<RPLReviewSubmitProps> = ({
  onBack,
  onSubmit,
  onEditStep,
}) => {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { toast } = useToast();
  const { getOnboarding, submitOnboarding } = useOnboarding();
  const { data: candidateProfile } = useCandidateProfile(true);
  const { data: profileSignature } = useCandidateProfileSignature(true);
  const { data: meProfile } = useGetMeProfile();

  const [signatureAppended, setSignatureAppended] = useState(false);
  const [appendedSignatureUrl, setAppendedSignatureUrl] = useState<string | null>(null);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);

  const signatureAssetsToResolve = React.useMemo(() => {
    return profileSignature?.assetId && !profileSignature.url
      ? [profileSignature.assetId]
      : [];
  }, [profileSignature?.assetId, profileSignature?.url]);

  const { data: resolvedSignatureAssets } = useResolveAssets(signatureAssetsToResolve);

  const resolvedSignatureUrl =
    appendedSignatureUrl ||
    profileSignature?.url ||
    (profileSignature?.assetId && Array.isArray(resolvedSignatureAssets)
      ? resolvedSignatureAssets.find((a) => a.assetId === profileSignature.assetId)?.url
      : null);

  const isSignatureAppended = Boolean(signatureAppended || profileSignature?.assetId);

  const handleAppendSignature = () => {
    if (profileSignature?.assetId && !signatureAppended) {
      setSignatureAppended(true);
      toast({
        type: "success",
        title: "Signature Appended",
        description: "Your saved signature has been appended.",
      });
      return;
    }
    setIsSignatureModalOpen(true);
  };

  const user = useAppSelector((s) => s.auth.user);
  const personalInfo = useAppSelector((s) => s.onboarding.personalInfo);
  const rplExp = useAppSelector((s) => s.onboarding.rplExperienceTrade);
  const rplId = useAppSelector((s) => s.onboarding.rplIdentity);
  const currentAppId = useAppSelector((s) => s.application.currentApplicationId);

  const { data: existingApps = [] } = useGetApplications();
  const activeApp = React.useMemo(() => {
    return (
      existingApps.find(
        (a) =>
          a.id === currentAppId &&
          a.status !== "certified" &&
          a.status !== "rejected" &&
          a.status !== "withdrawn",
      ) ||
      existingApps.find(
        (a) =>
          (a.type || "RPL").toUpperCase() === "RPL" &&
          a.status !== "certified" &&
          a.status !== "rejected" &&
          a.status !== "withdrawn",
      )
    );
  }, [existingApps, currentAppId]);

  const { data: appDetail } = useGetApplicationById(activeApp?.id || "");

  const obData = (getOnboarding.data?.data || (candidateProfile as any)?.onboarding?.data) as any;
  const obOcc = obData?.currentOccupation || obData?.rplExperienceTrade;

  const completion = React.useMemo(
    () =>
      evaluateRplCompletion({
        personalInfo,
        rplExp,
        rplIdentity: rplId,
        user,
        candidateProfile,
        meProfile,
        obData,
        appDetail,
      }),
    [
      personalInfo,
      rplExp,
      rplId,
      user,
      candidateProfile,
      meProfile,
      obData,
      appDetail,
    ],
  );

  const {
    personalInfoCompleted,
    personalInfoMissing,
    expCompleted,
    expMissing,
    identityVerified,
    incompleteSections,
    isAllSectionsComplete,
  } = completion;

  const goToStep = (step: 1 | 2 | 3) => {
    if (onEditStep) {
      onEditStep(step);
      return;
    }
    const routes: Record<1 | 2 | 3, string> = {
      1: "/rpl/personal-info",
      2: "/rpl/experience-trade",
      3: "/rpl/verify-identity",
    };
    router.push(routes[step]);
  };

  React.useEffect(() => {
    if (obData) {
      const pd = obData.personalDetails;
      const ci = obData.contactInformation;
      const ra = obData.residentialAddress;
      const acc = obData.accessibility;

      const patch: Record<string, any> = {};
      if (!personalInfo.firstName && pd?.firstName) patch.firstName = pd.firstName;
      if (!personalInfo.lastName && pd?.lastName) patch.lastName = pd.lastName;
      if (!personalInfo.middleName && pd?.middleName) patch.middleName = pd.middleName;
      if (!personalInfo.dob && pd?.dob) patch.dob = pd.dob;
      if (!personalInfo.gender && pd?.gender) patch.gender = pd.gender;
      if (!personalInfo.nationality && pd?.nationality) patch.nationality = pd.nationality;
      if (!personalInfo.phoneNumber && ci?.phoneNumber?.number) patch.phoneNumber = toPhoneInputValue(ci.phoneNumber);
      if (!personalInfo.email && (ci?.emailAddress || user?.email)) patch.email = ci?.emailAddress || user?.email;
      if (!personalInfo.country && ra?.country) patch.country = ra.country;
      if (!personalInfo.state && ra?.state) patch.state = ra.state;
      if (!personalInfo.lga && ra?.lga) patch.lga = ra.lga;
      if (!personalInfo.streetAddress && ra?.address) patch.streetAddress = ra.address;
      if (!personalInfo.impairment && acc?.impairment) patch.impairment = acc.impairment;

      if (Object.keys(patch).length > 0) {
        dispatch(setPersonalInfo(patch));
      }

      const expPatch: Record<string, any> = {};
      const obRpl = obData?.rplExperienceTrade;
      if (!rplExp.occupation && (obOcc?.occupation || obRpl?.occupation)) {
        expPatch.occupation = obOcc?.occupation || obRpl?.occupation;
      }
      if (!rplExp.reasonRPL && (obRpl?.reasonRPL || obOcc?.reasonForSeekingRPL)) {
        expPatch.reasonRPL = obRpl?.reasonRPL || obOcc?.reasonForSeekingRPL;
      }
      if (obOcc?.yearsOfExperience !== undefined && !rplExp.yearsOfExperience) {
        expPatch.yearsOfExperience = String(obOcc.yearsOfExperience);
      }
      if (Object.keys(expPatch).length > 0) {
        dispatch(setRPLExperienceTrade(expPatch));
      }
    }
  }, [obData, obOcc, personalInfo, rplExp, user?.email, dispatch]);

  React.useEffect(() => {
    if (!appDetail) return;

    const appPd = appDetail.personalInformation?.personalDetails;
    const appCi = appDetail.personalInformation?.contactInformation;
    const appRa = appDetail.personalInformation?.residentialAddress;
    const pPatch: Record<string, string> = {};
    if (!personalInfo.firstName && appPd?.firstName) pPatch.firstName = appPd.firstName;
    if (!personalInfo.lastName && appPd?.lastName) pPatch.lastName = appPd.lastName;
    if (!personalInfo.middleName && appPd?.middleName) pPatch.middleName = appPd.middleName;
    if (!personalInfo.dob && appPd?.dob) pPatch.dob = appPd.dob;
    if (!personalInfo.gender && appPd?.gender) pPatch.gender = appPd.gender;
    if (!personalInfo.nationality && appPd?.nationality) pPatch.nationality = appPd.nationality;
    if (!personalInfo.phoneNumber && appCi?.phoneNumber?.number) pPatch.phoneNumber = toPhoneInputValue(appCi.phoneNumber);
    if (!personalInfo.email && appCi?.emailAddress) pPatch.email = appCi.emailAddress;
    if (!personalInfo.country && appRa?.country) pPatch.country = appRa.country;
    if (!personalInfo.state && appRa?.state) pPatch.state = appRa.state;
    if (!personalInfo.lga && appRa?.lga) pPatch.lga = appRa.lga;
    if (!personalInfo.streetAddress && appRa?.address) pPatch.streetAddress = appRa.address;
    if (Object.keys(pPatch).length > 0) {
      dispatch(setPersonalInfo(pPatch));
    }

    const appOcc = appDetail.currentOccupation;
    const ePatch: Record<string, string> = {};
    if (!rplExp.occupation && appOcc?.occupation) ePatch.occupation = appOcc.occupation;
    if (!rplExp.reasonRPL && appDetail.reasonForSeekingRPL) {
      ePatch.reasonRPL = appDetail.reasonForSeekingRPL;
    }
    if (appOcc?.yearsOfExperience !== undefined && !rplExp.yearsOfExperience) {
      ePatch.yearsOfExperience = String(appOcc.yearsOfExperience);
    }
    if (Object.keys(ePatch).length > 0) {
      dispatch(setRPLExperienceTrade(ePatch));
    }
  }, [appDetail, personalInfo, rplExp, dispatch]);

  React.useEffect(() => {
    if (identityVerified && !user?.isVerified) {
      dispatch(markVerified());
    }
  }, [identityVerified, user?.isVerified, dispatch]);

  const [showConfirmSubmitModal, setShowConfirmSubmitModal] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);

  const [declarations, setDeclarations] = useState({
    trueAndAccurate: rplExp.declarations?.trueAndAccurate ?? true,
    noGuarantee: rplExp.declarations?.noGuarantee ?? false,
    sufficientEvidence: rplExp.declarations?.sufficientEvidence ?? false,
    agreeTerms: rplExp.declarations?.agreeTerms ?? false,
  });
  const hasHydratedDeclarationsRef = React.useRef(false);

  React.useEffect(() => {
    if (hasHydratedDeclarationsRef.current) return;
    const decl = (appDetail as any)?.assessmentDeclaration;
    if (decl) {
      hasHydratedDeclarationsRef.current = true;
      const next = {
        trueAndAccurate: Boolean(decl.infoProvidedIsAccurate ?? true),
        noGuarantee: Boolean(decl.understandsDoesNotGuaranteeCertification),
        sufficientEvidence: Boolean(
          decl.understandsThatNeedsToProvideSufficientEvidenceToDemonstrateCompetence,
        ),
        agreeTerms: Boolean(decl.agreesToTermsAndPrivacyPolicy),
      };
      setDeclarations(next);
      dispatch(setRPLExperienceTrade({ declarations: next }));
    }
  }, [appDetail, dispatch]);

  React.useEffect(() => {
    dispatch(setSidebarVariant("rpl-form"));
    dispatch(setRplStep(4));
  }, [dispatch]);

  const allChecked =
    declarations.trueAndAccurate &&
    declarations.noGuarantee &&
    declarations.sufficientEvidence &&
    declarations.agreeTerms;

  const toggleDeclaration = (key: keyof typeof declarations) => {
    const next = { ...declarations, [key]: !declarations[key] };
    setDeclarations(next);
    dispatch(setRPLExperienceTrade({ declarations: next }));
  };

  const [showConfirmDraftModal, setShowConfirmDraftModal] = useState(false);
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [showSavingDraftModal, setShowSavingDraftModal] = useState(false);
  const [showSubmittingModal, setShowSubmittingModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { saveDraft, submitApplication } = useRplApplicationSubmission();

  const handleSaveDraft = () => {
    setShowConfirmDraftModal(true);
  };

  const handleConfirmSaveDraft = async () => {
    setShowConfirmDraftModal(false);
    setShowSavingDraftModal(true);
    try {
      await saveDraft({ declarations });
      setShowSavingDraftModal(false);
      setShowDraftModal(true);
    } catch (err: any) {
      setShowSavingDraftModal(false);
      const errorMsg = formatRplSubmissionError(
        err,
        "Failed to save draft application.",
      );
      toast({
        type: "error",
        title: "Draft Save Error",
        description: errorMsg,
        duration: 6000,
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAllSectionsComplete) {
      toast({
        type: "error",
        title: "Incomplete Application",
        description: buildIncompleteApplicationMessage(incompleteSections),
        duration: 7000,
      });
      return;
    }
    if (!allChecked) {
      toast({
        type: "error",
        title: "Declaration Required",
        description:
          "Please confirm all four Assessment Declaration statements before submitting.",
        duration: 5000,
      });
      return;
    }
    setShowConfirmSubmitModal(true);
  };

  const handleConfirmSubmit = async () => {
    setShowConfirmSubmitModal(false);
    setShowSubmittingModal(true);
    setIsSubmitting(true);
    try {
      await submitApplication(declarations);
      saveOnboardedStatus(true);
      setShowSubmittingModal(false);
      setShowSubmitModal(true);
    } catch (err: any) {
      setShowSubmittingModal(false);
      const msg = err?.message?.toLowerCase() || "";
      const isMaxPolicy =
        msg.includes("in-progress") ||
        msg.includes("policy max") ||
        err?.code === "application.max_in_progress" ||
        err?.statusCode === 409;

      if (isMaxPolicy) {
        toast({
          type: "info",
          title: "Application Saved as Draft",
          description:
            "You currently have another application in progress. Your RPL application has been saved as a draft in My Applications and can be submitted once your current application is completed.",
        });
        router.push("/dashboard/applications");
        return;
      }

      const errorMsg = formatRplSubmissionError(
        err,
        "Failed to submit application. Please verify all required sections and try again.",
      );
      toast({
        type: "error",
        title: "Submission Error",
        description: errorMsg,
        duration: 7000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="w-full flex flex-col gap-6 select-text max-w-2xl mx-auto pb-10"
    >
      {/* Step Progress Bar */}
      <div className="w-full max-w-109.75 flex justify-start">
        <div className="w-46.5 h-2.5 bg-primary-solid/15 rounded-[10px] overflow-hidden">
          <div className="w-full h-full bg-primary-solid rounded-[10px] transition-all duration-300" />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h1 className="text-2xl xl:text-[26px] font-extrabold tracking-tight text-primary">
          Step 4 of 4: Review And Submit
        </h1>
        <p className="text-xs xl:text-sm text-neutral-secondary font-normal leading-relaxed">
          Please review the information you&apos;ve provided before submitting
          your application for identity verification. You can edit any section
          if needed. Once submitted, some information may be <br /> locked until
          your application has been reviewed.
        </p>
      </div>

      <div className="flex flex-col gap-3 mt-2">
        <h2 className="text-xl xl:text-2xl font-extrabold tracking-tight text-neutral-primary">
          Application Progress
        </h2>

        <div className="flex flex-col gap-3">
          <div
            className={`p-4 rounded-xl border transition-all ${
              personalInfoCompleted
                ? "bg-gray-50/80 border-gray-100"
                : "bg-amber-50/50 border-amber-200"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm xl:text-base font-medium text-neutral-primary">
                Personal Information
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <span
                  className={`px-3 py-1 text-xs font-semibold rounded-full ${
                    personalInfoCompleted
                      ? "bg-[#E8F5E9] text-[#2E7D32]"
                      : "bg-[#FEF3C7] text-[#B45309]"
                  }`}
                >
                  {personalInfoCompleted ? "100% Completed" : "Incomplete"}
                </span>
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className={`flex items-center gap-1 p-1 transition-colors cursor-pointer ${
                    personalInfoCompleted
                      ? "text-neutral-secondary hover:text-neutral-primary"
                      : "text-primary-solid hover:underline text-xs font-semibold"
                  }`}
                  title="Edit Personal Information"
                >
                  <FiEdit2 className="w-4 h-4" />
                  {!personalInfoCompleted && <span>Fix</span>}
                </button>
              </div>
            </div>
            {!personalInfoCompleted && (
              <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-[#B45309]">
                <FiAlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>
                  Missing required fields: {personalInfoMissing.join(", ")}
                </span>
              </p>
            )}
          </div>

          <div
            className={`p-4 rounded-xl border transition-all ${
              expCompleted
                ? "bg-gray-50/80 border-gray-100"
                : "bg-amber-50/50 border-amber-200"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm xl:text-base font-medium text-neutral-primary">
                Experience &amp; Trade
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <span
                  className={`px-3 py-1 text-xs font-semibold rounded-full ${
                    expCompleted
                      ? "bg-[#E8F5E9] text-[#2E7D32]"
                      : "bg-[#FEF3C7] text-[#B45309]"
                  }`}
                >
                  {expCompleted ? "100% Completed" : "Incomplete"}
                </span>
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className={`flex items-center gap-1 p-1 transition-colors cursor-pointer ${
                    expCompleted
                      ? "text-neutral-secondary hover:text-neutral-primary"
                      : "text-primary-solid hover:underline text-xs font-semibold"
                  }`}
                  title="Edit Experience & Trade"
                >
                  <FiEdit2 className="w-4 h-4" />
                  {!expCompleted && <span>Fix</span>}
                </button>
              </div>
            </div>
            {!expCompleted && (
              <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-[#B45309]">
                <FiAlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>Missing required fields: {expMissing.join(", ")}</span>
              </p>
            )}
          </div>

          {/* Card 3: Identity Verification (from Onboarding) */}
          <div
            className={`p-4 rounded-xl border transition-all ${
              identityVerified
                ? "bg-gray-50/80 border-gray-100"
                : "bg-amber-50/50 border-amber-200"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm xl:text-base font-medium text-neutral-primary">
                Identity Verification (NIN)
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <span
                  className={`px-3 py-1 text-xs font-semibold rounded-full ${
                    identityVerified
                      ? "bg-[#E8F5E9] text-[#2E7D32]"
                      : "bg-[#FEF3C7] text-[#B45309]"
                  }`}
                >
                  {identityVerified ? "Verified" : "Pending"}
                </span>
                {!identityVerified && (
                  <button
                    type="button"
                    onClick={() => goToStep(3)}
                    className="flex items-center gap-1 p-1 text-primary-solid hover:underline text-xs font-semibold transition-colors cursor-pointer"
                    title="Complete Identity Verification"
                  >
                    <FiEdit2 className="w-4 h-4" />
                    <span>Verify</span>
                  </button>
                )}
              </div>
            </div>
            {!identityVerified && (
              <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-[#B45309]">
                <FiAlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>
                  Please verify your National Identification Number (NIN) before
                  submitting.
                </span>
              </p>
            )}
          </div>
        </div>

        {!isAllSectionsComplete && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs sm:text-sm text-[#92400E]">
            <FiAlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#D97706]" />
            <span>
              Some required information is still missing. Use the{" "}
              <strong className="font-semibold">Fix</strong> button on the
              highlighted section{incompleteSections.length > 1 ? "s" : ""}{" "}
              above to complete your application before submitting.
            </span>
          </div>
        )}
      </div>

      {/* Assessment Declaration */}
      <div className="flex flex-col gap-3 mt-4">
        <h2 className="text-xl xl:text-2xl font-extrabold tracking-tight text-neutral-primary">
          Assessment Declaration
        </h2>

        <div className="flex flex-col gap-3.5 mt-1">
          {/* Checkbox 1 */}
          <label className="flex items-start gap-3 cursor-pointer group select-none">
            <div
              onClick={() => toggleDeclaration("trueAndAccurate")}
              className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center transition-all shrink-0 ${
                declarations.trueAndAccurate
                  ? "bg-primary border-primary text-white"
                  : "bg-white border-gray-300 group-hover:border-gray-400"
              }`}
            >
              {declarations.trueAndAccurate && (
                <FiCheck className="w-3.5 h-3.5 stroke-3" />
              )}
            </div>
            <span
              onClick={() => toggleDeclaration("trueAndAccurate")}
              className="text-sm xl:text-base text-neutral-primary font-medium leading-6"
            >
              I confirm that the information provided is true and accurate.
            </span>
          </label>

          {/* Checkbox 2 */}
          <label className="flex items-start gap-3 cursor-pointer group select-none">
            <div
              onClick={() => toggleDeclaration("noGuarantee")}
              className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center transition-all shrink-0 ${
                declarations.noGuarantee
                  ? "bg-primary border-primary text-white"
                  : "bg-white border-gray-300 group-hover:border-gray-400"
              }`}
            >
              {declarations.noGuarantee && (
                <FiCheck className="w-3.5 h-3.5 stroke-3" />
              )}
            </div>
            <span
              onClick={() => toggleDeclaration("noGuarantee")}
              className="text-sm xl:text-base text-neutral-primary font-medium leading-6"
            >
              I understand that submitting this application does not guarantee
              certification.
            </span>
          </label>

          {/* Checkbox 3 */}
          <label className="flex items-start gap-3 cursor-pointer group select-none">
            <div
              onClick={() => toggleDeclaration("sufficientEvidence")}
              className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center transition-all shrink-0 ${
                declarations.sufficientEvidence
                  ? "bg-primary border-primary text-white"
                  : "bg-white border-gray-300 group-hover:border-gray-400"
              }`}
            >
              {declarations.sufficientEvidence && (
                <FiCheck className="w-3.5 h-3.5 stroke-3" />
              )}
            </div>
            <span
              onClick={() => toggleDeclaration("sufficientEvidence")}
              className="text-sm xl:text-base text-neutral-primary font-medium leading-6"
            >
              I understand that I must provide sufficient evidence to
              demonstrate my competence.
            </span>
          </label>

          {/* Checkbox 4 */}
          <label className="flex items-start gap-3 cursor-pointer group select-none">
            <div
              onClick={() => toggleDeclaration("agreeTerms")}
              className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center transition-all shrink-0 ${
                declarations.agreeTerms
                  ? "bg-primary border-primary text-white"
                  : "bg-white border-gray-300 group-hover:border-gray-400"
              }`}
            >
              {declarations.agreeTerms && (
                <FiCheck className="w-3.5 h-3.5 stroke-3" />
              )}
            </div>
            <span
              onClick={() => toggleDeclaration("agreeTerms")}
              className="text-sm xl:text-base text-neutral-primary font-medium leading-6"
            >
              I agree to the ELIMI{" "}
              <a
                href="/terms-of-service"
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="font-bold text-primary hover:underline"
              >
                Terms &amp; Conditions
              </a>{" "}
              and{" "}
              <a
                href="/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="font-bold text-primary hover:underline"
              >
                Privacy Policy.
              </a>
            </span>
          </label>
        </div>

        {/* Append Signature */}
        <div className="flex flex-col gap-2 mt-4">
          <label className="text-text-dark font-semibold text-xs xl:text-sm leading-[1.4] select-none">
            Append Signature<span className="text-primary-solid ml-0.5">*</span>
          </label>
          <div
            onClick={handleAppendSignature}
            className={`w-full min-h-14 rounded-xl border-2 border-dashed flex items-center justify-center gap-2 text-xs sm:text-sm font-bold transition-all cursor-pointer select-none py-3 px-4 ${
              signatureAppended
                ? "bg-amber-50/70 border-amber-400 text-amber-800"
                : "bg-[#fffaf0] border-[#fbab2a]/40 text-[#d98200] hover:bg-[#fff5e0] hover:border-[#fbab2a]"
            }`}
          >
            {signatureAppended ? (
              <div className="flex items-center gap-3">
                {resolvedSignatureUrl && (
                  <img
                    src={resolvedSignatureUrl}
                    alt="Signature"
                    className="h-9 max-w-[120px] object-contain border border-amber-200/80 rounded-md bg-white p-1"
                  />
                )}
                <div className="flex items-center gap-1.5 text-amber-800">
                  <FiEdit3 className="w-4 h-4" />
                  <span>Signature Appended (Click to update)</span>
                </div>
              </div>
            ) : (
              <>
                <FiEdit3 className="w-4 h-4" />
                <span>Append Signature</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between mt-8 pt-4 border-t border-gray-100 gap-4">
        <button
          type="button"
          onClick={onBack || (() => router.back())}
          className="flex items-center justify-center gap-2 text-sm font-medium text-black hover:text-text-dark transition-colors cursor-pointer"
        >
          <FiArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="px-5 h-11 bg-white border border-secondary text-secondary hover:bg-secondary/10 font-semibold text-sm rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg cursor-pointer whitespace-nowrap"
          >
            <span>Save As Draft</span>
            <Image
              src={ASSETS_URL.saveIcon}
              alt="Save icon"
              width={20}
              height={20}
              className="w-5 h-5 shrink-0"
            />
          </button>

          <Button
            type="button"
            variant="amber"
            size="md"
            onClick={handleSubmit}
            disabled={!allChecked || isSubmitting}
            rightIcon={<FiArrowRight className="w-4.5 h-4.5" />}
            className="px-8 h-11 text-white font-bold text-sm rounded-xl shadow-lg cursor-pointer whitespace-nowrap"
          >
            Submit
          </Button>
        </div>
      </div>

      <StatusModal
        isOpen={showConfirmSubmitModal}
        variant="submit-application-confirm"
        onClose={() => setShowConfirmSubmitModal(false)}
        onAction={handleConfirmSubmit}
      />

      <StatusModal
        isOpen={showConfirmDraftModal}
        variant="save-draft-confirm"
        onClose={() => setShowConfirmDraftModal(false)}
        onAction={handleConfirmSaveDraft}
      />

      <StatusModal
        isOpen={showSavingDraftModal}
        variant="saving-draft"
      />

      <StatusModal
        isOpen={showSubmittingModal}
        variant="submitting-application"
      />

      <StatusModal
        isOpen={showDraftModal}
        variant="draft-saved"
        onClose={() => setShowDraftModal(false)}
        onAction={() => router.push("/dashboard")}
      />

      <StatusModal
        isOpen={showSubmitModal}
        variant="application-submitted"
        onClose={() => setShowSubmitModal(false)}
        onAction={() => router.push("/dashboard?status=submitted")}
      />

      <UploadSignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => setIsSignatureModalOpen(false)}
        onUploadSuccess={(sig) => {
          setSignatureAppended(true);
          if (sig?.url) {
            setAppendedSignatureUrl(sig.url);
          }
          setIsSignatureModalOpen(false);
        }}
      />
    </motion.div>
  );
};
