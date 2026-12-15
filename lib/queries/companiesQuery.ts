import { api } from "../db/api";
import { Company } from "../utils/types";

export const getCompanies = async () =>
  api<{ success: boolean; count: number; data: Company[] }>("/api/companies");

export const getCompany = async (id: string) =>
  api<{ success: boolean; data: Company }>(`/api/companies/${id}`);
