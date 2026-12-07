"use client";

import PageHeading from "@/components/PageHeading";
import { ApiFieldMap } from "@/lib/import/canonical-fields";
import { getCompany } from "@/lib/queries/companiesQuery";
import { getAfData, getRecords } from "@/lib/queries/recordsQuery";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import ExcelJS from "exceljs";

interface ReportProps {
  companyId: string;
  recordId: string;
}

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

  if (loading && isLoading) {
    return <h2 className="text-2xl">Loading...</h2>;
  }

  const records = importRecords?.data ?? [];

  if (records.length === 0) {
    return <h2 className="text-2xl">No Data Found</h2>;
  }

  const cleanRecords = records.map(({ normalizedData }) => ({
    policy_number: normalizedData["Policy Number"].replace(/[:']/g, ""),
    insurer_name: normalizedData["Co-Insurer: Insurer Name"],
    share_premium: Number(normalizedData["Share Premium"]),
    co_insurer_total_brokerage: normalizedData["Co-Insurer: Total Brokerage"],
    total_brokerage: Number(normalizedData["Total Brokerage"]),
    r_c_date: normalizedData["R C Date"],
    expiry_date: normalizedData["Expiry Date"],
  }));

  const recordsWithAfData = cleanRecords.map((rec) => {
    const afRecord = afRecords?.data.find((afRec) => {
      const rcMatch =
        new Date(afRec.r_c_date).getTime() === new Date(rec.r_c_date).getTime();
      if (afRec.policy_number === rec.policy_number && rcMatch) {
        return afRec;
      } else if (afRec.account_name === rec.insurer_name && rcMatch) {
        return afRec;
      } else {
        return null;
      }
    });
    const rAmt = Number(afRecord?.total_brokerage) - rec.total_brokerage;
    return {
      ...rec,
      remaining: isNaN(rAmt) ? "-" : rAmt,
      status: !afRecord
        ? "Completely Pending"
        : Number(afRecord?.total_brokerage) === rec.total_brokerage
          ? "All Received"
          : Number(afRecord?.total_brokerage) > rec.total_brokerage
            ? "Excess Received"
            : "Short Received",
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

  return (
    <div>
      <PageHeading
        name={`${company?.data.name} Report`}
        actionButtons={[
          {
            name: "Get Report",
            type: "button",
            variant: "filled",
            onClick: exportToExcel,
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
                  className="text-start first:pl-8 p-4 whitespace-nowrap text-xs text-slate-400 uppercase font-semibold"
                >
                  {key}
                </th>
              ))}
              {/* <th className="text-start first:pl-8 last:pr-8 p-4 whitespace-nowrap text-xs text-slate-400 uppercase font-semibold">
                Status
              </th>
              <th className="text-start first:pl-8 last:pr-8 p-4 whitespace-nowrap text-xs text-slate-400 uppercase font-semibold">
                Remaining Amount
              </th> */}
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
                    {new Date(rec.r_c_date).toLocaleDateString("en-IN", {
                      dateStyle: "short",
                    })}
                  </td>
                  <td className="p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {new Date(rec.expiry_date).toLocaleDateString("en-IN", {
                      dateStyle: "short",
                    })}
                  </td>
                  <td className="p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.status}
                  </td>
                  <td className="pr-8 p-4 text-sm text-slate-700 font-medium whitespace-nowrap">
                    {rec.remaining}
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
