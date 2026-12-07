"use client";

import React from "react";
import {
  FiPlus,
  FiUser,
  FiUsers,
  FiCheck,
  FiCheckCircle,
  FiClipboard,
  FiBriefcase,
  FiArchive,
  FiChevronRight,
} from "react-icons/fi";
import { Button } from "@/src/components/ui/button";
import {
  useGetJobPostings,
  useGetJobPostingDetail,
  useGetJobPostingApplicationDetail,
} from "@/src/features/shared/centre/hooks";

const isAllFilter = (value?: string | null) => !value || value.toLowerCase() === "all";

interface JobListingHeaderProps {
  selectedJobId: string | null;
  selectedApplicantId: string | null;
  onBackToList: () => void;
  onBackFromJob: () => void;
  onBackFromApplicant: () => void;
  onPostRequest: () => void;
  onMarkAsFilled: () => void;
  activeStatusFilter?: string;
  onSelectStatusFilter?: (status: string) => void;
}

export const JobListingHeader: React.FC<JobListingHeaderProps> = ({
  selectedJobId,
  selectedApplicantId,
  onBackToList,
  onBackFromJob,
  onBackFromApplicant,
  onPostRequest,
  onMarkAsFilled,
  activeStatusFilter,
  onSelectStatusFilter,
}) => {
  if (selectedApplicantId) {
    return (
      <ApplicantDetailHeader
        jobId={selectedJobId || ""}
        applicantId={selectedApplicantId}
        onBack={onBackFromApplicant}
        onBackToRequests={() => {
          onBackFromApplicant();
          onBackFromJob();
        }}
      />
    );
  }

  if (selectedJobId) {
    return (
      <JobDetailHeader
        jobId={selectedJobId}
        onBack={onBackFromJob}
        onMarkAsFilled={onMarkAsFilled}
      />
    );
  }

  return (
    <JobListHeader
      onPostRequest={onPostRequest}
      activeStatusFilter={activeStatusFilter}
      onSelectStatusFilter={onSelectStatusFilter}
    />
  );
};

interface ApplicantDetailHeaderProps {
  jobId: string;
  applicantId: string;
  onBack: () => void;
  onBackToRequests: () => void;
}

const ApplicantDetailHeader: React.FC<ApplicantDetailHeaderProps> = ({
  jobId,
  applicantId,
  onBack,
  onBackToRequests,
}) => {
  const { data: applicantDetail } = useGetJobPostingApplicationDetail(
    jobId,
    applicantId,
    { enabled: !!jobId && !!applicantId },
  );

  const applicantName =
    applicantDetail?.assessor?.name ||
    (applicantDetail?.assessor?.email ? applicantDetail.assessor.email.split("@")[0] : null) ||
    "Applicant";

  return (
    <div className="flex flex-col gap-1 pt-2">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-2 text-white font-bold text-2xl lg:text-3xl tracking-tight hover:opacity-90 text-left cursor-pointer"
      >
        <span className="text-xl font-bold">&lt;</span>
        <span>{applicantName}</span>
      </button>
      <div className="flex items-center gap-2 text-xs lg:text-sm text-white/90 font-normal">
        <span
          onClick={onBackToRequests}
          className="hover:underline cursor-pointer"
        >
          Requests
        </span>
        <FiChevronRight className="w-3.5 h-3.5 text-white/60 shrink-0" aria-hidden="true" />
        <span
          onClick={onBack}
          className="hover:underline cursor-pointer"
        >
          Quality Assurer
        </span>
        <FiChevronRight className="w-3.5 h-3.5 text-white/60 shrink-0" aria-hidden="true" />
        <span className="font-semibold text-white">{applicantName}</span>
      </div>
    </div>
  );
};

interface JobDetailHeaderProps {
  jobId: string;
  onBack: () => void;
  onMarkAsFilled: () => void;
}

