import { connectDB } from "@/lib/db/mongoose";
import { ImportedRecord } from "@/models/ImportedRecord";
import { NextResponse } from "next/server";

type Params = {
  params: Promise<{ companyId: string; recordId: string }>;
};

export async function GET(_req: Request, { params }: Params) {
  try {
    await connectDB();
    const { companyId, recordId } = await params;

    if (!companyId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 404 });
    }

    const importedRecords = await ImportedRecord.find({
      companyId,
      importJobId: recordId,
    });

    return NextResponse.json(
      { success: true, count: importedRecords.length, data: importedRecords },
      { status: 200 },
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
