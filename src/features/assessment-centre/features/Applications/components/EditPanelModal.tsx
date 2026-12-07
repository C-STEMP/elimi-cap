"use client";

import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FiX, FiTrash2, FiAlertTriangle } from "react-icons/fi";
import { Select } from "@/src/components/ui/select";
import { useToast } from "@/src/components/ui/toast";
import {
  useGetCentreAssessors,
  useGetCentrePanelDetail,
  usePatchCentrePanel,
} from "@/src/features/shared/centre/hooks";
import type { CentrePanel } from "@/src/features/shared/centre/api";
import type { PanelRowData } from "../utils/appViewHelpers";

interface EditPanelModalProps {
  isOpen: boolean;
  panel: PanelRowData | null;
  onClose: () => void;
  onSuccess?: () => void;
}

interface EditPanelFormProps {
  panel: PanelRowData;
  panelDetail?: CentrePanel;
  onClose: () => void;
  onSuccess?: () => void;
}

const EditPanelForm: React.FC<EditPanelFormProps> = ({
  panel,
  panelDetail,
  onClose,
  onSuccess,
}) => {
  const { toast } = useToast();
  const patchPanelMutation = usePatchCentrePanel();

  const { data: centreAssessors = [], isLoading: isLoadingAssessors } =
    useGetCentreAssessors({ status: "approved" });
  const { data: ivQualifiedAssessors = [] } = useGetCentreAssessors({
    status: "approved",
    qualification: "IV",
  });

  const sourcePanel = panelDetail || (panel.rawPanel as CentrePanel | undefined);
  const initialMembers = useMemo(
    () => sourcePanel?.members ?? [],
    [sourcePanel?.members],
  );
  const initialLead =
    sourcePanel?.leadAssessorId ||
    initialMembers.find((m) => m.isLead)?.assessorId ||
    "";
  const initialRegularMembers = initialMembers
    .filter((m) => !m.isLead && !m.isObserver)
    .map((m) => m.assessorId);
  const initialMember = initialRegularMembers[0] || "";
  const initialSecondMember = initialRegularMembers[1] || "";
  const initialIv =
    sourcePanel?.observerIvAssessorId ||
    initialMembers.find((m) => m.isObserver)?.assessorId ||
    "";
  const isFourPersonPanel = Boolean(initialSecondMember);

  const [name, setName] = useState(sourcePanel?.name || panel.name || "");
  const [description, setDescription] = useState(
    sourcePanel?.description || panel.description || "",
  );
  const [leadPanelistId, setLeadPanelistId] = useState(initialLead);
  const [panelMemberId, setPanelMemberId] = useState(initialMember);
  const [secondPanelMemberId, setSecondPanelMemberId] =
    useState(initialSecondMember);
  const [internalVerifierId, setInternalVerifierId] = useState(initialIv);

  const assessorOptions = useMemo(() => {
    const map = new Map<
      string,
      { label: string; value: string; qualifications: string[] }
    >();

    for (const a of centreAssessors) {
      const rec = a as unknown as {
        id?: string;
        assessorId?: string;
        userId?: string;
        name?: string;
        qualifications?: unknown;
        assessor?: { qualifications?: unknown };
        assessorSnapshot?: { qualifications?: unknown };
      };
      const value = rec.id || rec.assessorId || rec.userId || "";
      if (!value) continue;
      const rawQuals =
        rec.qualifications ||
        rec.assessor?.qualifications ||
        rec.assessorSnapshot?.qualifications ||
        [];
      const qualifications = (Array.isArray(rawQuals) ? rawQuals : [rawQuals]).map(
        (q) => String(q),
      );
      map.set(value, {
        label: rec.name || "Assessor",
        value,
        qualifications,
      });
    }

    // Ensure currently assigned panel members remain selectable even if their roster entry is pending
    for (const m of initialMembers) {
      if (m.assessorId && !map.has(m.assessorId)) {
        map.set(m.assessorId, {
          label: m.name || "Assigned Assessor",
          value: m.assessorId,
          qualifications: m.isObserver ? ["IV"] : [],
        });
      }
    }

    return Array.from(map.values());
  }, [centreAssessors, initialMembers]);

  const selectedIvAssessor = useMemo(
    () => assessorOptions.find((a) => a.value === internalVerifierId),
    [assessorOptions, internalVerifierId],
  );

  const isSelectedIvQualified = useMemo(() => {
    if (!selectedIvAssessor) return true;
    const inIvEndpoint = ivQualifiedAssessors.some((a) => {
      const rec = a as unknown as {
        id?: string;
        assessorId?: string;
        userId?: string;
      };
      return (rec.id || rec.assessorId || rec.userId) === selectedIvAssessor.value;
    });
    return (
      inIvEndpoint ||
      selectedIvAssessor.qualifications.some((q) => {
        const norm = q.toUpperCase();
        return norm === "IV" || norm === "IQM";
      })
    );
  }, [selectedIvAssessor, ivQualifiedAssessors]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast({
        type: "error",
        title: "Title Required",
        description: "Please provide a panel title.",
      });
      return;
    }
    if (
      !leadPanelistId ||
      !panelMemberId ||
      !internalVerifierId ||
      (isFourPersonPanel && !secondPanelMemberId)
    ) {
      toast({
        type: "error",
        title: "All Panelists Required",
        description:
          "Please select all required panel members and an Internal Verifier before saving.",
      });
      return;
    }

    const votingAssessorIds = isFourPersonPanel
      ? [leadPanelistId, panelMemberId, secondPanelMemberId]
      : [leadPanelistId, panelMemberId, internalVerifierId];

    if (new Set(votingAssessorIds).size < 3) {
      toast({
        type: "error",
        title: "Distinct Assessors Required",
        description: "All 3 voting panel members must be distinct assessors.",
      });
      return;
    }

    try {
      await patchPanelMutation.mutateAsync({
        id: panel.id,
        payload: {
          name: name.trim(),
          description: description.trim() || null,
          assessorIds: votingAssessorIds,
          leadAssessorId: leadPanelistId,
          observerIvAssessorId: internalVerifierId,
        },
      });
      onSuccess?.();
      onClose();
    } catch {
      // handled by mutation toast
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-gray-800">Panel Title</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Carpentry Panel 1"
          className="w-full h-11 px-4 rounded-xl border border-gray-200 text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#A31D38]/20 focus:border-[#A31D38] transition-all bg-white"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-gray-800">
          Description (Optional)
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Brief description of this panel"
          className="w-full h-11 px-4 rounded-xl border border-gray-200 text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#A31D38]/20 focus:border-[#A31D38] transition-all bg-white"
        />
      </div>

      <div className="flex flex-col gap-3 pt-1">
        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
          Panel Members
        </span>

        {/* Lead Panelist */}
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Select
              label="Lead Panelist"
              placeholder={isLoadingAssessors ? "Loading..." : "Select Lead Panelist"}
              value={leadPanelistId}
              onChange={(e) => setLeadPanelistId(e.target.value)}
              options={assessorOptions
                .filter(
                  (a) =>
                    a.value !== panelMemberId &&
                    a.value !== secondPanelMemberId &&
                    (isFourPersonPanel || a.value !== internalVerifierId),
                )
                .map((a) => ({ label: a.label, value: a.value }))}
            />
          </div>
          {leadPanelistId && (
            <button
              type="button"
              onClick={() => setLeadPanelistId("")}
              title="Remove Lead Panelist"
              aria-label="Remove Lead Panelist"
              className="h-11 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#A31D38] flex items-center justify-center gap-1 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <FiTrash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Remove</span>
            </button>
          )}
        </div>

        {/* Panel Member */}
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Select
              label={isFourPersonPanel ? "Panel Member 1" : "Panel Member"}
              placeholder={isLoadingAssessors ? "Loading..." : "Select Panel Member"}
              value={panelMemberId}
              onChange={(e) => setPanelMemberId(e.target.value)}
              options={assessorOptions
                .filter(
                  (a) =>
                    a.value !== leadPanelistId &&
                    a.value !== secondPanelMemberId &&
                    (isFourPersonPanel || a.value !== internalVerifierId),
                )
                .map((a) => ({ label: a.label, value: a.value }))}
            />
          </div>
          {panelMemberId && (
            <button
              type="button"
              onClick={() => setPanelMemberId("")}
              title="Remove Panel Member"
              aria-label="Remove Panel Member"
              className="h-11 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#A31D38] flex items-center justify-center gap-1 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <FiTrash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Remove</span>
            </button>
          )}
        </div>

        {/* Second Panel Member (shown for 4-person panels with distinct IV observer) */}
        {isFourPersonPanel && (
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Select
                label="Panel Member 2"
                placeholder={isLoadingAssessors ? "Loading..." : "Select Panel Member 2"}
                value={secondPanelMemberId}
                onChange={(e) => setSecondPanelMemberId(e.target.value)}
                options={assessorOptions
                  .filter(
                    (a) =>
                      a.value !== leadPanelistId && a.value !== panelMemberId,
                  )
                  .map((a) => ({ label: a.label, value: a.value }))}
              />
            </div>
            {secondPanelMemberId && (
              <button
                type="button"
                onClick={() => setSecondPanelMemberId("")}
                title="Remove Panel Member 2"
                aria-label="Remove Panel Member 2"
                className="h-11 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#A31D38] flex items-center justify-center gap-1 text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                <FiTrash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Remove</span>
              </button>
            )}
          </div>
        )}

        {/* Internal Verifier */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Select
                label="Internal Verifier"
                placeholder={
                  isLoadingAssessors ? "Loading..." : "Select Internal Verifier"
                }
                value={internalVerifierId}
                onChange={(e) => setInternalVerifierId(e.target.value)}
                options={assessorOptions
                  .filter((a) =>
                    isFourPersonPanel
                      ? true
                      : a.value !== leadPanelistId && a.value !== panelMemberId,
                  )
                  .map((a) => ({ label: a.label, value: a.value }))}
              />
            </div>
            {internalVerifierId && (
              <button
                type="button"
                onClick={() => setInternalVerifierId("")}
                title="Remove Internal Verifier"
                aria-label="Remove Internal Verifier"
                className="h-11 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#A31D38] flex items-center justify-center gap-1 text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                <FiTrash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Remove</span>
              </button>
            )}
          </div>

          {!isSelectedIvQualified && selectedIvAssessor && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-800">
              <FiAlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600" />
              <span>
                <strong>{selectedIvAssessor.label}</strong> does not currently
                hold an IV qualification. Saving may be rejected if IV
                certification is required.
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 mt-4 pt-3 border-t border-gray-100">
        <button
          type="button"
          onClick={onClose}
          disabled={patchPanelMutation.isPending}
          className="px-5 h-11 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold text-xs sm:text-sm cursor-pointer transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={patchPanelMutation.isPending}
          className="px-6 h-11 bg-[#F59E0B] hover:bg-[#D97706] active:scale-[0.99] text-white font-bold text-xs sm:text-sm rounded-xl transition-all cursor-pointer shadow-md shadow-amber-500/20 disabled:opacity-50"
        >
          {patchPanelMutation.isPending ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </form>
  );
};

export const EditPanelModal: React.FC<EditPanelModalProps> = ({
  isOpen,
  panel,
  onClose,
  onSuccess,
}) => {
  const { data: panelDetail } = useGetCentrePanelDetail(
    isOpen && panel?.id ? panel.id : "",
  );

  if (!isOpen || !panel) return null;

  const formKey = `${panel.id}-${panelDetail?.updatedAt || panelDetail?.members?.map((m) => m.assessorId).join(",") || "initial"}`;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="bg-white rounded-[28px] p-6 sm:p-8 max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl relative border border-gray-100"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 bg-[#FCE8EC] hover:bg-[#FAD1D8] rounded-xl flex items-center justify-center text-[#A31D38] cursor-pointer absolute top-6 right-6 transition-colors select-none"
          >
            <FiX className="w-5 h-5 stroke-[2.5]" />
          </button>

          <div className="mb-6 pr-10">
            <h3 className="text-xl sm:text-2xl font-black text-black tracking-tight">
              Edit Panel
            </h3>
            <p className="text-gray-500 text-xs sm:text-sm font-normal mt-1">
              Update panel details or replace/remove panel members.
            </p>
          </div>

          <EditPanelForm
            key={formKey}
            panel={panel}
            panelDetail={panelDetail}
            onClose={onClose}
            onSuccess={onSuccess}
          />
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
