import { ApiFieldMap } from "@/lib/import/canonical-fields";
import { removeTrailingSuffixes } from "@/lib/utils";
import { differenceInCalendarDays, format, isValid, parse } from "date-fns";
// Import ApiFieldMap and removeTrailingSuffixes from where they live in your project.

const clean = (value?: string | null) => value?.replace(/[:']/g, "");

/** "dd-MM-yy" -> "yyyy-MM-dd". Returns "-" for missing or bad dates instead of crashing. */
const parseAfDate = (value?: string | null) => {
  if (!value) return "-";
  const date = parse(value, "dd-MM-yy", new Date());
  return isValid(date) ? format(date, "yyyy-MM-dd") : "-";
};

const formatDate = (value: any) => {
  if (!value) return "-";
  const date = new Date(value);
  return isValid(date) ? format(date, "yyyy-MM-dd") : "-";
};

const round2 = (n: number) => Math.round(n * 100) / 100;

const mapImportRecord = ({ normalizedData: d }: any) => ({
  policy_number: clean(d["Policy Number"]) ?? "",
  insurer_name: d["Co-Insurer: Insurer Name"],
  share_premium: Number(d["Share Premium"]),
  co_insurer_total_brokerage: d["Co-Insurer: Total Brokerage"],
  total_brokerage: Number(d["Total Brokerage"]),
  r_c_date: formatDate(d["R C Date"]),
  expiry_date: formatDate(d["Expiry Date"]),
  endorsement_number: clean(d["Endorsements: Endorsement Number"]),
  invoice_date: format(d.invoice_date, "yyyy-MM-dd"),
});

/** Keeps this insurer's current-year AF records, grouped by R C date. */
const indexAfRecords = (afRecords: any[], companyName?: string) => {
  const name = companyName?.toLowerCase();
  const year = String(new Date().getFullYear());
  const byDate = new Map<string, any[]>();

  for (const rec of afRecords) {
    if (rec.insurer_name?.toLowerCase() !== name) continue;
    if (!parseAfDate(rec.r_c_date).startsWith(year)) continue;

    const date = parseAfDate(rec.r_c_date);
    const accountKey = removeTrailingSuffixes(rec.account_name);
    if (date === "-") continue;

    const net_premium = rec.net_premium?.replace("INR", "").trim();
    const share_premium = rec.share_premium?.replace("INR", "").trim();
    const new_brokerage_amount = rec.new_brokerage_amount
      ?.replace("INR", "")
      .trim()
      .replace(/,/g, "");
    const entry = {
      ...rec,
      accountKey,
      net_premium,
      share_premium,
      new_brokerage_amount,
      r_c_date: parseAfDate(rec.r_c_date),
      transaction_date: parseAfDate(rec.transaction_date),
    };
    const bucket = byDate.get(accountKey);
    if (bucket) bucket.push(entry);
    else byDate.set(accountKey, [entry]);
  }

  return byDate;
};

const getStatus = (expected: number, received: number) => {
  if (round2(expected) === round2(received)) return "All Received";
  return expected > received ? "Excess Received" : "Short Received";
};

type MatchCandidate<T> = {
  af: T;
  priority: number;
  matchedOn: string[];
  dateDiff: number;
  brokerageDifference: number;
};

export const buildReportRows = (
  importRecords: any[],
  afRecords: any[],
  companyName?: string,
) => {
  const afByDate = indexAfRecords(afRecords, companyName);

  return importRecords.map((raw) => {
    const rec = mapImportRecord(raw);
    const accountKey = removeTrailingSuffixes(rec.insurer_name ?? "");

    let match: any;
    let matchedOn: string[] = [];

    const matches: MatchCandidate<
      typeof afByDate extends Map<any, (infer T)[]> ? T : never
    >[] = [];

    // Only AF records with the same R C date can be a match
    for (const af of afByDate.get(accountKey) ?? []) {
      if (rec.share_premium < 0 || rec.total_brokerage < 0) continue;

      const columns: string[] = [];

      const sharePremium = Number(af.share_premium?.replace(/,/g, "") ?? 0);

      const netPremium = Number(af.net_premium?.replace(/,/g, "") ?? 0);

      const newBrokerage = Number(af.new_brokerage_amount ?? 0);

      const totalBrokerage = Number(af.total_brokerage ?? 0);

      const brokerageDifference = Math.abs(newBrokerage - rec.total_brokerage);

      const afDate = af.transaction_date;

      const dateDiff = differenceInCalendarDays(rec.invoice_date, afDate);

      const validDate = dateDiff >= 0 && dateDiff <= 31;

      const policyMatch =
        !!rec.policy_number && af.policy_number === rec.policy_number;

      const endorsementMatch =
        !!rec.endorsement_number &&
        af.endorsement_number === rec.endorsement_number;

      // const accountMatch = !!accountKey && af.accountKey === accountKey;

      const rcDateMatch = af.r_c_date === rec.r_c_date;

      const premiumMatch =
        (Number.isFinite(netPremium) &&
          Math.round(netPremium) === rec.share_premium) ||
        Math.abs(Math.round(netPremium) - rec.share_premium) === 1;

      const sharePremiumMatch =
        (Number.isFinite(sharePremium) &&
          Math.round(sharePremium) === rec.share_premium) ||
        Math.abs(Math.round(sharePremium) - rec.share_premium) === 1;

      const brokerageMatch =
        Number.isFinite(newBrokerage) &&
        Number.isFinite(rec.total_brokerage) &&
        newBrokerage >= 0 &&
        rec.total_brokerage >= 0;

      const totalBrokerageMatch =
        Number.isFinite(totalBrokerage) &&
        Number.isFinite(rec.total_brokerage) &&
        totalBrokerage >= 0 &&
        rec.total_brokerage >= 0;

      if (policyMatch) columns.push("Policy Number");

      if (endorsementMatch) columns.push("Endorsement Number");

      if (rcDateMatch) {
        columns.push("R C Date");

        if (premiumMatch) {
          columns.push("Net Premium");
        } else if (sharePremiumMatch) {
          columns.push("Share Premium");
        }

        if (brokerageMatch) {
          columns.push("Closest New Brokerage Amount");
        } else if (totalBrokerageMatch) {
          columns.push("Closest Total Brokerage");
        }
      }

      if (validDate) {
        columns.push("Transaction Date");
      }

      if (!columns.length) continue;

      let priority = Infinity;

      if (policyMatch) {
        priority = validDate ? 1 : 4;
      }

      if (endorsementMatch) {
        priority = Math.min(priority, validDate ? 2 : 5);
      }

      if (rcDateMatch) {
        priority = Math.min(
          priority,
          (premiumMatch || sharePremiumMatch) && validDate ? 3 : 6,
        );

        if (brokerageMatch) {
          priority = Math.min(priority, 7);
        } else if (totalBrokerage) {
          priority = Math.min(priority, 7);
        }
      }

      matches.push({
        af,
        priority,
        matchedOn: [...columns, "Account Name"],
        dateDiff,
        brokerageDifference,
      });
    }

    matches.sort(
      (a, b) =>
        a.priority - b.priority ||
        a.brokerageDifference - b.brokerageDifference ||
        Math.abs(a.dateDiff) - Math.abs(b.dateDiff),
    );

    const bestMatch = matches[0];

    if (bestMatch) {
      match = bestMatch.af;
      matchedOn = bestMatch.matchedOn;
    }

    const received = match ? Number(match.new_brokerage_amount) : NaN;
    const hasAmount = !Number.isNaN(received);

    const afSharePremium = match
      ? Number(match.share_premium?.replace(/,/g, "") ?? 0)
      : NaN;

    const afNetPremium = match
      ? Number(match.net_premium?.replace(/,/g, "") ?? 0)
      : NaN;

    return {
      ...rec,
      af_opportunity_process_name: match?.opportunity_process_name,
      af_endorsement_case_number: match?.endorsement_case_number,
      af_installment_name: match?.installment_name,
      af_transaction_date: match?.transaction_date ?? "-",
      af_policy_number: match?.policy_number ?? "-",
      af_endorsement_number: match?.endorsement_number ?? "-",
      af_account_name: match?.account_name ?? "-",
      af_r_c_date: match?.r_c_date ?? "-",
      af_share_premium: Math.round(afSharePremium),
      af_net_premium: Math.round(afNetPremium),
      af_new_brokerage_amount: hasAmount ? received : "-",
      af_brokerage: match ? Math.round(match.total_brokerage) : "-",
      remaining: hasAmount ? round2(received - rec.total_brokerage) : "-",
      status:
        rec.share_premium < 0 || rec.total_brokerage < 0
          ? "Negative Invoice Amount"
          : match
            ? getStatus(rec.total_brokerage, received)
            : "Completely Pending",
      confidence:
        rec.share_premium < 0 || rec.total_brokerage < 0
          ? "Not Match"
          : match &&
              (matchedOn.includes("Policy Number") ||
                matchedOn.includes("Endorsement Number"))
            ? "Exact Match"
            : match
              ? "Probable Match"
              : "Not Match",
      matchedOn,
    };
  });
};

export type ReportRow = ReturnType<typeof buildReportRows>[number];

export const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const buildWorkbookBuffer = async (rows: ReportRow[]) => {
  // Loaded only when someone exports, so the page bundle stays small
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Report");

  sheet.columns = Object.entries(ApiFieldMap).map(([header, key]) => ({
    header,
    key: key as string,
    width: 30,
  }));
  sheet.addRows(rows);

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFD9E1F2" },
  };

  const side = { style: "thin" as const, color: { argb: "FFD4D4D4" } };

  [
    "af_opportunity_process_name",
    "af_endorsement_case_number",
    "af_installment_name",
    "af_transaction_date",
    "af_policy_number",
    "af_endorsement_number",
    "af_account_name",
    "af_r_c_date",
    "af_share_premium",
    "af_net_premium",
    "af_new_brokerage_amount",
    "af_total_brokerage",
  ].forEach((key) => {
    const column = sheet?.columns?.find((col) => col.key === key) as any;

    if (!column) {
      console.warn(`Column key not found: ${key}`);
      return;
    }

    column?.eachCell(function (cell: any, rawNumber: any) {
      if (rawNumber === 1) return;

      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F5F9" },
      };
      cell.border = { top: side, bottom: side, left: side, right: side };
    });
  });

  // sheet.getColumn(9).eachCell(function (cell, rawNumber) {
  //   if (rawNumber === 1) return;

  //   cell.fill = {
  //     type: "pattern",
  //     pattern: "solid",
  //     fgColor: { argb: "FFF1F5F9" },
  //   };
  //   cell.border = { top: side, bottom: side, left: side, right: side };
  // });

  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer;
};

export const reportFilename = (companyName = "company") =>
  `${companyName.toLowerCase().replaceAll(" ", "_")}_report_${Date.now()}.xlsx`;

export const arrayBufferToBase64 = (buffer: ArrayBuffer) => {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};
