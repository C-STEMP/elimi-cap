"use client";

import React from "react";
import {
  FiFlag,
  FiClipboard,
  FiSlash,
  FiCheckCircle,
  FiClock,
  FiActivity,
  FiAward,
  FiShield,
  FiChevronRight,
} from "react-icons/fi";
import { Button } from "@/src/components/ui/button";
import { StaffStatusModalMode } from "@/features/assessment-centre/features/Staff/components/StaffStatusModal";
import {
  useGetCentreAssessors,
  useGetRetainedRequests,
  useGetCentreAssessorsSummary,
  useGetCentreAssessorDetail,
} from "@/src/features/shared/centre/hooks";

import { useAppSelector } from "@/src/store/hooks";
import { canDeactivateAssessor } from "@/features/assessment-centre/utils/rbac";

const isAllFilter = (value?: string | null) => !value || value.toLowerCase() === "all";

interface AssessorsHeaderProps {
  selectedAssessorId: string | null;
  onBackToList: () => void;
  onDeactivate: (mode: StaffStatusModalMode) => void;
  userRole?: string;
  activeStatusFilter?: string;
  onSelectStatusFilter?: (status: string) => void;
}

export const AssessorsHeader: React.FC<AssessorsHeaderProps> = ({
  selectedAssessorId,
  onBackToList,
  onDeactivate,
  userRole,
  activeStatusFilter,
  onSelectStatusFilter,
}) => {
  if (selectedAssessorId) {
    return (
      <AssessorDetailHeader
        assessorId={selectedAssessorId}
        onBack={onBackToList}
        onDeactivate={onDeactivate}
        userRole={userRole}
      />
    );
  }

  return (
    <AssessorsListHeader
      activeStatusFilter={activeStatusFilter}
      onSelectStatusFilter={onSelectStatusFilter}
    />
  );
};

interface AssessorDetailHeaderProps {
  assessorId: string;
  onBack: () => void;
  onDeactivate: (mode: StaffStatusModalMode) => void;
  userRole?: string;
}

const AssessorDetailHeader: React.FC<AssessorDetailHeaderProps> = ({
  assessorId,
  onBack,
  onDeactivate,
  userRole,
}) => {
  const { data: assessorDetail } = useGetCentreAssessorDetail(assessorId);
  const user = useAppSelector((state) => state.auth.user);
  const canDeactivate = canDeactivateAssessor(userRole || user?.role);

  const assessorName =
    assessorDetail?.name ||
    (assessorDetail?.email ? assessorDetail.email.split("@")[0] : null) ||
    "Quality Assurer";

  const assessorStatus = assessorDetail?.status
    ? assessorDetail.status === "revoked" || assessorDetail.status === "pending"
      ? "Inactive"
      : "Active"
    : "Active";

  const assignedCount = assessorDetail?.workload?.assigned ?? 0;
  const ongoingCount = assessorDetail?.workload?.ongoing ?? 0;
  const completedCount = assessorDetail?.workload?.completed ?? 0;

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
            <span>{assessorName}</span>
          </button>
          <div className="flex items-center gap-2 text-xs lg:text-sm text-white/90 font-normal">
            <span
              onClick={onBack}
              className="hover:underline cursor-pointer"
            >
              Quality Assurers
            </span>
            <FiChevronRight className="w-3.5 h-3.5 text-white/60 shrink-0" aria-hidden="true" />
            <span className="font-semibold text-white">
              {assessorName}
            </span>
          </div>
        </div>

        {canDeactivate ? (
          assessorStatus === "Inactive" ? (
            <Button
              type="button"
              onClick={() => onDeactivate("confirm-activate")}
              variant="amber"
              size="md"
              className="px-6 h-11 text-white font-bold text-sm bg-[#fbab2a] hover:bg-[#e89b1f] rounded-xl shadow-lg cursor-pointer whitespace-nowrap"
            >
              Activate
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => onDeactivate("confirm-deactivate")}
              variant="amber"
              size="md"
              rightIcon={<FiSlash className="w-4 h-4" />}
              className="px-6 h-11 text-white font-bold text-sm bg-[#fbab2a] hover:bg-[#e89b1f] rounded-xl shadow-lg cursor-pointer whitespace-nowrap"
            >
              Deactivate
            </Button>
          )
        ) : null}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 bg-white/10 hover:bg-white/15 backdrop-blur-xs rounded-2xl p-4 sm:p-5 flex items-center justify-between text-white border border-white/15 transition-all shadow-xs">
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-xs sm:text-sm lg:text-base font-medium text-white/80 leading-snug lg:truncate">
              Assigned Candidates
            </span>
            <div className="flex flex-wrap items-baseline gap-x-1.5 mt-1">
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {assignedCount}
              </span>
              <span className="text-xs lg:text-sm font-normal text-white/80">
                applications
              </span>
            </div>
          </div>
          <div className="w-9 h-9 flex items-center justify-center shrink-0 ml-2">
            <FiClipboard className="w-5 h-5 text-white/90" />
          </div>
        </div>

        <div className="bg-white/10 hover:bg-white/15 backdrop-blur-xs rounded-2xl p-4 sm:p-5 flex items-center justify-between text-white border border-white/15 transition-all shadow-xs">
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-xs sm:text-sm lg:text-base font-medium text-white/80 leading-snug lg:truncate">
              Ongoing
            </span>
            <div className="flex flex-wrap items-baseline gap-x-1.5 mt-1">
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {ongoingCount}
              </span>
              <span className="text-xs lg:text-sm font-normal text-white/80">
                applications
              </span>
            </div>
          </div>
          <div className="w-9 h-9 flex items-center justify-center shrink-0 ml-2">
            <FiActivity className="w-5 h-5 text-white/90" />
          </div>
        </div>

        <div className="bg-white/10 hover:bg-white/15 backdrop-blur-xs rounded-2xl p-4 sm:p-5 flex items-center justify-between text-white border border-white/15 transition-all shadow-xs">
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-xs sm:text-sm lg:text-base font-medium text-white/80 leading-snug lg:truncate">
              Completed
            </span>
            <div className="flex flex-wrap items-baseline gap-x-1.5 mt-1">
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {completedCount}
              </span>
              <span className="text-xs lg:text-sm font-normal text-white/80">
                applications
              </span>
            </div>
          </div>
          <div className="w-9 h-9 flex items-center justify-center shrink-0 ml-2">
            <FiCheckCircle className="w-5 h-5 text-white/90" />
          </div>
        </div>
      </div>
    </div>
  );
};

