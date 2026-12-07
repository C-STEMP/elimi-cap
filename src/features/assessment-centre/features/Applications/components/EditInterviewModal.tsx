"use client";

import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FiX } from "react-icons/fi";
import { Select } from "@/src/components/ui/select";
import { useToast } from "@/src/components/ui/toast";
import {
  useGetCentreInterviewDetail,
  useGetCentrePanels,
  useGetCentreProfile,
  usePatchCentreInterview,
} from "@/src/features/shared/centre/hooks";
import type {
  CentreInterview,
  CentrePanel,
  CentreProfile,
} from "@/src/features/shared/centre/api";
import { useCountryStateCity } from "@/src/lib/hooks/useCountryStateCity";
import { CreatePanelAddressFields } from "./CreatePanelAddressFields";
import { ConfirmCreatePanelModal } from "./ConfirmCreatePanelModal";
import type { InterviewRowData } from "./ViewInterviewDetailModal";

interface EditInterviewModalProps {
  isOpen: boolean;
  interview: InterviewRowData | null;
  onClose: () => void;
  onSuccess?: (updated: CentreInterview) => void;
}

function toLocalDateInputValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function toLocalTimeInputValue(iso?: string | null): string {
  if (!iso) return "10:00";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "10:00";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

interface EditInterviewFormProps {
  interview: InterviewRowData;
  interviewDetail?: CentreInterview | null;
  centreProfile?: CentreProfile | null;
  panels: CentrePanel[];
  isLoadingPanels: boolean;
  onClose: () => void;
  onSuccess?: (updated: CentreInterview) => void;
}

const EditInterviewForm: React.FC<EditInterviewFormProps> = ({
  interview,
  interviewDetail,
  centreProfile,
  panels,
  isLoadingPanels,
  onClose,
  onSuccess,
}) => {
  const { toast } = useToast();
  const patchInterviewMutation = usePatchCentreInterview();

  const src = interviewDetail?.id === interview.id ? interviewDetail : null;
  const resolvedScheduledAt = src?.scheduledAt ?? interview.scheduledAt ?? null;
  const rawMode = (src?.mode ?? interview.mode ?? "physical").toLowerCase();
  const initialMode: "Physical" | "Online" =
    rawMode === "online" || rawMode === "virtual" ? "Online" : "Physical";
  const initialUseCentreAddress = Boolean(
    src?.useCentreAddress ?? interview.useCentreAddress ?? true,
  );
  const initialLocation = src?.location ?? interview.location ?? "";
  const centreAddress =
    centreProfile?.formattedAddress ||
    centreProfile?.address?.address ||
    centreProfile?.name ||
    "";

  const [name, setName] = useState(src?.name ?? interview.title ?? "");
  const [description] = useState(
    src?.description ?? interview.description ?? "",
  );
  const [selectedPanelId, setSelectedPanelId] = useState(
    src?.panelId ?? src?.panel?.id ?? interview.panelId ?? "",
  );
  const [date, setDate] = useState(toLocalDateInputValue(resolvedScheduledAt));
  const [time, setTime] = useState(toLocalTimeInputValue(resolvedScheduledAt));
  const [interviewMode, setInterviewMode] = useState<"Physical" | "Online">(
    initialMode,
  );
  const [sameAsCentreAddress, setSameAsCentreAddress] = useState(
    initialUseCentreAddress,
  );
  const [selectedCountry, setSelectedCountry] = useState(
    centreProfile?.address?.country || "Nigeria",
  );
  const [selectedState, setSelectedState] = useState(
    centreProfile?.address?.state || "",
  );
  const [selectedLga, setSelectedLga] = useState(
    centreProfile?.address?.lga || "",
  );
  const [streetAddress, setStreetAddress] = useState(
    initialUseCentreAddress ? centreAddress : initialLocation,
  );
  const [meetingLink, setMeetingLink] = useState(
    src?.link ?? interview.link ?? "",
  );
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const { countries, states, lgas } = useCountryStateCity(
    selectedCountry,
    selectedState,
  );

  const panelOptions = useMemo(() => {
    return panels.map((p) => {
      const memberCount = p.members?.length || p.assessorIds?.length || 0;
      return {
        label: `${p.name} (${memberCount} panelist${memberCount !== 1 ? "s" : ""})`,
        value: p.id,
      };
    });
  }, [panels]);

  const handleToggleSameAsCentreAddress = (checked: boolean) => {
    setSameAsCentreAddress(checked);
    if (checked && centreProfile) {
      setStreetAddress(centreAddress);
      if (centreProfile.address?.state) {
        setSelectedState(centreProfile.address.state);
      }
      if (centreProfile.address?.country) {
        setSelectedCountry(centreProfile.address.country);
      }
      if (centreProfile.address?.lga) {
        setSelectedLga(centreProfile.address.lga);
      }
    }
  };

  const isSubmitting = patchInterviewMutation.isPending;

  const handleTriggerUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast({
        type: "error",
        title: "Name Required",
        description: "Please provide an interview name.",
      });
      return;
    }
    if (!date) {
      toast({
        type: "error",
        title: "Date Required",
        description: "Please select an interview date.",
      });
      return;
    }
    if (!time) {
      toast({
        type: "error",
        title: "Time Required",
        description: "Please select a start time.",
      });
      return;
    }
    if (interviewMode === "Online" && !meetingLink.trim()) {
      toast({
        type: "error",
        title: "Meeting Link Required",
        description: "Please provide a valid online meeting link.",
      });
      return;
    }
    setIsConfirmOpen(true);
  };

  const handleFinalSubmit = async () => {
    try {
      const [h, m] = (time || "10:00").split(":");
      const [y, mo, day] = date.split("-").map(Number);
      const localDate = new Date(
        y,
        (mo || 1) - 1,
        day || 1,
        parseInt(h || "10", 10),
        parseInt(m || "0", 10),
        0,
      );
      const scheduledAtIso = isNaN(localDate.getTime())
        ? new Date(`${date}T${time || "10:00"}:00`).toISOString()
        : localDate.toISOString();

      const mode: "physical" | "online" =
        interviewMode === "Online" ? "online" : "physical";

      const composedCustomLocation = streetAddress.trim()
        ? [streetAddress.trim(), selectedLga, selectedState]
            .filter(Boolean)
            .join(", ")
        : "";
      const location =
        mode === "physical"
          ? sameAsCentreAddress
            ? centreProfile?.formattedAddress ||
              centreProfile?.address?.address ||
              undefined
            : composedCustomLocation || undefined
          : undefined;

      const trimmedLink = meetingLink.trim();
      const formattedLink =
        mode === "online" && trimmedLink
          ? trimmedLink.startsWith("http://") ||
            trimmedLink.startsWith("https://")
            ? trimmedLink
            : `https://${trimmedLink}`
          : undefined;

      const updated = await patchInterviewMutation.mutateAsync({
        id: interview.id,
        payload: {
          name: name.trim(),
          description: description.trim() || undefined,
          ...(selectedPanelId ? { panelId: selectedPanelId } : {}),
          scheduledAt: scheduledAtIso,
          mode,
          ...(mode === "physical"
            ? { useCentreAddress: sameAsCentreAddress, location }
            : { useCentreAddress: false, link: formattedLink }),
        },
      });

      setIsConfirmOpen(false);
      onSuccess?.(updated);
      onClose();
    } catch {
      setIsConfirmOpen(false);
    }
  };

  return (
    <>
      <AnimatePresence>
        {!isConfirmOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto py-8"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isSubmitting) onClose();
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="bg-white rounded-[28px] p-6 sm:p-8 max-w-lg w-full shadow-2xl relative border border-gray-100 my-auto text-left"
            >
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                aria-label="Close"
                className="w-9 h-9 bg-[#FCE8EC] hover:bg-[#FAD1D8] rounded-xl flex items-center justify-center text-[#A31D38] cursor-pointer absolute top-6 right-6 transition-colors select-none disabled:opacity-50"
              >
                <FiX className="w-5 h-5 stroke-[2.5]" />
              </button>

              <div className="text-center mb-6 pr-6">
                <h3 className="text-xl sm:text-2xl font-black text-black tracking-tight mb-1">
                  Update Interview
                </h3>
                <p className="text-gray-400 text-xs sm:text-sm font-normal">
                  Edit interview title, schedule, mode, and assigned panel
                </p>
              </div>

              <form onSubmit={handleTriggerUpdate} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-700">
                    Interview Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Mechanical Assessment Sitting A"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full h-11 px-3.5 rounded-xl border border-gray-200 bg-[#F9FAFB] text-sm text-gray-800 placeholder:text-gray-400 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]/30 transition-all font-medium"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-700">
                    Select Panel
                  </label>
                  <Select
                    placeholder={
                      isLoadingPanels ? "Loading Panels..." : "Select a Panel"
                    }
                    value={selectedPanelId}
                    onChange={(e) => setSelectedPanelId(e.target.value)}
                    options={panelOptions}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-gray-700">
                      Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                      className="w-full h-11 px-3.5 rounded-xl border border-gray-200 bg-[#F9FAFB] text-sm text-gray-800 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]/30 transition-all font-medium cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-gray-700">
                      Start Time <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      required
                      className="w-full h-11 px-3.5 rounded-xl border border-gray-200 bg-[#F9FAFB] text-sm text-gray-800 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]/30 transition-all font-medium cursor-pointer"
                    />
                  </div>
                </div>

                <Select
                  label="Interview Mode"
                  value={interviewMode}
                  onChange={(e) =>
                    setInterviewMode(
                      e.target.value === "Online" ? "Online" : "Physical",
                    )
                  }
                  options={["Physical", "Online"]}
                />

                <CreatePanelAddressFields
                  interviewMode={interviewMode}
                  sameAsCentreAddress={sameAsCentreAddress}
                  setSameAsCentreAddress={handleToggleSameAsCentreAddress}
                  selectedCountry={selectedCountry}
                  setSelectedCountry={setSelectedCountry}
                  selectedState={selectedState}
                  setSelectedState={setSelectedState}
                  selectedLga={selectedLga}
                  setSelectedLga={setSelectedLga}
                  streetAddress={streetAddress}
                  setStreetAddress={setStreetAddress}
                  meetingLink={meetingLink}
                  setMeetingLink={setMeetingLink}
                  countries={countries}
                  states={states}
                  lgas={lgas}
                />

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#A31D38] hover:bg-[#8B182E] active:scale-[0.99] text-white font-bold text-sm sm:text-base h-12.5 rounded-xl mt-3 cursor-pointer transition-all shadow-md shadow-red-900/20 select-none disabled:opacity-50"
                >
                  {isSubmitting ? "Updating..." : "Update Interview"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmCreatePanelModal
        isOpen={isConfirmOpen}
        isSubmitting={isSubmitting}
        title="Update Interview?"
        description="Confirm you want to save these changes to this interview record."
        confirmText="Yes, Update"
        submittingText="Updating..."
        onConfirm={handleFinalSubmit}
        onCancel={() => {
          if (!isSubmitting) setIsConfirmOpen(false);
        }}
      />
    </>
  );
};

export const EditInterviewModal: React.FC<EditInterviewModalProps> = ({
  isOpen,
  interview,
  onClose,
  onSuccess,
}) => {
  const interviewId = interview?.id || "";
  const { data: interviewDetail } = useGetCentreInterviewDetail(interviewId);
  const { data: centreProfile } = useGetCentreProfile();
  const { data: panels = [], isLoading: isLoadingPanels } = useGetCentrePanels();

  if (!isOpen || !interview) return null;

  const detailKey =
    interviewDetail?.id === interview.id
      ? `${interviewDetail.id}-${interviewDetail.updatedAt || "loaded"}`
      : interview.id;

  return (
    <EditInterviewForm
      key={detailKey}
      interview={interview}
      interviewDetail={interviewDetail}
      centreProfile={centreProfile}
      panels={panels}
      isLoadingPanels={isLoadingPanels}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
};
