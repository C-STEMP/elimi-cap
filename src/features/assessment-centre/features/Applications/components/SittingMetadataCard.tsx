"use client";

import React from "react";
import { FiEdit2, FiMapPin, FiPlus, FiVideo } from "react-icons/fi";
import { Select } from "@/src/components/ui/select";
import { type InterviewRowData } from "./ViewInterviewDetailModal";

interface Props {
  interview: InterviewRowData;
  interviewDetail: any;
  centreProfile: any;
  onEdit?: () => void;
  candidateToAddId?: string;
  onCandidateToAddChange?: (id: string) => void;
  canAddCandidates?: boolean;
  eligibleToAddOptions?: { label: string; value: string }[];
  onAddCandidate?: () => void;
  isAddingCandidate?: boolean;
}

export const SittingMetadataCard: React.FC<Props> = ({
  interview,
  interviewDetail,
  centreProfile,
  onEdit,
  candidateToAddId = "",
  onCandidateToAddChange,
  canAddCandidates = true,
  eligibleToAddOptions = [],
  onAddCandidate,
  isAddingCandidate = false,
}) => {
  const isOnline =
    (interviewDetail?.mode || interview.mode).toLowerCase() === "online";

  const sched = interviewDetail?.scheduledAt || interview.scheduledAt;
  const dateFormatted = sched
    ? (() => {
        const d = new Date(sched);
        return `${d.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })} - ${d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
      })()
    : "—";

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-100 shadow-2xs flex flex-col gap-5">
      {onEdit && (
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-4">
          <h2 className="text-base sm:text-lg font-bold text-black tracking-tight">
            Interview Details
          </h2>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FCE8EC] hover:bg-[#FAD1D8] text-[#A31D38] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <FiEdit2 className="w-3.5 h-3.5" />
            <span>Edit Interview</span>
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-8">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold text-gray-400 tracking-wider uppercase">Title</span>
          <span className="text-sm sm:text-base font-bold text-gray-950">
            {interviewDetail?.name || interview.title || "Interview Sitting"}
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold text-gray-400 tracking-wider uppercase">Interview Mode</span>
          <span className="text-sm sm:text-base font-bold text-gray-950 flex items-center gap-1.5">
            {isOnline ? (
              <>
                <FiVideo className="w-4 h-4 text-[#A31D38]" />
                <span>Online</span>
              </>
            ) : (
              <>
                <FiMapPin className="w-4 h-4 text-emerald-600" />
                <span>Physical</span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold text-gray-400 tracking-wider uppercase">Interview Date &amp; Time</span>
          <span className="text-sm sm:text-base font-bold text-gray-950">{dateFormatted}</span>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold text-gray-400 tracking-wider uppercase">Country</span>
          <span className="text-sm sm:text-base font-bold text-gray-950">
            {centreProfile?.address?.country || "—"}
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold text-gray-400 tracking-wider uppercase">State</span>
          <span className="text-sm sm:text-base font-bold text-gray-950">
            {centreProfile?.address?.state || "—"}
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold text-gray-400 tracking-wider uppercase">
            {isOnline ? "Meeting Link" : "Street Address"}
          </span>
          {isOnline ? (
            <a
              href={interviewDetail?.link || interview.link || "#"}
              target="_blank"
              rel="noreferrer"
              className="text-sm sm:text-base font-bold text-[#A31D38] hover:underline truncate"
            >
              {interviewDetail?.link || interview.link || "—"}
            </a>
          ) : (
            <span className="text-sm sm:text-base font-bold text-gray-950 truncate">
              {interviewDetail?.location ||
                interview.location ||
                centreProfile?.formattedAddress ||
                centreProfile?.address?.address ||
                "—"}
            </span>
          )}
        </div>
      </div>

      {onCandidateToAddChange && onAddCandidate && (
        <div className="pt-4 border-t border-gray-100 flex flex-col gap-2">
          <div className="flex items-center gap-2 w-full sm:max-w-md">
            <div className="flex-1">
              <Select
                placeholder={
                  !canAddCandidates
                    ? "Assign a panel and date/time first..."
                    : eligibleToAddOptions.length > 0
                      ? "Add eligible RPL candidate to this interview..."
                      : "No eligible unscheduled RPL candidates"
                }
                disabled={!canAddCandidates || eligibleToAddOptions.length === 0}
                value={candidateToAddId}
                onChange={(e) => onCandidateToAddChange(e.target.value)}
                options={eligibleToAddOptions}
              />
            </div>
            <button
              type="button"
              onClick={onAddCandidate}
              disabled={!canAddCandidates || !candidateToAddId || isAddingCandidate}
              className="h-11 px-4 bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer transition-all shrink-0"
            >
              <FiPlus className="w-4 h-4 stroke-[2.5]" />
              <span>{isAddingCandidate ? "Adding..." : "Add Candidate"}</span>
            </button>
          </div>
          {!canAddCandidates && (
            <p className="text-xs text-amber-700">
              Assign a panel and interview date/time via Edit Interview before adding candidates.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