interface AssessorsListHeaderProps {
  activeStatusFilter?: string;
  onSelectStatusFilter?: (status: string) => void;
}

const isIqamQualification = (qualifications?: string[]) =>
  Array.isArray(qualifications) &&
  qualifications.some((q) => {
    const norm = q.trim().toUpperCase();
    return norm === "IQM" || norm === "IQAM" || norm === "IQA" || norm === "IV";
  });

const isQaaQualification = (qualifications?: string[]) =>
  Array.isArray(qualifications) &&
  qualifications.some((q) => q.trim().toUpperCase() === "QAA");

const AssessorsListHeader: React.FC<AssessorsListHeaderProps> = ({
  activeStatusFilter,
  onSelectStatusFilter,
}) => {
  const { data: centreAssessors = [], isFetched: isAssessorsFetched } =
    useGetCentreAssessors({ status: "all" });
  const { data: retainedRequests = [] } = useGetRetainedRequests();
  const { data: assessorSummary } = useGetCentreAssessorsSummary();

  const activeAndPendingAssessors = centreAssessors.filter(
    (a) => a.status === "approved" || a.status === "pending",
  );

  const totalActiveAndPending = isAssessorsFetched
    ? activeAndPendingAssessors.length
    : assessorSummary
      ? (assessorSummary.active ?? 0) + (assessorSummary.pending ?? 0)
      : retainedRequests.filter(
          (r) => r.status === "approved" || r.status === "pending",
        ).length;

  const totalIqam = activeAndPendingAssessors.filter((a) =>
    isIqamQualification(a.qualifications),
  ).length;

  const totalQaa = activeAndPendingAssessors.filter((a) =>
    isQaaQualification(a.qualifications),
  ).length;

  const pendingAssessors = isAssessorsFetched
    ? centreAssessors.filter((a) => a.status === "pending").length
    : (assessorSummary?.pending ??
      retainedRequests.filter((r) => r.status === "pending").length);

  const stats = [
    {
      id: "total",
      label: "Total Quality Assurers",
      subLabel: "(Active & Pending)",
      count: totalActiveAndPending,
      unit: "assurers",
      status: "All",
      icon: <FiFlag className="w-5 h-5 text-white/90" />,
    },
    {
      id: "iqam",
      label: "Total IQAM",
      subLabel: undefined,
      count: totalIqam,
      unit: "IQAM",
      status: "IQAM",
      icon: <FiShield className="w-5 h-5 text-white/90" />,
    },
    {
      id: "qaa",
      label: "Total QAA",
      subLabel: undefined,
      count: totalQaa,
      unit: "QAA",
      status: "QAA",
      icon: <FiAward className="w-5 h-5 text-white/90" />,
    },
    {
      id: "pending",
      label: "Pending",
      subLabel: undefined,
      count: pendingAssessors,
      unit: "pending",
      status: "Pending",
      icon: <FiClock className="w-5 h-5 text-white/90" />,
    },
  ];

  return (
    <div className="flex flex-col gap-6 pt-2">
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
        Quality Assurers
      </h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {stats.map((item) => {
          // The "All" card is the default selection when no filter is set.
          const isActive = isAllFilter(activeStatusFilter)
            ? item.status === "All"
            : activeStatusFilter!.toLowerCase() === item.status.toLowerCase();
          const isClickable = Boolean(onSelectStatusFilter);

          return (
            <button
              key={item.id}
              type="button"
              onClick={
                isClickable ? () => onSelectStatusFilter?.(item.status) : undefined
              }
              className={`bg-white/10 hover:bg-white/15 backdrop-blur-xs rounded-2xl p-4 sm:p-5 flex items-center justify-between text-white border transition-all shadow-xs text-left w-full ${
                isClickable
                  ? "cursor-pointer active:scale-[0.98]"
                  : "cursor-default"
              } ${
                isActive
                  ? "ring-2 ring-white/60 bg-white/20 border-white/40 shadow-md"
                  : "border-white/15"
              }`}
            >
              <div className="flex flex-col min-w-0 flex-1">
                <span
                  title={
                    item.subLabel ? `${item.label} ${item.subLabel}` : item.label
                  }
                  className="text-xs sm:text-sm lg:text-base font-medium text-white/80 leading-snug"
                >
                  {item.label}
                  {item.subLabel ? (
                    <span className="block text-[11px] sm:text-xs font-normal text-white/70">
                      {item.subLabel}
                    </span>
                  ) : null}
                </span>
                <div className="flex flex-wrap items-baseline gap-x-1.5 mt-1">
                  <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                    {item.count}
                  </span>
                  <span className="text-xs lg:text-sm font-normal text-white/90">
                    {item.unit}
                  </span>
                </div>
              </div>
              <div className="w-9 h-9 flex items-center justify-center shrink-0 ml-2">
                {item.icon}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
