import { connectDB } from "@/lib/db/mongoose";
import Company from "@/models/Company";
import { NextResponse } from "next/server";

type Params = {
  params: Promise<{ companyId: string }>;
};

export async function GET(_req: Request, { params }: Params) {
  try {
    await connectDB();

    const { companyId } = await params;

    if (!companyId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 404 });
    }

    const company = await Company.findById(companyId);

    return NextResponse.json(
      {
        success: true,
        data: company,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("GET /api/companies error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch companies" },
      { status: 400 },
    );
  }
}
