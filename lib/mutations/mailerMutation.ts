import { api } from "../db/api";

export const sendReportEmail = (data: any) =>
  api("/api/send-mail", {
    method: "POST",
    data,
  });
