"use client";

import React, { useMemo } from "react";
import type { ApplicationStage } from "../api/types";

interface RplProgressStepConfig {
  key: string;
  aliases: string[];
  label: string;
}

const RPL_PROGRESS_STEPS: readonly RplProgressStepConfig[] = [
  {
    key: "folder_arrangement",
    aliases: ["folder_arrangement", "evidence_vault", "evidence"],
    label: "Folder Arrangement",
  },
  {
    key: "interview",
    aliases: ["interview", "direct_observation", "observation"],
    label: "Interview",
  },
  {
    key: "internal_verification",
    aliases: ["internal_verification"],
    label: "IQA",
  },
  {
    key: "external_verification",
    aliases: ["external_verification"],
    label: "Awarding Body",
  },
  {
    key: "certification",
    aliases: ["certification"],
    label: "Certification",
  },
];

interface RplAssessmentProgressCardProps {
  stages?: ApplicationStage[] | null;
  currentStageKey?: string | null;
  applicationStatus?: string | null;
  className?: string;
}

function normalizeStepStatus(
  rawStatus?: string | null,
): "successful" | "rejected" | "active" | "not_started" {
  const s = (rawStatus || "").toLowerCase();
  if (
    s === "successful" ||
    s === "completed" ||
    s === "approved" ||
    s === "certified"
  ) {
    return "successful";
  }
  if (s === "rejected" || s === "unsuccessful") {
    return "rejected";
  }
  if (
    s === "in_progress" ||
    s === "under_review" ||
    s === "scheduled" ||
    s === "attention_required" ||
    s === "awaiting_payment" ||
    s === "pending"
  ) {
    return "active";
  }
  return "not_started";
}

export const RplAssessmentProgressCard: React.FC<
  RplAssessmentProgressCardProps
> = ({ stages, currentStageKey, applicationStatus, className = "" }) => {
  const { steps, progressPercent } = useMemo(() => {
    const isCertified =
      (applicationStatus || "").toLowerCase() === "certified";
    const normalizedCurrentKey = (currentStageKey || "").toLowerCase();
    const currentIdx = RPL_PROGRESS_STEPS.findIndex((step) =>
      step.aliases.includes(normalizedCurrentKey),
    );

    const computed = RPL_PROGRESS_STEPS.map((step, idx) => {
      if (isCertified) {
        return { ...step, status: "successful" as const };
      }
      const matched = stages?.find((s) =>
        step.aliases.includes((s.stageKey || "").toLowerCase()),
      );
      let status = normalizeStepStatus(matched?.status);

      // Fall back to currentStageKey ordering when stage records haven't loaded yet
      if (status === "not_started" && currentIdx !== -1) {
        if (idx < currentIdx) status = "successful";
        else if (idx === currentIdx) status = "active";
      }

      return { ...step, status };
    });

    const completedCount = computed.filter(
      (s) => s.status === "successful",
    ).length;
    const rawPercent =
      computed.length > 1
        ? (completedCount / (computed.length - 1)) * 100
        : 0;

    return {
      steps: computed,
      progressPercent: Math.min(100, Math.max(0, rawPercent)),
    };
  }, [stages, currentStageKey, applicationStatus]);

  return (
    <div
      className={`bg-white rounded-2xl p-4 sm:p-6 shadow-2xs border border-gray-100 flex flex-col gap-6 ${className}`}
    >
      <h3 className="text-base sm:text-lg font-extrabold text-neutral-primary tracking-tight">
        Assessment Progress
      </h3>

      <div className="relative flex items-start justify-between w-full px-1 sm:px-6">
        <div className="absolute left-8 right-8 top-3.5 h-[1.5px] bg-gray-200 z-0 overflow-hidden">
          <div
            className="h-full bg-[#10b981] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {steps.map((step) => {
          const isComplete = step.status === "successful";
          const isRejected = step.status === "rejected";
          const isActive = step.status === "active";

          return (
            <div
              key={step.key}
              className="flex flex-col items-center gap-2.5 z-10 flex-1 min-w-0 px-0.5"
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all shrink-0 ${
                  isComplete
                    ? "bg-[#10b981] shadow-xs"
                    : isRejected
                      ? "bg-red-500 shadow-xs"
                      : isActive
                        ? "bg-[#fbab2a] shadow-xs"
                        : "border border-gray-300 bg-white"
                }`}
              >
                {(isComplete || isRejected || isActive) && (
                  <div className="w-2.5 h-2.5 rounded-full bg-white" />
                )}
              </div>
              <span
                className={`w-full text-[9px] sm:text-xs text-center leading-tight wrap-break-word ${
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
  );
};
