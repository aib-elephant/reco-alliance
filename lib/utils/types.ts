import { IconBaseProps, IconType } from "react-icons";
import { ClassNameValue } from "tailwind-merge";
import { af_fields } from "../import/canonical-fields";

export type CreateCompany = {
  name: string;
  slug: string;
  status: string;
  senderEmails: string[];
  allowedDomains: string[];
};
export type Company = {
  _id: string;
  createdAt: Date;
  updateAt: Date;
} & CreateCompany;

export type Job = {
  _id: string;
  attachmentName: string;
  documentType: string;
  status: string;
  totalRows: number;
  tableCount?: number;
  savedTableRows?: number;
  successfulRows: number;
  failedRows: number;
};

export type CreateMappedField = {
  source_field: string;
  mapped_columns: { key: string; companyId: string }[];
  // deleted_keys: { key: string; companyId: string };
};

export type MappedField = {
  _id: string;
  source_field: string;
  mapped_columns: { key: string; companyId: string }[];
  deleted_keys: { key: string; companyId: string }[];
  createAt: Date;
  updatedAt: Date;
};

export type ButtonProps = {
  name: string;
  type: "button" | "link";
  onClick?: () => void;
  url?: string;
  className?: ClassNameValue;
  icon?: IconType;
  iconSize?: number;
  iconPosition?: "before" | "after";
  iconProps?: IconBaseProps;
  variant?: "filled" | "outlined";
  disabled?: boolean;
};

export type Connection = {
  _id: string;
  provider: "gmail" | "microsoft";
  mailboxAddress: string;
  documentType?: string;
  status: string;
  lastSyncedAt?: string;
};
export type EmailJob = {
  _id: string;
  companyId?: string;
  provider: string;
  attachmentName: string;
  status: string;
  mappingConfigId?: string;
  successfulRows: number;
  failedRows: number;
  isMailSend: boolean;
  createdAt: string;
};
export type Unmatched = {
  _id: string;
  sender?: string;
  subject?: string;
  lastError?: string;
};

export const normalizedFields = Object.fromEntries(
  af_fields.map((k) => [k, ""]),
);

// type normalizedDataFields = typeof normalizedFields;

export type afAPIFields = {
  policy_number: string;
  insurer_name: string;
  share_premium: string;
  co_insurer_total_brokerage: string;
  total_brokerage: string;
  r_c_date: string;
  expiry_date: string;
  account_name: string;
  transaction_date: string;
  endorsement_number: string;
};

export type afFieldsData = {
  "Policy Number": string;
  "Co-Insurer: Insurer Name": string;
  "Share Premium": string;
  "Co-Insurer: Total Brokerage": string;
  "Total Brokerage": string;
  "R C Date": string;
  "Expiry Date": string;
  "Endorsements: Endorsement Number": string;
  invoice_date: string | Date;
};

export type ImportedRecord = {
  _id: string;
  companyId: string;
  importJobId: string;
  documentType: string;
  recordKey: string;
  normalizedData: afFieldsData;
  rawData: Record<string, any>;
  source: {
    providerMessageId: string;
    attachmentName: string;
    sheetName: string;
    tableIndex: number;
    rowNumber: number;
    attachmentSha256: string;
  };
  mappingVersion: number;
};
