import { NextResponse } from "next/server";
import { sendMail } from "@/lib/mailer";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const { to, subject, html, cc, attachments } = body;

    if (!to || !subject || !html) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    await sendMail({
      to,
      subject,
      html,
      cc,
      attachments,
    });

    return NextResponse.json({
      success: true,
      message: "Mail sent successfully",
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json({ error: "Failed to send mail" }, { status: 500 });
  }
}
