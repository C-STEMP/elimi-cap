"use client";

import React from "react";
import { FiVideo, FiMapPin, FiTrash2 } from "react-icons/fi";
import type { InductionRowData } from "./ViewInductionDetailModal";
import { TablePagination } from "@/src/components/ui/table-pagination";
import { usePagination } from "@/src/lib/hooks/usePagination";
import { formatEventLocation } from "@/src/lib/utils/address";

interface Props {
  filteredInductions: InductionRowData[];
  isLoadingInductions: boolean;
  viewMode: "list" | "grid";
  selectedInductionIds: string[];
  onToggleSelectAll: () => void;
  onToggleSelect: (id: string) => void;
  onSelectInduction?: (item: InductionRowData) => void;
  onSetViewing: (item: InductionRowData) => void;
  onDeleteInduction?: (item: InductionRowData) => void;
}

export const InductionListTable: React.FC<Props> = ({
  filteredInductions,
  isLoadingInductions,
  viewMode,
  selectedInductionIds,
  onToggleSelectAll,
  onToggleSelect,
  onSelectInduction,
  onSetViewing,
  onDeleteInduction,
}) => {
  const { pageItems, pagination } = usePagination(filteredInductions);

  const handleView = (item: InductionRowData) =>
    onSelectInduction ? onSelectInduction(item) : onSetViewing(item);

  const isVirtualMode = (mode: string) =>
    mode.toLowerCase() === "virtual" || mode.toLowerCase() === "online";

  if (viewMode === "grid") {
    return (
      <div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {isLoadingInductions
            ? Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl p-5 border border-black/20 shadow-2xs flex flex-col gap-3 animate-pulse"
                >
                  <div className="h-4 bg-gray-200 rounded w-24" />
                  <div className="h-3 bg-gray-100 rounded w-36" />
                </div>
              ))
            : filteredInductions.length > 0
            ? pageItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleView(item)}
                  className="bg-white rounded-2xl p-5 border border-black/20 shadow-2xs hover:shadow-xs transition-all flex flex-col gap-3 cursor-pointer group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <input
                      type="checkbox"
                      checked={selectedInductionIds.includes(item.id)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => onToggleSelect(item.id)}
                      className="w-4 h-4 rounded border-gray-300 text-[#a31d38] cursor-pointer"
                    />
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                      {item.mode}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="font-bold text-sm text-black group-hover:text-primary transition-colors">
                      {item.title}
                    </span>
                    <span className="text-xs text-gray-500 truncate">
                      Description: {item.description}
                    </span>
                    <span className="text-xs text-gray-500">
                      Date: {item.scheduledDate || item.createdAt}{" "}
                      {item.scheduledTime ? `• ${item.scheduledTime}` : ""}
                    </span>
                    <span className="text-xs text-gray-500 truncate">
                      {isVirtualMode(item.mode)
                        ? `Link: ${item.link || "—"}`
                        : `Location: ${formatEventLocation(item.location) || "Centre Address"}`}
                    </span>
                    <span className="text-xs text-gray-400">
                      Created: {item.createdAt}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-auto pt-2 border-t border-gray-100/80">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleView(item);
                      }}
                      className="text-xs text-black font-bold underline hover:text-[#a31d38] cursor-pointer"
                    >
                      View
                    </button>
                    {onDeleteInduction && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteInduction(item);
                        }}
                        title="Delete induction"
                        className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            : (
              <div className="col-span-full p-8 text-center text-gray-400">
                No inductions found.
              </div>
            )}
        </div>
        {!isLoadingInductions && <TablePagination {...pagination} />}
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-x-auto no-scrollbar border border-gray-100 rounded-2xl">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-[#F8F9FA] text-gray-600 font-bold border-b border-gray-100 whitespace-nowrap">
            <tr>
              <th className="p-4 w-10">
                <input
                  type="checkbox"
                  checked={
                    filteredInductions.length > 0 &&
                    selectedInductionIds.length === filteredInductions.length
                  }
                  onChange={onToggleSelectAll}
                  className="w-4 h-4 accent-primary rounded cursor-pointer"
                />
              </th>
              {[
                "Title",
                "Description",
                "Date & Time",
                "Interview Mode",
                "Location / Link",
                "Created At",
                "Action",
              ].map((h) => (
                <th
                  key={h}
                  className={`p-4 whitespace-nowrap ${h === "Action" ? "text-right" : ""}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoadingInductions
              ? Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 8 }).map((__, j) => (
                      <td key={j} className="p-4">
                        <div className="h-3.5 bg-gray-200 rounded w-24" />
                      </td>
                    ))}
                  </tr>
                ))
              : filteredInductions.length > 0
              ? pageItems.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => handleView(item)}
                    className="hover:bg-gray-50/70 transition-colors cursor-pointer group"
                  >
                    <td className="p-4" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedInductionIds.includes(item.id)}
                        onChange={() => onToggleSelect(item.id)}
                        className="w-4 h-4 accent-primary rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 font-semibold text-black group-hover:text-primary transition-colors">
                      {item.title}
                    </td>
                    <td className="p-4 text-gray-600 max-w-xs truncate">
                      {item.description}
                    </td>
                    <td className="p-4 text-gray-600 whitespace-nowrap">
                      {item.scheduledDate || item.createdAt}
                      {item.scheduledTime ? ` • ${item.scheduledTime}` : ""}
                    </td>
                    <td className="p-4 text-gray-600">
                      <span className="inline-flex items-center gap-1.5">
                        {isVirtualMode(item.mode) ? (
                          <FiVideo className="w-3.5 h-3.5 text-[#A31D38]" />
                        ) : (
                          <FiMapPin className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                        <span>{item.mode}</span>
                      </span>
                    </td>
                    <td className="p-4 text-gray-600 max-w-xs truncate">
                      {isVirtualMode(item.mode)
                        ? item.link || "—"
                        : formatEventLocation(item.location) || "Centre Address"}
                    </td>
                    <td className="p-4 text-gray-600">{item.createdAt}</td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleView(item);
                          }}
                          className="font-semibold text-black underline underline-offset-2 hover:text-primary cursor-pointer"
                        >
                          View
                        </button>
                        {onDeleteInduction && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteInduction(item);
                            }}
                            title="Delete induction"
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <FiTrash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              : (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-gray-400">
                    No inductions found.
                  </td>
                </tr>
              )}
          </tbody>
        </table>
      </div>
      {!isLoadingInductions && <TablePagination {...pagination} />}
    </div>
  );
};
