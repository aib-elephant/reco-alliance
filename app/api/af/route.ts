import { parse } from "csv-parse/sync";
import { readFile } from "fs/promises";
import { NextResponse } from "next/server";
import path from "path";

export async function GET() {
  try {
    const filePath = path.join(
      process.cwd(),
      "public",
      "data",
      // "Finance_Reco_Report_2025-2026-2026-11-18-20-57-11.csv",
      "Finance_Reco_Report_2026-2027.csv",
    );

    const csvData = await readFile(filePath, "utf-8");

    const records = parse(csvData, {
      columns: true,
      skip_empty_lines: true,
      bom: true,
      trim: true,
    });

    const requiredRecords = records.map((rc: any) => ({
      policy_number: rc["Policy Number"],
      insurer_name: rc["Co-Insurer: Insurer Name"],
      share_premium: rc["Share Premium"],
      co_insurer_total_brokerage: rc["Co-Insurer: Total Brokerage"],
      total_brokerage: rc["Total Brokerage"],
      r_c_date: rc["R C Date"],
      transaction_date: rc["Transaction Date"],
      expiry_date: rc["Expiry Date"],
      account_name: rc["Policy: Opportunity: Account Name: Account Name"],
      endorsement_number: rc["Endorsements: Endorsement Number"],
      net_premium: rc["Net Premium"],
      new_brokerage_amount: rc["New Brokerage Amount"],
      opportunity_process_name: rc["Opportunity Process: Name"],
      endorsement_case_number: rc["Endorsements: Case Number"],
      installment_name: rc["Policy Premium Installments: Installment Name"],
    }));

    return NextResponse.json(
      { success: true, data: requiredRecords },
      { status: 200 },
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 },
    );
  }
}
