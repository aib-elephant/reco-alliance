import { api } from "../db/api";

export const sendReportEmail = (data: any) =>
  api("/api/send-mail", {
    method: "POST",
    data,
  });

export const updateJob = (id: string, data: any) =>
  api(`/api/email/jobs/${id}`, {
    method: "PUT",
    data,
  });
