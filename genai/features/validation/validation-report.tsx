"use client";

import { useState } from "react";
import { FinalReport } from "@/types";
import { toast } from "sonner";

interface ValidationReportProps {
  report: FinalReport;
}

export function ValidationReport({ report }: ValidationReportProps) {
  const [showRawData, setShowRawData] = useState(false);
  const leftLabel = report.leftLabel || "PNR";
  const rightLabel = report.rightLabel || "Email";

  const handleCopy = () => {
    navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    toast.success("Copied to clipboard");
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "validation-report.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusColor =
    report.overallStatus === "PASS"
      ? "text-green-700"
      : report.overallStatus === "WARNING"
      ? "text-amber-700"
      : "text-red-700";

  return (
    <div className="space-y-6 border-t border-neutral-200 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-baseline gap-4">
          <h2 className="text-lg font-semibold text-neutral-900">Result</h2>
          <span className={`text-sm font-mono font-bold ${statusColor}`}>
            {report.overallStatus}
          </span>
          <span className="text-sm text-neutral-500">
            {report.confidenceScore}% confidence
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
          >
            copy json
          </button>
          <button
            onClick={handleExport}
            className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
          >
            download json
          </button>
        </div>
      </div>

      {/* Summary */}
      <p className="text-sm text-neutral-700">{report.summary}</p>

      {/* Issues */}
      {report.criticalIssues.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-red-700 mb-2">
            Critical Issues ({report.criticalIssues.length})
          </h3>
          <ul className="space-y-1">
            {report.criticalIssues.map((issue, i) => (
              <li key={i} className="text-sm text-neutral-800 pl-4 border-l-2 border-red-300 py-1">
                {issue}
              </li>
            ))}
          </ul>
        </div>
      )}

      {report.warnings.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-amber-700 mb-2">
            Warnings ({report.warnings.length})
          </h3>
          <ul className="space-y-1">
            {report.warnings.map((warning, i) => (
              <li key={i} className="text-sm text-neutral-800 pl-4 border-l-2 border-amber-300 py-1">
                {warning}
              </li>
            ))}
          </ul>
        </div>
      )}

      {report.criticalIssues.length === 0 && report.warnings.length === 0 && (
        <p className="text-sm text-green-700">No issues found.</p>
      )}

      {/* Comparison Table */}
      {report.comparisonTable && report.comparisonTable.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-neutral-900 mb-3">Comparison</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-neutral-200">
                  <th className="text-left py-2 pr-4 font-medium text-neutral-600">Field</th>
                  <th className="text-left py-2 pr-4 font-medium text-neutral-600">{leftLabel}</th>
                  <th className="text-left py-2 pr-4 font-medium text-neutral-600">{rightLabel}</th>
                  <th className="text-center py-2 font-medium text-neutral-600 w-16">Match</th>
                </tr>
              </thead>
              <tbody>
                {report.comparisonTable.map((row, i) => (
                  <tr
                    key={i}
                    className={`border-b border-neutral-100 ${
                      !row.match ? "bg-red-50/50" : ""
                    }`}
                  >
                    <td className="py-2 pr-4 text-neutral-900 font-medium">{row.field}</td>
                    <td className="py-2 pr-4 text-neutral-600 font-mono text-xs break-all">
                      {row.pnr || "—"}
                    </td>
                    <td className="py-2 pr-4 text-neutral-600 font-mono text-xs break-all">
                      {row.email || "—"}
                    </td>
                    <td className="py-2 text-center">
                      {row.match ? (
                        <span className="text-green-600">✓</span>
                      ) : (
                        <span className="text-red-600 font-bold">✗</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Raw extracted data (collapsible) */}
      {report.extractedData && (
        <div>
          <button
            onClick={() => setShowRawData(!showRawData)}
            className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
          >
            {showRawData ? "hide raw data" : "show raw extracted data"}
          </button>
          {showRawData && (
            <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-neutral-500 mb-1">{leftLabel}</p>
                <pre className="text-xs font-mono text-neutral-700 bg-neutral-50 p-3 overflow-auto max-h-[300px] border border-neutral-200">
                  {JSON.stringify(report.extractedData.pnr, null, 2)}
                </pre>
              </div>
              <div>
                <p className="text-xs font-medium text-neutral-500 mb-1">{rightLabel}</p>
                <pre className="text-xs font-mono text-neutral-700 bg-neutral-50 p-3 overflow-auto max-h-[300px] border border-neutral-200">
                  {JSON.stringify(report.extractedData.email, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
