"use client";

import { useGetApplications } from "@/features/assessment-centre/features/Applications/hooks";
import { TablePagination } from "@/src/components/ui/table-pagination";
import { getApplicationLevelLabel } from "@/src/features/shared/applications/utils/rplTradeLevel";
import { usePagination } from "@/src/lib/hooks/usePagination";
import React from "react";
import { FiChevronRight } from "react-icons/fi";

interface TableProps {
  onViewAll?: () => void;
  onViewApplication?: (id: string) => void;
}

export const PendingApplicationsTable: React.FC<TableProps> = ({
  onViewAll,
  onViewApplication,
}) => {
  const { data: remotePending, isLoading } = useGetApplications({
    status: "in_progress",
    stage: "application_form",
  });

  const pendingList = (remotePending ?? []).map((app) => {
    const rawApp = app as any;
    return {
      id: app.id,
      candidateName:
        rawApp.candidate?.name ||
        `${rawApp.candidate?.firstName || ""} ${rawApp.candidate?.lastName || ""}`.trim() ||
        "Candidate",
      trade: rawApp.trade?.name || app.type || "General",
      level: getApplicationLevelLabel(rawApp),
      assessmentType: app.type || "RPL",
      status: "Pending",
      submittedAt: rawApp.submittedAt
        ? new Date(rawApp.submittedAt).toLocaleDateString("en-GB")
        : new Date(app.createdAt).toLocaleDateString("en-GB"),
    };
  });
  const { pageItems, pagination } = usePagination(pendingList);

  return (
    <div className="bg-white rounded-3xl p-6 shadow-2xs border border-gray-100/80 flex flex-col justify-between select-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-lg font-medium text-black tracking-tight">
          Pending Applications
        </h3>

        <button
          type="button"
          onClick={onViewAll}
          className="flex items-center gap-1 text-xs lg:text-base font-medium text-primary hover:underline cursor-pointer"
        >
          <span>View All</span>
          <FiChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Responsive Table */}
      <div className="w-full overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-150">
          <thead>
            <tr className="bg-input-bg text-black text-xs lg:text-base tracking-wider rounded-xl whitespace-nowrap">
              <th className="p-3.5 rounded-l-xl whitespace-nowrap">
                Candidate Name
              </th>
              <th className="p-3.5 whitespace-nowrap">Trade</th>
              <th className="p-3.5 whitespace-nowrap">Level</th>
              <th className="p-3.5 whitespace-nowrap">Assessment Type</th>
              <th className="p-3.5 whitespace-nowrap">Status</th>
              <th className="p-3.5 whitespace-nowrap">Submitted at</th>
              <th className="p-3.5 text-right rounded-r-xl whitespace-nowrap">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-xs sm:text-sm font-medium">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {Array.from({ length: 7 }).map((__, j) => (
                    <td key={j} className="p-3.5">
                      <div className="h-3.5 bg-gray-200 rounded w-24" />
                    </td>
                  ))}
                </tr>
              ))
            ) : pendingList.length > 0 ? (
              pageItems.map((app) => (
                <tr
                  key={app.id}
                  onClick={() => onViewApplication?.(app.id)}
                  className="hover:bg-input-bg transition-colors border-4 border-input-bg cursor-pointer group"
                >
                  <td className="p-3.5 text-[#12312B] font-semibold group-hover:text-[#a31d38] transition-colors">
                    {app.candidateName}
                  </td>
                  <td className="p-3.5 text-[#12312B]">{app.trade}</td>
                  <td className="p-3.5 text-[#12312B] whitespace-nowrap">
                    {app.level || "—"}
                  </td>
                  <td className="p-3.5 text-[#12312B]">{app.assessmentType}</td>
                  <td className="p-3.5 whitespace-nowrap">
                    <span
                      className={`font-semibold px-3 py-1 rounded-full text-xs inline-block whitespace-nowrap ${
                        app.status?.toLowerCase() === "submitted" ||
                        app.status?.toLowerCase() === "completed" ||
                        app.status?.toLowerCase() === "approved"
                          ? "bg-[#1E7F4C]/10 text-[#1E7F4C]"
                          : "bg-secondary/10 text-secondary"
                      }`}
                    >
                      {app.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-[#12312B]">{app.submittedAt}</td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewApplication?.(app.id);
                      }}
                      className="text-[#12312B] text-sm underline hover:text-[#a31d38] transition-colors cursor-pointer font-semibold"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={7}
                  className="p-8 text-center text-gray-400 font-normal"
                >
                  No pending applications found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {!isLoading && <TablePagination {...pagination} />}
    </div>
  );
};
