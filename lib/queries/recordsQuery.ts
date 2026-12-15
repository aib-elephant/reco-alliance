import { api } from "../db/api";
import { afAPIFields, ImportedRecord } from "../utils/types";

export const getRecords = async (id: string, recordId: string) =>
  api<{ count: number; success: boolean; data: ImportedRecord[] }>(
    `/api/companies/${id}/records/${recordId}`,
  );

export const getAfData = async () =>
  api<{ success: boolean; data: afAPIFields[] }>(`/api/af`);
