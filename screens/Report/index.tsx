"use client";

import PageHeading from "@/components/PageHeading";
import { ApiFieldMap } from "@/lib/import/canonical-fields";
import { getCompany } from "@/lib/queries/companiesQuery";
import { getAfData, getRecords } from "@/lib/queries/recordsQuery";
import { useMutation, useQuery } from "@tanstack/react-query";
import { sendReportEmail } from "@/lib/mutations/mailerMutation";
import toast from "react-hot-toast";
import SendReportModal from "@/components/Modal/SendReportModal";
import { useMemo, useState } from "react";
import Loader from "@/components/Loading";
import {
  arrayBufferToBase64,
  buildReportRows,
  buildWorkbookBuffer,
  reportFilename,
  XLSX_TYPE,
} from "./reportUtils";

interface ReportProps {
  companyId: string;
  recordId: string;
}

const STALE_TIME = 5 * 60 * 1000;

const ReportScreen = ({ companyId, recordId }: ReportProps) => {
  const [showModal, setShowModal] = useState(false);

  const companyQuery = useQuery({
    queryKey: ["companies", companyId],
    queryFn: () => getCompany(companyId),
    staleTime: STALE_TIME,
  });

  const importQuery = useQuery({
    queryKey: ["importRecords", companyId, recordId],
    queryFn: () => getRecords(companyId, recordId),
    staleTime: STALE_TIME,
  });

  const afQuery = useQuery({
    queryKey: ["afRecords"],
    queryFn: getAfData,
    staleTime: STALE_TIME,
  });

  const companyName: string | undefined = companyQuery.data?.data?.name;

  const rows = useMemo(
    () =>
      buildReportRows(
        importQuery.data?.data ?? [],
        afQuery.data?.data ?? [],
        companyName,
      ),
    [importQuery.data, afQuery.data, companyName],
  );

  const emailMutation = useMutation({
    mutationFn: async (to: string) => {
      const buffer = await buildWorkbookBuffer(rows);
      return sendReportEmail({
        to,
        subject: "RECO Report",
        html: "<p>Hi,</p><p>Please find the RECO report attached.</p>",
        attachments: [
          {
            filename: reportFilename(companyName),
            content: arrayBufferToBase64(buffer),
            encoding: "base64",
            contentType: XLSX_TYPE,
          },
        ],
      });
    },
    onSuccess: () => {
      toast.success("Email sent successfully!");
      setShowModal(false);
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to send email",
      );
    },
  });

  const sendToMail = (to: string) => {
    if (!emailMutation.isPending) emailMutation.mutate(to);
  };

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

  const queries = [companyQuery, importQuery, afQuery];

  if (queries.some((q) => q.isLoading)) return <Loader />;

  if (queries.some((q) => q.isError)) {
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
                  className={`${thClass} ${label === "AF Total Brokerage" && "bg-slate-100"}`}
                >
                  {label}
                </th>
              ))}
              <th className={thClass}>AF data match</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={`${row.policy_number}-${row.endorsement_number}-${i}`}
                className="border-b border-light-gray/60 last:border-b-0"
              >
                {columns.map(([label, field]) => (
                  <td
                    key={label}
                    className={`${tdClass} ${label === "AF Total Brokerage" && "bg-slate-100"}`}
                  >
                    {(row as any)[field] ?? "-"}
                  </td>
                ))}
                <td className={tdClass}>
                  {row.matchedOn.map((col) => (
                    <code
                      key={col}
                      className="mr-1 inline-block bg-slate-100 border border-slate-200 rounded-md px-2 py-1 text-xs font-mono"
                    >
                      {col}
                    </code>
                  ))}
                </td>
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
