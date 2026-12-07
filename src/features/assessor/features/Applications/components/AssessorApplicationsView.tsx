"use client";

import React, { useState, useMemo } from "react";
import {
  AssessorApplicationFilters,
  AssessorApplicationTable,
  AssessorApplicationGrid,
} from "./list";
import { TablePagination } from "@/src/components/ui/table-pagination";
import { usePagination } from "@/src/lib/hooks/usePagination";
import { useGetAssessorApplications } from "../hooks";
import { getApplicationLevelLabel } from "@/src/features/shared/applications/utils/rplTradeLevel";
import { isDraftApplication } from "@/src/features/shared/applications/utils/applicationStatusDisplay";
import type {
  AssessorApplicationRecord,
  AssessorFilterCriteria,
} from "../types/applications.types";

export type { AssessorApplicationRecord };

function mapApplicationToRecord(app: any): AssessorApplicationRecord {
  const statusMap: Record<string, AssessorApplicationRecord["status"]> = {
    draft: "Pending",
    in_progress: "Ongoing",
    certified: "Completed",
    rejected: "Archived",
    withdrawn: "Archived",
  };

  const candidateName =
    app.candidate?.name ||
    (app.candidate?.firstName
      ? `${app.candidate.firstName} ${app.candidate.lastName || ""}`.trim()
      : app.candidateId || "Candidate");

  const tradeName =
    app.trade?.name ||
    app.tradeId ||
    (app.type === "NSQ" ? "Standard Assessment" : "RPL");

  const resolvedRole =
    Array.isArray(app.roles) && app.roles.length > 0
      ? app.roles.map((r: string) => r.replace(/_/g, " ")).join(", ")
      : app.role || "Assessor";

  const candidatePhotoUrl =
    app.candidate?.photo?.url ||
    app.candidate?.photoAssetId ||
    app.candidate?.avatar ||
    null;

  return {
    id: app.id,
    role: resolvedRole.charAt(0).toUpperCase() + resolvedRole.slice(1),
    candidateName,
    candidatePhotoUrl,
    currentStageKey: app.currentStageKey || app.stage,
    trade: tradeName,
    level: getApplicationLevelLabel(app),
    assessmentType: app.type || "RPL",
    status: statusMap[app.status] ?? "Pending",
    evidenceSummary:
      app.evidenceSummary &&
      typeof app.evidenceSummary.approved === "number" &&
      typeof app.evidenceSummary.total === "number"
        ? {
            approved: app.evidenceSummary.approved,
            total: app.evidenceSummary.total,
          }
        : null,
    assignedAt: app.submittedAt
      ? new Date(app.submittedAt).toLocaleDateString("en-GB")
      : app.createdAt
        ? new Date(app.createdAt).toLocaleDateString("en-GB")
        : "-",
    submittedAt: app.submittedAt
      ? new Date(app.submittedAt).toLocaleDateString("en-GB")
      : app.createdAt
        ? new Date(app.createdAt).toLocaleDateString("en-GB")
        : "-",
  };
}

interface AssessorApplicationsViewProps {
  onSelectApplication: (app: AssessorApplicationRecord) => void;
  /** Stat card selected in the header ("all" | "pending" | "completed" | "archived"). */
  cardFilter?: string;
}

// Header stat cards → list statuses. "Pending" mirrors /assessor/summary,
// which counts in-progress applications, shown in the list as "Ongoing".
const CARD_FILTER_STATUSES: Record<string, AssessorApplicationRecord["status"][]> = {
  pending: ["Pending", "Ongoing"],
  completed: ["Completed"],
  archived: ["Archived"],
};

export const AssessorApplicationsView: React.FC<
  AssessorApplicationsViewProps
> = ({ onSelectApplication, cardFilter = "all" }) => {
  const { data: apiApplications, isLoading } = useGetAssessorApplications();

  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [filterCriteria, setFilterCriteria] = useState<AssessorFilterCriteria>({
    trade: "",
    assessmentType: "",
    status: "All",
  });

  const applications: AssessorApplicationRecord[] = useMemo(() => {
    return apiApplications
      ? apiApplications
          .filter((app) => !isDraftApplication(app))
          .map(mapApplicationToRecord)
      : [];
  }, [apiApplications]);

  // Trade filter options are derived from the trades actually present in
  // this assessor's real assignments, not a fixed catalogue-wide list.
  const availableTrades = useMemo(() => {
    const trades = new Set<string>();
    applications.forEach((app) => {
      if (app.trade) trades.add(app.trade);
    });
    return Array.from(trades).sort((a, b) => a.localeCompare(b));
  }, [applications]);

  const filteredApps = useMemo(() => {
    return applications.filter((app) => {
      const cardStatuses = CARD_FILTER_STATUSES[cardFilter.toLowerCase()];
      if (cardStatuses && !cardStatuses.includes(app.status)) return false;
      const matchesSearch =
        !searchTerm.trim() ||
        app.candidateName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.trade.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (app.role && app.role.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesTrade =
        !filterCriteria.trade ||
        filterCriteria.trade === "All" ||
        app.trade.toLowerCase() === filterCriteria.trade.toLowerCase();

      const matchesType =
        !filterCriteria.assessmentType ||
        app.assessmentType.toLowerCase() ===
          filterCriteria.assessmentType.toLowerCase();

      const matchesStatus =
        !filterCriteria.status ||
        filterCriteria.status === "All" ||
        app.status.toLowerCase() === filterCriteria.status.toLowerCase();

      return matchesSearch && matchesTrade && matchesType && matchesStatus;
    });
  }, [applications, searchTerm, filterCriteria, cardFilter]);
  const { pageItems, pagination } = usePagination(filteredApps);

  return (
    <div className="w-full bg-white rounded-3xl p-6 sm:p-8 shadow-xs border border-gray-100 flex flex-col gap-6 select-text">
      {/* Assigned Candidates Header Row */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 className="text-lg sm:text-xl font-bold text-neutral-primary">
            Assigned Candidates
          </h2>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E8F8F0] text-[#12B76A]">
            Active
          </span>
        </div>
        <span className="text-xs text-gray-400 font-medium hidden sm:inline-block">
          {filteredApps.length} {filteredApps.length === 1 ? "candidate" : "candidates"}
        </span>
      </div>

      {/* Filter Controls Row */}
      <AssessorApplicationFilters
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        filterCriteria={filterCriteria}
        onFilterChange={(criteria) =>
          setFilterCriteria((prev) => ({ ...prev, ...criteria }))
        }
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        availableTrades={availableTrades}
      />

      {/* Candidates List / Grid */}
      {viewMode === "list" ? (
        <AssessorApplicationTable
          applications={pageItems}
          onSelectApplication={onSelectApplication}
          isLoading={isLoading}
        />
      ) : (
        <AssessorApplicationGrid
          applications={pageItems}
          onSelectApplication={onSelectApplication}
          isLoading={isLoading}
        />
      )}

      {!isLoading && <TablePagination {...pagination} className="" />}
    </div>
  );
};
