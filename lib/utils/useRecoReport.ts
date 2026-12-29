import { useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { getCompany } from "@/lib/queries/companiesQuery";
import { getAfData, getRecords } from "@/lib/queries/recordsQuery";
import {
  arrayBufferToBase64,
  buildReportRows,
  buildWorkbookBuffer,
  reportFilename,
  XLSX_TYPE,
} from "@/screens/Report/reportUtils";
import { sendReportEmail } from "@/lib/mutations/mailerMutation";

const STALE_TIME = 5 * 60 * 1000;

interface UseRecoReportProps {
  companyId: string;
  recordId: string;
  onEmailSuccess?: () => void;
}

export function useRecoReport({
  companyId,
  recordId,
  onEmailSuccess,
}: UseRecoReportProps) {
  // Queries
  const companyQuery = useQuery({
    queryKey: ["companies", companyId],
    queryFn: () => getCompany(companyId),
    staleTime: STALE_TIME,
    enabled: !!companyId,
  });

  const importQuery = useQuery({
    queryKey: ["importRecords", companyId, recordId],
    queryFn: () => getRecords(companyId, recordId),
    staleTime: STALE_TIME,
    enabled: !!companyId && !!recordId,
  });

  const afQuery = useQuery({
    queryKey: ["afRecords"],
    queryFn: getAfData,
    staleTime: STALE_TIME,
  });

  // Report data
  const companyName = companyQuery.data?.data?.name;

  const rows = useMemo(
    () =>
      buildReportRows(
        importQuery.data?.data ?? [],
        afQuery.data?.data ?? [],
        companyName,
      ),
    [importQuery.data, afQuery.data, companyName],
  );

  // Email mutation
  const emailMutation = useMutation({
    mutationFn: async (to: string) => {
      const buffer = await buildWorkbookBuffer(rows);

      return sendReportEmail({
        to,
        subject: `${companyName} - RECO Report`,
        html: "<p>Hi,</p><p>Please find the RECO report attached.</p>",
        attachments: [
          {
            filename: reportFilename(companyName),
            content: arrayBufferToBase64(buffer),
            encoding: "base64",
            contentType: XLSX_TYPE,
          },
        ],
      });
    },
    onSuccess: () => {
      toast.success("Email sent successfully!");
      onEmailSuccess?.();
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to send email",
      );
    },
  });

  // Send email
  const sendToMail = (to: string) => {
    if (!emailMutation.isPending) {
      emailMutation.mutate(to);
    }
  };

  return {
    // Data
    companyName,
    rows,

    // Query states
    companyQuery,
    importQuery,
    afQuery,

    isLoading:
      companyQuery.isLoading || importQuery.isLoading || afQuery.isLoading,

    isError: companyQuery.isError || importQuery.isError || afQuery.isError,

    // Email
    sendToMail,
    isSending: emailMutation.isPending,
    emailError: emailMutation.error,
  };
}