const JobDetailHeader: React.FC<JobDetailHeaderProps> = ({
  jobId,
  onBack,
  onMarkAsFilled,
}) => {
  const { data: job } = useGetJobPostingDetail(jobId);
  const totalSlots = job?.slot || 0;
  const slotsOccupied = job?.slotsOccupied || 0;
  const availableSlots = Math.max(0, totalSlots - slotsOccupied);
  const totalApplicants = job?.applicantCount || 0;
  const isFilled = job?.status === "filled";

  return (
    <div className="flex flex-col gap-6 pt-2">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 text-white font-bold text-2xl lg:text-3xl tracking-tight hover:opacity-90 text-left cursor-pointer"
          >
            <span className="text-xl font-bold">&lt;</span>
            <span>Quality Assurer Request</span>
          </button>
          <div className="flex items-center gap-2 text-xs lg:text-sm text-white/90 font-normal">
            <span
              onClick={onBack}
              className="hover:underline cursor-pointer"
            >
              Requests
            </span>
            <FiChevronRight className="w-3.5 h-3.5 text-white/60 shrink-0" aria-hidden="true" />
            <span className="font-semibold text-white">Quality Assurer</span>
          </div>
        </div>

        {!isFilled && (
          <Button
            type="button"
            onClick={onMarkAsFilled}
            variant="amber"
            size="md"
            rightIcon={<FiCheck className="w-4.5 h-4.5" />}
            className="px-6 h-11 text-white font-bold text-sm bg-[#fbab2a] hover:bg-[#e89b1f] rounded-xl shadow-lg cursor-pointer whitespace-nowrap"
          >
            Mark As Filled
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white/10 hover:bg-white/15 backdrop-blur-xs rounded-2xl p-4 sm:p-5 flex items-center justify-between text-white border border-white/15 transition-all shadow-xs">
          <div className="flex flex-col">
            <span className="text-xs sm:text-sm lg:text-base font-medium text-white/80">
              Available Slots
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {availableSlots}
              </span>
              <span className="text-xs font-normal text-white/70">slots</span>
            </div>
          </div>
          <div className="w-9 h-9 flex items-center justify-center shrink-0">
            <FiBriefcase className="w-5 h-5 text-white/90" />
          </div>
        </div>

        <div className="bg-white/10 hover:bg-white/15 backdrop-blur-xs rounded-2xl p-4 sm:p-5 flex items-center justify-between text-white border border-white/15 transition-all shadow-xs">
          <div className="flex flex-col">
            <span className="text-xs sm:text-sm lg:text-base font-medium text-white/80">
              Total Applicants
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {totalApplicants}
              </span>
              <span className="text-xs font-normal text-white/70">
                applicants
              </span>
            </div>
          </div>
          <div className="w-9 h-9 flex items-center justify-center shrink-0">
            <FiUsers className="w-5 h-5 text-white/90" />
          </div>
        </div>

        <div className="bg-white/10 hover:bg-white/15 backdrop-blur-xs rounded-2xl p-4 sm:p-5 flex items-center justify-between text-white border border-white/15 transition-all shadow-xs">
          <div className="flex flex-col">
            <span className="text-xs sm:text-sm lg:text-base font-medium text-white/80">
              Shortlisted Applicants
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {slotsOccupied}
              </span>
              <span className="text-xs font-normal text-white/70">
                applicants
              </span>
            </div>
          </div>
          <div className="w-9 h-9 flex items-center justify-center shrink-0">
            <FiCheckCircle className="w-5 h-5 text-white/90" />
          </div>
        </div>
      </div>
    </div>
  );
};

interface JobListHeaderProps {
  onPostRequest: () => void;
  activeStatusFilter?: string;
  onSelectStatusFilter?: (status: string) => void;
}

const JobListHeader: React.FC<JobListHeaderProps> = ({
  onPostRequest,
  activeStatusFilter,
  onSelectStatusFilter,
}) => {
  const { data: jobListings = [] } = useGetJobPostings();

  const totalJobs = jobListings.length;
  const openJobs = jobListings.filter((j) => j.status === "open").length;
  const filledJobs = jobListings.filter((j) => j.status === "filled").length;
  const totalApplicants = jobListings.reduce(
    (sum, j: any) => sum + (j.applicantCount || (j.applicants?.length ?? 0)),
    0,
  );

  const cards = [
    { label: "Total Job Listing", value: totalJobs, unit: "listings", icon: <FiClipboard className="w-5 h-5 text-white/90" />, filter: "all" },
    { label: "Open Listing", value: openJobs, unit: "listings", icon: <FiBriefcase className="w-5 h-5 text-white/90" />, filter: "open" },
    { label: "Filled Listing", value: filledJobs, unit: "listings", icon: <FiCheckCircle className="w-5 h-5 text-white/90" />, filter: "filled" },
    { label: "Total Applicants", value: totalApplicants, unit: "applicants", icon: <FiUsers className="w-5 h-5 text-white/90" />, filter: null },
  ];

  return (
    <div className="flex flex-col gap-6 pt-2">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          Job Listing
        </h1>
        <Button
          type="button"
          onClick={onPostRequest}
          variant="amber"
          size="md"
          rightIcon={<FiPlus className="w-4.5 h-4.5" />}
          className="px-6 h-11 text-white font-bold text-sm bg-[#fbab2a] hover:bg-[#e89b1f] rounded-xl shadow-lg cursor-pointer whitespace-nowrap"
        >
          Post A Request
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          // The "all" card is the default selection when no filter is set.
          const isActive =
            card.filter !== null &&
            (isAllFilter(activeStatusFilter)
              ? card.filter === "all"
              : activeStatusFilter === card.filter);
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => card.filter !== null && onSelectStatusFilter?.(card.filter)}
              className={[
                "bg-white/10 backdrop-blur-xs rounded-2xl p-4 sm:p-5 flex items-center justify-between text-white border transition-all shadow-xs text-left",
                card.filter !== null ? "cursor-pointer hover:bg-white/15 active:scale-[0.98]" : "cursor-default",
                isActive
                  ? "ring-2 ring-white/60 bg-white/20 border-white/40"
                  : "border-white/15",
              ].join(" ")}
            >
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm lg:text-base font-medium text-white/80">
                  {card.label}
                </span>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                    {card.value}
                  </span>
                  <span className="text-xs font-normal text-white/70">
                    {card.unit}
                  </span>
                </div>
              </div>
              <div className="w-9 h-9 flex items-center justify-center shrink-0">
                {card.icon}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
