import { connectDB } from "@/lib/db/mongoose";
import { ImportJob } from "@/models/ImportJob";
import { NextResponse } from "next/server";

type Params = {
  params: Promise<{ id: string }>;
};

export async function PUT(req: Request, { params }: Params) {
  try {
    await connectDB();
    const { id } = await params;

    if (!id) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const body = await req.json();

    const { isMailSend } = body;

    const updatedJob = await ImportJob.findByIdAndUpdate(id, {
      isMailSend,
    });

    return NextResponse.json(
      { success: true, message: "Job updated successfully!", data: updatedJob },
      { status: 200 },
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
