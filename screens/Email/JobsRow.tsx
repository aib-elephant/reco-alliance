"use client";
import Button from "@/components/Ui/Button";
import { updateJob } from "@/lib/mutations/mailerMutation";
import { EmailJob } from "@/lib/utils/types";
import { useRecoReport } from "@/lib/utils/useRecoReport";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import toast from "react-hot-toast";

const JobsRow = ({
  job,
  action,
  busy,
}: {
  job: EmailJob;
  action: (url: string, id: string) => void;
  busy: string;
}) => {
  const queryClient = useQueryClient();

  const importJobMutation = useMutation({
    mutationFn: async (data: any) => {
      await updateJob(job._id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["importJobs"] });
      toast.success("Job updated successfully!");
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to update job",
      );
    },
  });

  const { companyName, rows, sendToMail, isLoading, isError } = useRecoReport({
    companyId: job?.companyId!,
    recordId: job._id,
    onEmailSuccess: () => importJobMutation.mutate({ isMailSend: true }),
  });

  useEffect(() => {
    if (
      companyName &&
      rows.length > 1 &&
      !job.isMailSend &&
      job.status === "completed" &&
      !isLoading &&
      !isError
    ) {
      sendToMail("bhagvanshelake@allianceinsurance.in");
    }
  }, [companyName, rows, job]);

  return (
    <tr key={job._id} className="hover:bg-slate-50/80 transition-colors group">
      <td className="py-3.5 pl-4 pr-3 sm:pl-6 whitespace-nowrap capitalize">
        <p className="text-sm font-medium text-slate-900">
          {job.attachmentName}
        </p>
        <p className="text-xs text-slate-500">
          {job.provider} · {new Date(job.createdAt).toLocaleString()}
        </p>
      </td>
      <td className="px-3 py-3.5 whitespace-nowrap">
        <p className="text-sm font-medium text-slate-400 capitalize">
          {job.status}
        </p>
      </td>
      <td className="px-3 py-3.5 whitespace-nowrap">
        <p className="text-sm font-medium text-slate-400 capitalize">
          {job.successfulRows || 0} / {job.failedRows || 0} (success / failed)
        </p>
      </td>
      <td className="py-3.5 pl-3 pr-4 sm:pr-6 whitespace-nowrap">
        {job.status === "needs_review" &&
        job.companyId &&
        job.mappingConfigId ? (
          <Button
            type="link"
            name="Review Mapping"
            variant="filled"
            className="px-2 py-1 font-normal mr-3 text-xs"
            url={`/companies/${job.companyId}/mappings/${job.mappingConfigId}`}
          />
        ) : null}
        {["needs_review", "failed"].includes(job.status) && job.companyId ? (
          <Button
            type="button"
            name={busy === job._id ? "Retrying…" : "Retry"}
            className="px-2 py-1 font-normal mr-3 text-xs"
            disabled={Boolean(busy)}
            onClick={() =>
              void action(`/api/email/imports/${job._id}/retry`, job._id)
            }
          />
        ) : null}
        {["partially_completed", "completed"].includes(job.status) &&
        job.companyId ? (
          <Button
            type="link"
            name={"Report"}
            className="px-2 py-1 font-normal mr-3 text-xs"
            disabled={Boolean(busy)}
            variant="filled"
            url={`/companies/${job.companyId}/report/${job._id}`}
          />
        ) : null}
        <Button
          type="link"
          name={"View File"}
          className="px-2 py-1 font-normal mr-3 text-xs"
          disabled={Boolean(busy)}
          url={`/imports/${job._id}`}
        />
      </td>
    </tr>
  );
};

export default JobsRow;
