"use client";

import React, { useState } from "react";
import { FiCheck, FiArrowLeft, FiArrowRight, FiEdit3 } from "react-icons/fi";
import { motion } from "framer-motion";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/src/components/ui/button";
import { InfoIcon } from "@/src/components/ui/info-icon";
import { StatusModal } from "@/components/status-modal";
import { useToast } from "@/src/components/ui/toast";
import { ASSETS_URL } from "@/assets";
import { useCandidateProfileSignature } from "@/src/features/shared/onboarding/hooks";
import { useResolveAssets } from "@/src/features/shared/storage/hooks";
import { UploadSignatureModal } from "@/src/features/candidate/features/Application/components/UploadSignatureModal";

interface Step4Props {
  onSubmit: (data?: any) => void;
  onBack: () => void;
  initialData?: any;
}

export const Step4Declaration: React.FC<Step4Props> = ({
  onSubmit,
  onBack,
  initialData,
}) => {
  const router = useRouter();
  const { toast } = useToast();
  const [showConfirmDraftModal, setShowConfirmDraftModal] = useState(false);
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [showErrorAlert, setShowErrorAlert] = useState(false);

  const { data: profileSignature } = useCandidateProfileSignature(true);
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

  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>(
    initialData?.declarations || {
      1: false,
      2: false,
      3: false,
      4: false,
    },
  );

  const toggleCheck = (id: number) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
    if (showErrorAlert) {
      setShowErrorAlert(false);
    }
  };

  const allChecked =
    checkedItems[1] && checkedItems[2] && checkedItems[3] && checkedItems[4];

  const handleSubmitForm = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!allChecked) {
      setShowErrorAlert(true);
      toast({
        type: "error",
        title: "Declaration Required",
        description:
          "Please confirm all declarations before submitting your self-assessment.",
      });
      return;
    }
    onSubmit({
      declarations: checkedItems,
      allConfirmed: true,
      confirmedAt: new Date().toISOString(),
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="w-full flex flex-col gap-6 select-text max-w-2xl mx-auto pb-12"
    >
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl xl:text-[26px] font-extrabold tracking-tight text-primary">
          Step 4 of 4: Candidate Declaration
        </h1>
        <p className="text-neutral-secondary text-xs sm:text-sm font-normal mt-1">
          Please confirm the information below before submitting your
          self-assessment.
        </p>

        <h2 className="text-xl xl:text-2xl font-bold tracking-tight text-neutral-primary mt-4 flex items-center gap-1.5">
          Declaration <InfoIcon sectionName="Declaration" />
        </h2>
      </div>

      <form onSubmit={handleSubmitForm} className="flex flex-col gap-4">
        <label
          onClick={() => toggleCheck(1)}
          className="flex items-start gap-3 cursor-pointer group select-none"
        >
          <div
            className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center transition-all shrink-0 ${
              checkedItems[1]
                ? "bg-primary border-primary text-white"
                : showErrorAlert
                  ? "bg-white border-red-500"
                  : "bg-white border-gray-300 group-hover:border-gray-400"
            }`}
          >
            {checkedItems[1] && <FiCheck className="w-3.5 h-3.5 stroke-3" />}
          </div>
          <span className="text-sm xl:text-base text-neutral-primary font-medium leading-6">
            I confirm that the information provided in this self-assessment is
            true and based on my own knowledge, skills, and work experience.{" "}
            <span className="text-primary-solid ml-0.5">*</span>
          </span>
        </label>

        <label
          onClick={() => toggleCheck(2)}
          className="flex items-start gap-3 cursor-pointer group select-none"
        >
          <div
            className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center transition-all shrink-0 ${
              checkedItems[2]
                ? "bg-primary border-primary text-white"
                : showErrorAlert
                  ? "bg-white border-red-500"
                  : "bg-white border-gray-300 group-hover:border-gray-400"
            }`}
          >
            {checkedItems[2] && <FiCheck className="w-3.5 h-3.5 stroke-3" />}
          </div>
          <span className="text-sm xl:text-base text-neutral-primary font-medium leading-6">
            I understand that this self-assessment will be reviewed as part of
            my RPL application.{" "}
            <span className="text-primary-solid ml-0.5">*</span>
          </span>
        </label>

        <label
          onClick={() => toggleCheck(3)}
          className="flex items-start gap-3 cursor-pointer group select-none"
        >
          <div
            className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center transition-all shrink-0 ${
              checkedItems[3]
                ? "bg-primary border-primary text-white"
                : showErrorAlert
                  ? "bg-white border-red-500"
                  : "bg-white border-gray-300 group-hover:border-gray-400"
            }`}
          >
            {checkedItems[3] && <FiCheck className="w-3.5 h-3.5 stroke-3" />}
          </div>
          <span className="text-sm xl:text-base text-neutral-primary font-medium leading-6">
            I understand that additional evidence may be requested during the
            assessment process.{" "}
            <span className="text-primary-solid ml-0.5">*</span>
          </span>
        </label>

        <label
          onClick={() => toggleCheck(4)}
          className="flex items-start gap-3 cursor-pointer group select-none"
        >
          <div
            className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center transition-all shrink-0 ${
              checkedItems[4]
                ? "bg-primary border-primary text-white"
                : showErrorAlert
                  ? "bg-white border-red-500"
                  : "bg-white border-gray-300 group-hover:border-gray-400"
            }`}
          >
            {checkedItems[4] && <FiCheck className="w-3.5 h-3.5 stroke-3" />}
          </div>
          <span className="text-sm xl:text-base text-neutral-primary font-medium leading-6">
            I agree to the ELIMI{" "}
            <a
              href="/terms-of-service"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-primary font-bold underline cursor-pointer"
            >
              Terms &amp; Conditions
            </a>{" "}
            and{" "}
            <a
              href="/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-primary font-bold underline cursor-pointer"
            >
              Privacy Policy
            </a>
            . <span className="text-primary-solid ml-0.5">*</span>
          </span>
        </label>

        {showErrorAlert && !allChecked && (
          <span className="text-red-500 text-xs font-normal mt-1">
            Please check all declaration boxes to complete submission.
          </span>
        )}

        {/* Append Signature */}
        <div className="flex flex-col gap-2 mt-2">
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

        <div className="flex items-center justify-between mt-8 pt-4 border-t border-gray-100 gap-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 text-neutral-secondary hover:text-neutral-primary font-semibold text-sm transition-colors cursor-pointer select-none focus:outline-none"
          >
            <FiArrowLeft className="w-4 h-4" />
            Back
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowConfirmDraftModal(true)}
              className="px-5 h-11 bg-white border border-secondary text-secondary hover:bg-secondary/10 font-semibold text-sm rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg cursor-pointer whitespace-nowrap"
            >
              <span>Save As Draft</span>
              <Image
                src={ASSETS_URL.saveIcon}
                alt="Save icon"
                width={20}
                height={20}
                className="w-5 h-5 shrink-0"
                style={{ width: "auto", height: "auto" }}
              />
            </button>

            <Button
              type="submit"
              variant="amber"
              size="md"
              rightIcon={<FiArrowRight className="w-4.5 h-4.5" />}
              className="px-8 h-11 text-white font-bold text-sm rounded-xl shadow-lg cursor-pointer whitespace-nowrap"
            >
              Submit
            </Button>
          </div>
        </div>
      </form>

      <StatusModal
        isOpen={showConfirmDraftModal}
        variant="save-draft-confirm"
        onClose={() => setShowConfirmDraftModal(false)}
        onAction={() => {
          setShowConfirmDraftModal(false);
          setShowDraftModal(true);
        }}
      />

      <StatusModal
        isOpen={showDraftModal}
        variant="draft-saved"
        onClose={() => setShowDraftModal(false)}
        onAction={() => router.push("/dashboard")}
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
