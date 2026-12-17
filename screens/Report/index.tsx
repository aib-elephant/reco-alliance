"use client";

import PageHeading from "@/components/PageHeading";
import { ApiFieldMap } from "@/lib/import/canonical-fields";
import { getCompany } from "@/lib/queries/companiesQuery";
import { getAfData, getRecords } from "@/lib/queries/recordsQuery";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import ExcelJS from "exceljs";
import { differenceInCalendarDays, format } from "date-fns";
import { sendReportEmail } from "@/lib/mutations/mailerMutation";
import toast from "react-hot-toast";

interface ReportProps {
  companyId: string;
  recordId: string;
}

const dateConvert = (date: string) => {
  const split = date.split("-");
  return new Date(`20${split[2]}-${split[1]}-${split[0]}`);
};

const arrayBufferToBase64 = (buffer: ArrayBuffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000; // avoid call stack limits on large files
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

const ReportScreen = ({ companyId, recordId }: ReportProps) => {
  const { data: company, isLoading: cLoading } = useQuery({
    queryKey: ["companies", companyId],
    queryFn: () => getCompany(companyId),
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  const { data: importRecords, isLoading: loading } = useQuery({
    queryKey: ["importRecords", companyId, recordId],
    queryFn: () => getRecords(companyId, recordId),
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  const { data: afRecords, isLoading } = useQuery({
    queryKey: ["afRecords"],
    queryFn: getAfData,
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  const emailMutation = useMutation({
    mutationFn: (data: any) => sendReportEmail(data),
    onSuccess: async () => {
      toast.success("Email send successfully!");
    },
    onError: (error: any) => {
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to send email";
      toast.error(errorMessage);
    },
  });

  if (loading || isLoading || cLoading) {
    return <h2 className="text-2xl">Loading...</h2>;
  }

  const records = importRecords?.data ?? [];

  const afRecord = afRecords?.data ?? [];

  if (records.length === 0) {
    return <h2 className="text-2xl">No Data Found</h2>;
  }

  const mappedRecords = records.map(({ normalizedData }) => ({
    policy_number: normalizedData["Policy Number"].replace(/[:']/g, ""),
    insurer_name: normalizedData["Co-Insurer: Insurer Name"],
    share_premium: Number(normalizedData["Share Premium"]),
    co_insurer_total_brokerage: normalizedData["Co-Insurer: Total Brokerage"],
    total_brokerage: Number(normalizedData["Total Brokerage"]),
    r_c_date: format(normalizedData["R C Date"], "yyyy-MM-dd"),
    expiry_date: format(normalizedData["Expiry Date"], "yyyy-MM-dd"),
  }));

  const afMappedRecords = afRecord.map((rec) => ({
    ...rec,
    r_c_date: format(dateConvert(rec.r_c_date), "yyyy-MM-dd"),
    expiry_date: rec.expiry_date
      ? format(dateConvert(rec.expiry_date), "yyyy-MM-dd")
      : "-",
  }));

  const recordsWithAfData = mappedRecords.map((rec) => {
    let confidence = "Not Match";

    const matchingRecords = afMappedRecords.filter(
      (afRec) =>
        afRec.policy_number === rec.policy_number ||
        afRec.account_name === rec.insurer_name,
    );

    const exactMatch = matchingRecords.find(
      (afRec) => differenceInCalendarDays(afRec.r_c_date, rec.r_c_date) === 0,
    );

    const probableMatch = matchingRecords.find(
      (afRec) =>
        Math.abs(differenceInCalendarDays(afRec.r_c_date, rec.r_c_date)) === 1,
    );

    const afRecordClean = exactMatch ?? probableMatch;

    if (exactMatch) {
      confidence = "Exact Match";
    } else if (probableMatch) {
      confidence = "Probable";
    }

    const receivedAmt = Number(afRecordClean?.total_brokerage);
    const rAmt = rec.total_brokerage - receivedAmt;
    return {
      ...rec,
      remaining: isNaN(rAmt) ? "-" : rAmt,
      status: !afRecordClean
        ? "Completely Pending"
        : receivedAmt === rec.total_brokerage
          ? "All Received"
          : rec.total_brokerage > receivedAmt
            ? "Excess Received"
            : "Short Received",
      confidence,
    };
  });

  async function exportToExcel() {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Report");

    // Define columns: header = display text, key = property name in your objects
    sheet.columns = Object.entries(ApiFieldMap).map(([key, value]) => ({
      header: key,
      key: value,
      width: 30,
    }));

    sheet.addRows(recordsWithAfData);

    // Optional: style the header row
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFD9E1F2" },
    };

    const buffer = await workbook.xlsx.writeBuffer();

    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${company?.data.name.toLowerCase().replaceAll(" ", "_")}_report_${new Date().getTime()}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const sendToMail = async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Report");

    // Define columns: header = display text, key = property name in your objects
    sheet.columns = Object.entries(ApiFieldMap).map(([key, value]) => ({
      header: key,
      key: value,
      width: 30,
    }));

    sheet.addRows(recordsWithAfData);

    // Optional: style the header row
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFD9E1F2" },
    };

    const buffer = await workbook.xlsx.writeBuffer();
    const base64 = arrayBufferToBase64(buffer as ArrayBuffer);

    const companyName =
      company?.data?.name?.toLowerCase().replaceAll(" ", "_") ?? "company";
    const filename = `${companyName}_report_${Date.now()}.xlsx`;

    const data = {
      to: "nikunj@elephant.in",
      subject: "RECO Report",
      html: `<p>Hi,</p><p>Please find the RECO report attached.</p>`,
      attachments: [
        {
          filename,
          content: base64,
          encoding: "base64",
          contentType:
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      ],
    };
    emailMutation.mutate(data);
  };

  return (
    <div>
      <PageHeading
        name={`${company?.data.name} Report`}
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
            onClick: sendToMail,
          },
        ]}
      />
      <div className="bg-white overflow-auto rounded-lg border border-light-gray [&::-webkit-scrollbar]:hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-light-gray/60">
              {Object.keys(ApiFieldMap).map((key, i) => (
                <th
                  key={`${key}${i}`}
                  className="text-start first:pl-8 last:pr-8 p-4 whitespace-nowrap text-xs text-slate-400 uppercase font-semibold"
                >
                  {key}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {recordsWithAfData.map((rec, i) => {
              return (
                <tr
                  key={`${rec.policy_number}${i}`}
                  className="border-b border-light-gray/60 last:border-b-0"
                >
                  <td className="pl-8 p-4 text-sm text-slate-700 font-medium">
                    {rec.policy_number}
                  </td>
                  <td className="p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.insurer_name}
                  </td>
                  <td className="p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.share_premium}
                  </td>
                  <td className="p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.co_insurer_total_brokerage}
                  </td>
                  <td className="p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.total_brokerage}
                  </td>
                  <td className="p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.r_c_date}
                  </td>
                  <td className="p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.expiry_date}
                  </td>
                  <td className="p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.remaining}
                  </td>
                  <td className="p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.status}
                  </td>
                  <td className="pr-8 p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.confidence}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ReportScreen;
