"use client";

import React, { useState, useMemo } from "react";
import {
  FiSearch,
  FiList,
  FiGrid,
  FiFolder,
} from "react-icons/fi";
import { Select } from "@/src/components/ui/select";
import type { AssessorCentreItem } from "./AssessorCentresView";
import { useGetAssessorApplications } from "../../Applications/hooks";
import { useGetAssessorCentreApplications } from "../hooks";
import type { AssessorApplicationRecord } from "../../Applications/components/AssessorApplicationsView";
import { TablePagination } from "@/src/components/ui/table-pagination";
import { usePagination } from "@/src/lib/hooks/usePagination";

interface AssessorCentreDetailViewProps {
  centre: AssessorCentreItem;
  onBack: () => void;
  onSelectApplication?: (app: AssessorApplicationRecord) => void;
}

export const AssessorCentreDetailView: React.FC<
  AssessorCentreDetailViewProps
> = ({ centre, onBack, onSelectApplication }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [tradeFilter, setTradeFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  const targetCentreId = centre.centreId || centre.id;

  const { data: directCentreApps, isLoading: isLoadingDirect } =
    useGetAssessorCentreApplications(targetCentreId);
  const { data: allApplications = [], isLoading: isLoadingAll } =
    useGetAssessorApplications();

  const isLoading = isLoadingDirect && isLoadingAll;

  const centreApplications = useMemo(() => {
    if (directCentreApps && directCentreApps.length > 0) {
      return directCentreApps;
    }
    return allApplications.filter(
      (a) => a.centreId === targetCentreId || a.centreId === centre.id,
    );
  }, [directCentreApps, allApplications, targetCentreId, centre.id]);

  const candidates = useMemo(() => {
    return centreApplications.map((app) => {
      const candidateName =
        app.candidate?.name ||
        (app.candidate?.firstName
          ? `${app.candidate.firstName} ${app.candidate.lastName || ""}`.trim()
          : app.candidateId);
      const tradeName = app.trade?.name || app.tradeId || (app.type === "NSQ" ? "Standard Assessment" : "RPL");
      const statusLabel: "Ongoing" | "Completed" | "Pending" =
        app.status === "certified"
          ? "Completed"
          : app.status === "in_progress"
          ? "Ongoing"
          : "Pending";

      return {
        id: app.id,
        role: "Assessor",
        candidateName,
        trade: tradeName,
        assessmentType: app.type,
        status: statusLabel,
        assignedAt: app.createdAt
          ? new Date(app.createdAt).toLocaleDateString("en-GB")
          : "-",
        rawApp: app,
      };
    });
  }, [centreApplications]);

  const availableTrades = useMemo(() => {
    const set = new Set<string>();
    candidates.forEach((c) => {
      if (c.trade) set.add(c.trade);
    });
    return Array.from(set);
  }, [candidates]);

  const availableTypes = useMemo(() => {
    const set = new Set<string>();
    candidates.forEach((c) => {
      if (c.assessmentType) set.add(c.assessmentType);
    });
    return Array.from(set);
  }, [candidates]);

  const filteredCandidates = candidates.filter((c) => {
    const matchesSearch =
      c.candidateName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.trade.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTrade =
      tradeFilter === "All" ||
      c.trade.toLowerCase() === tradeFilter.toLowerCase();
    const matchesType =
      typeFilter === "All" ||
      c.assessmentType.toLowerCase() === typeFilter.toLowerCase();
    const matchesStatus =
      statusFilter === "All" ||
      c.status.toLowerCase() === statusFilter.toLowerCase();

    return matchesSearch && matchesTrade && matchesType && matchesStatus;
  });
  const { pageItems, pagination } = usePagination(filteredCandidates);

  return (
    <div className="w-full bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col gap-6 select-text min-h-125">
      {/* Top Title & Status Badge Bar */}
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold text-neutral-primary">
            Assigned Candidates
          </h2>
          <span className="text-xs text-gray-500 font-medium">
            ({centre.name})
          </span>
        </div>

        <span
          className={`inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold ${
            centre.status === "Active"
              ? "bg-emerald-100 text-emerald-700"
              : centre.status === "Pending"
              ? "bg-amber-100 text-amber-700"
              : centre.status === "Rejected"
              ? "bg-rose-100 text-rose-700"
              : "bg-gray-200 text-gray-700"
          }`}
        >
          {centre.status}
        </span>
      </div>

      {centre.status === "Rejected" && centre.rejectionReason && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3">
          <p className="text-xs font-semibold text-rose-800 mb-0.5">
            Rejection Reason
          </p>
          <p className="text-xs text-rose-700 leading-relaxed">
            {centre.rejectionReason}
          </p>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search candidates..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-gray-50/70 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-neutral-primary focus:outline-none focus:ring-2 focus:ring-primary-solid/20"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto justify-end flex-wrap">
          {availableTrades.length > 0 && (
            <div className="w-32">
              <Select
                placeholder="Trade"
                value={tradeFilter === "All" ? "" : tradeFilter}
                onChange={(e) => setTradeFilter(e.target.value || "All")}
                options={availableTrades}
              />
            </div>
          )}

          {availableTypes.length > 0 && (
            <div className="w-36">
              <Select
                placeholder="Assessment Type"
                value={typeFilter === "All" ? "" : typeFilter}
                onChange={(e) => setTypeFilter(e.target.value || "All")}
                options={availableTypes}
              />
            </div>
          )}

          <div className="w-28">
            <Select
              size="sm"
              showPlaceholderOption={false}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { label: "All", value: "All" },
                { label: "Ongoing", value: "Ongoing" },
                { label: "Completed", value: "Completed" },
                { label: "Pending", value: "Pending" },
              ]}
            />
          </div>

          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                viewMode === "list"
                  ? "bg-red-50 text-red-700 font-bold shadow-2xs"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              <FiList className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                viewMode === "grid"
                  ? "bg-red-50 text-red-700 font-bold shadow-2xs"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              <FiGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Candidates Table or Empty View */}
      {isLoading ? (
        <div className="w-full overflow-x-auto max-w-full rounded-2xl border border-gray-100">
          <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-162.5">
            <thead>
              <tr className="bg-gray-50/70 text-gray-500 font-semibold border-b border-gray-100">
                <th className="p-3.5 rounded-l-xl">Role</th>
                <th className="p-3.5">Candidate Name</th>
                <th className="p-3.5">Trade</th>
                <th className="p-3.5">Assessment Type</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Assigned at</th>
                <th className="p-3.5 rounded-r-xl text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {Array.from({ length: 7 }).map((__, j) => (
                    <td key={j} className="p-3.5">
                      <div className="h-3.5 bg-gray-200 rounded w-20" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : filteredCandidates.length > 0 ? (
        <div className="w-full overflow-x-auto max-w-full rounded-2xl border border-gray-100">
          <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-162.5">
            <thead>
              <tr className="bg-gray-50/70 text-gray-500 font-semibold border-b border-gray-100">
                <th className="p-3.5 rounded-l-xl">Role</th>
                <th className="p-3.5">Candidate Name</th>
                <th className="p-3.5">Trade</th>
                <th className="p-3.5">Assessment Type</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Assigned at</th>
                <th className="p-3.5 rounded-r-xl text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pageItems.map((c) => {
                const handleViewCandidate = () => {
                  if (onSelectApplication) {
                    onSelectApplication({
                      id: c.id,
                      candidateName: c.candidateName,
                      trade: c.trade,
                      assessmentType: c.assessmentType,
                      status: c.status === "Completed" ? "Completed" : c.status === "Ongoing" ? "Ongoing" : "Pending",
                      assignedAt: c.assignedAt,
                      submittedAt: c.assignedAt,
                      role: c.role,
                    });
                  }
                };
                return (
                  <tr
                    key={c.id}
                    onClick={handleViewCandidate}
                    className="hover:bg-gray-50/60 transition-colors cursor-pointer group"
                  >
                    <td className="p-3.5 text-gray-600 font-medium">{c.role}</td>
                    <td className="p-3.5 font-bold text-neutral-primary group-hover:text-primary-solid transition-colors">
                      {c.candidateName}
                    </td>
                    <td className="p-3.5 text-gray-600">{c.trade}</td>
                    <td className="p-3.5 text-gray-600">{c.assessmentType}</td>
                    <td className="p-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                          c.status === "Completed"
                            ? "bg-emerald-100 text-emerald-700"
                            : c.status === "Ongoing"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-gray-500">{c.assignedAt}</td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleViewCandidate();
                        }}
                        className="font-bold text-xs text-neutral-primary hover:text-primary-solid underline cursor-pointer"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="my-auto flex flex-col items-center justify-center text-center p-12">
          <div className="w-16 h-16 rounded-full bg-[#FDF2F4] text-[#a31d38] flex items-center justify-center mb-3">
            <FiFolder className="w-8 h-8" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-neutral-primary">
            No candidates assigned yet
          </h3>
          <p className="text-xs sm:text-sm text-neutral-secondary mt-1 max-w-sm leading-relaxed">
            Candidates assigned to you at this assessment centre will appear here.
          </p>
        </div>
      )}

      {!isLoading && <TablePagination {...pagination} className="" />}
    </div>
  );
};

