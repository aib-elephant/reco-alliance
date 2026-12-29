"use client";

import PageHeading from "@/components/PageHeading";
import { ApiFieldMap } from "@/lib/import/canonical-fields";
import toast from "react-hot-toast";
import SendReportModal from "@/components/Modal/SendReportModal";
import { useState } from "react";
import Loader from "@/components/Loading";
import { buildWorkbookBuffer, reportFilename, XLSX_TYPE } from "./reportUtils";
import { useRecoReport } from "@/lib/utils/useRecoReport";

interface ReportProps {
  companyId: string;
  recordId: string;
}

const ReportScreen = ({ companyId, recordId }: ReportProps) => {
  const [showModal, setShowModal] = useState(false);

  const { companyName, rows, isLoading, isError, sendToMail, isSending } =
    useRecoReport({
      companyId,
      recordId,
      onEmailSuccess: () => setShowModal(false),
    });

  const exportToExcel = async () => {
    try {
      const buffer = await buildWorkbookBuffer(rows);
      const url = URL.createObjectURL(new Blob([buffer], { type: XLSX_TYPE }));
      const a = document.createElement("a");
      a.href = url;
      a.download = reportFilename(companyName);
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Could not create the Excel file");
    }
  };

  if (isLoading) return <Loader />;

  if (isError) {
    return (
      <h2 className="text-2xl">Could not load the report. Please refresh.</h2>
    );
  }

  if (rows.length === 0) return <h2 className="text-2xl">No Data Found</h2>;

  const columns = Object.entries(ApiFieldMap) as [string, string][];

  const thClass =
    "text-start first:pl-8 last:pr-8 p-4 whitespace-nowrap text-xs text-slate-400 uppercase font-semibold";
  const tdClass =
    "first:pl-8 last:pr-8 p-4 text-sm text-slate-700 font-medium whitespace-nowrap";

  return (
    <div>
      <PageHeading
        name={`${companyName ?? ""} Report`}
        actionButtons={[
          {
            name: "Get Report",
            type: "button",
            onClick: exportToExcel,
          },
          {
            name: "Send Report",
            type: "button",
            variant: "filled",
            disabled: isSending,
            onClick: () => setShowModal(true),
          },
        ]}
      />
      <div className="bg-white overflow-auto rounded-lg border border-light-gray [&::-webkit-scrollbar]:hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-light-gray/60">
              {columns.map(([label]) => (
                <th
                  key={label}
                  className={`${thClass} ${label.includes("AF") && !label.includes("AF Data Match") && "bg-slate-100"}`}
                >
                  {label}
                </th>
              ))}
              {/* <th className={thClass}>AF data match</th> */}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={`${row.policy_number}-${row.endorsement_number}-${i}`}
                className="border-b border-light-gray/60 last:border-b-0"
              >
                {columns.map(([label, field]) =>
                  label === "AF Data Match" ? (
                    <td key={label} className={tdClass}>
                      {row.matchedOn.map((col) => (
                        <code
                          key={col}
                          className="mr-1 inline-block bg-slate-100 border border-slate-200 rounded-md px-2 py-1 text-xs font-mono"
                        >
                          {col}
                        </code>
                      ))}
                    </td>
                  ) : (
                    <td
                      key={label}
                      className={`${tdClass} ${label.includes("AF") && "bg-slate-100"}`}
                    >
                      {(row as any)[field] ?? "-"}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SendReportModal
        show={showModal}
        onClose={() => setShowModal(false)}
        sendMail={sendToMail}
      />
    </div>
  );
};

export default ReportScreen;
