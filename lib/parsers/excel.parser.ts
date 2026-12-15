import ExcelJS from "exceljs";
import { buildFirstTable, isPresent, type ParsedTable } from "./table-utils";

function cellValue(value: ExcelJS.CellValue): unknown {
  if (value && typeof value === "object" && !(value instanceof Date)) {
    if ("result" in value) return cellValue(value.result as ExcelJS.CellValue);
    if ("text" in value) return value.text;
    if ("richText" in value)
      return value.richText.map((part) => part.text).join("");
  }
  return value;
}

/**
 * Read only the FIRST report table on the selected worksheet. Existing mappings
 * supply the correct header row (8 for new_india_invoice.xlsx). Other worksheets,
 * second table headers and tax-summary rows are never imported.
 */

export async function parseExcelTables(
  buffer: Buffer,
  options: {
    headerRow?: number;
    dataStartRow?: number;
    sheetName?: string;
    stopAtLabels?: string[];
  } = {},
): Promise<ParsedTable[]> {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.load(
    buffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
  );

  const sheet = options.sheetName
    ? workbook.getWorksheet(options.sheetName)
    : workbook.worksheets[0];

  if (!sheet) {
    throw new Error(
      `Worksheet "${options.sheetName ?? "first"}" was not found`,
    );
  }

  const headerRowNumber = options.headerRow ?? 1;
  const dataStartRow = options.dataStartRow ?? headerRowNumber + 1;
  const header = sheet.getRow(headerRowNumber);

  const columnCount = Math.max(sheet.columnCount, header.cellCount);

  const headers = Array.from({ length: columnCount }, (_, index) =>
    String(cellValue(header.getCell(index + 1).value) ?? "").trim(),
  );

  if (!headers.some(Boolean)) {
    throw new Error(
      `No headers found in "${sheet.name}" row ${headerRowNumber}`,
    );
  }

  const normalize = (value: unknown) =>
    String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

  const normalizedHeaders = new Set(headers.map(normalize).filter(Boolean));

  const headerKeywords =
    /\b(invoice|policy|endorsement|date|amount|brokerage|commission|premium|insurer|insured|gst|cgst|sgst|igst|tax|number|no)\b/i;

  const isHeaderRow = (values: unknown[]) => {
    const labels = [
      ...new Set(
        values
          .filter(isPresent)
          .map((value) => String(value).trim())
          .filter(Boolean),
      ),
    ];

    if (labels.length < 3) return false;

    // All cells in a header row should be text.
    if (
      !labels.every(
        (value) => typeof value === "string" && /[a-z]/i.test(value),
      )
    ) {
      return false;
    }

    const candidateHeaders = new Set(labels.map(normalize).filter(Boolean));

    // Detect repeated headers, including headers expanded by merged cells.
    const matchingHeaders = [...candidateHeaders].filter((value) =>
      normalizedHeaders.has(value),
    );

    const overlap =
      matchingHeaders.length /
      Math.max(1, Math.min(candidateHeaders.size, normalizedHeaders.size));

    if (overlap >= 0.6) {
      return true;
    }

    // Detect a different table header using generic column-name keywords.
    const keywordMatches = labels.filter((value) =>
      headerKeywords.test(value),
    ).length;

    return keywordMatches >= 3 && keywordMatches / labels.length >= 0.4;
  };

  const rows: Array<{ rowNumber: number; values: unknown[] }> = [];

  const lastRowNumber = Math.max(
    sheet.rowCount,
    sheet.actualRowCount,
    sheet.lastRow?.number ?? 0,
  );

  let dataStarted = false;
  const isMergedContinuationRow = (rowNumber: number): boolean => {
    const row = sheet.getRow(rowNumber);
    let hasData = false;

    for (let column = 1; column <= columnCount; column++) {
      const cell = row.getCell(column);

      if (!isPresent(cell.value)) continue;

      hasData = true;

      // A non-merged cell means this row contains independent data.
      if (!cell.isMerged) {
        return false;
      }

      const masterRow = cell.master?.row ?? rowNumber;

      // The merge must originate from an earlier row.
      if (Number(masterRow) >= rowNumber) {
        return false;
      }
    }

    return hasData;
  };

  for (let rowNumber = dataStartRow; rowNumber <= lastRowNumber; rowNumber++) {
    const row = sheet.getRow(rowNumber);

    const values = Array.from(
      { length: Math.max(columnCount, row.cellCount) },
      (_, index) => cellValue(row.getCell(index + 1).value),
    );

    if (!values.some(isPresent)) {
      continue;
    }

    if (isHeaderRow(values)) {
      // Some Excel reports repeat the original header immediately
      // before the first transaction.
      if (!dataStarted) {
        continue;
      }

      // A subsequent header indicates another table.
      break;
    }

    dataStarted = true;

    if (isMergedContinuationRow(rowNumber)) {
      continue;
    }

    rows.push({
      rowNumber,
      values,
    });
  }

  return [
    buildFirstTable(
      sheet.name,
      headerRowNumber,
      headers,
      rows,
      options.stopAtLabels,
    ),
  ];
}

// Backward-compatible export used by existing imports.
export const parseExcel = parseExcelTables;
