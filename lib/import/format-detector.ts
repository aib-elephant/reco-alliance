import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import { parse } from "csv-parse/sync";

export type DetectedFormat = {
  format: "csv" | "xlsx";
  fingerprint: string;
  sheetName?: string;
  headerRow: number;
  dataStartRow: number;
  delimiter?: string;
  headers: string[];
};

export function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function cleanCell(value: unknown): string {
  if (value == null) return "";

  if (typeof value === "object") {
    if ("text" in value) {
      return String(value.text ?? "").trim();
    }

    if ("result" in value) {
      return cleanCell(value.result);
    }

    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText
        .map((part: { text?: string }) => part.text ?? "")
        .join("")
        .trim();
    }
  }

  return String(value).trim();
}

function chooseHeaderRow(
  rows: string[][],
  preferredHeaders: string[] = [],
): { row: number; headers: string[] } {
  const known = new Set(preferredHeaders.map(normalizeHeader).filter(Boolean));

  let best: { row: number; headers: string[]; score: number } | undefined;

  rows.forEach((cells, index) => {
    const headers = cells.map(cleanCell);
    const populated = headers.filter(Boolean);
    const normalized = populated.map(normalizeHeader);

    const uniqueCount = new Set(normalized).size;
    const knownMatches = normalized.filter((h) => known.has(h)).length;

    // A real table header should contain several distinct column labels.
    const score =
      populated.length * 2 +
      uniqueCount * 2 +
      knownMatches * 10 -
      (populated.length - uniqueCount) * 5;

    if (
      populated.length >= 4 &&
      uniqueCount >= 4 &&
      (!best || score > best.score)
    ) {
      best = {
        row: index + 1,
        headers,
        score,
      };
    }
  });

  if (!best) {
    throw new Error("Could not identify a table header row");
  }

  return {
    row: best.row,
    headers: best.headers,
  };
}

function makeFingerprint(headers: string[]): string {
  const normalizedHeaders = headers
    .map((header) => normalizeHeader(header))
    .filter(Boolean);

  const counts = new Map<string, number>();

  for (const header of normalizedHeaders) {
    counts.set(header, (counts.get(header) ?? 0) + 1);
  }

  const duplicates = [...counts.entries()]
    .filter(([, count]) => count > 1)
    .map(([header, count]) => ({ header, count }));

  if (duplicates.length > 0) {
    console.error("Duplicate headers detected:", duplicates);
    console.error("Original headers:", headers);
    throw new Error("Duplicate normalized column headers");
  }

  if (normalizedHeaders.length < 2) {
    throw new Error("Not enough usable column headers");
  }

  return createHash("sha256")
    .update([...normalizedHeaders].sort().join("|"))
    .digest("hex");
}

function detectDelimiter(text: string): string {
  const candidates = [",", ";", "\t", "|"];
  const lines = text.split(/\r?\n/).filter(Boolean).slice(0, 10);

  let best = ",";
  let bestScore = -1;

  for (const delimiter of candidates) {
    try {
      const rows = parse(lines.join("\n"), {
        delimiter,
        relax_quotes: true,
        relax_column_count: true,
        skip_empty_lines: true,
      }) as string[][];

      const widths = rows.map((row) => row.length);
      const score =
        widths.filter((width) => width > 1).length * 10 -
        (Math.max(...widths) - Math.min(...widths));

      if (score > bestScore) {
        bestScore = score;
        best = delimiter;
      }
    } catch {
      // Try the next delimiter.
    }
  }

  return best;
}

function getExcelRowCells(
  sheet: ExcelJS.Worksheet,
  rowNumber: number,
): string[] {
  const cells: string[] = [];

  for (let colNumber = 1; colNumber <= sheet.columnCount; colNumber++) {
    const cell = sheet.getCell(rowNumber, colNumber);

    // Skip cells that belong to a merged range but aren't
    // the top-left (master) cell.
    if (cell.isMerged && cell.master.address !== cell.address) {
      cells.push("");
      continue;
    }

    cells.push(cleanCell(cell.value));
  }

  return cells;
}

export async function detectFileFormat(input: {
  fileName: string;
  buffer: Buffer;
  preferredHeaders?: string[];
}): Promise<DetectedFormat> {
  const extension = input.fileName.split(".").pop()?.toLowerCase();

  if (extension === "csv") {
    const text = input.buffer.toString("utf8").replace(/^\uFEFF/, "");
    const delimiter = detectDelimiter(text);

    const rows = parse(text, {
      delimiter,
      bom: true,
      relax_column_count: true,
      skip_empty_lines: true,
      to_line: 35,
    }) as string[][];

    const detected = chooseHeaderRow(rows, input.preferredHeaders);

    const cleanedHeaders = detected.headers
      .map((value) => cleanCell(value))
      .filter((value) => value.trim() !== "");

    return {
      format: "csv",
      fingerprint: makeFingerprint(cleanedHeaders),
      headerRow: detected.row,
      dataStartRow: detected.row + 1,
      delimiter,
      headers: detected.headers,
    };
  }

  if (extension === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(input.buffer as any);

    let best: (DetectedFormat & { score: number }) | undefined;

    let lastError: unknown;

    for (const sheet of workbook.worksheets) {
      const rows: string[][] = [];

      for (
        let rowNumber = 1;
        rowNumber <= Math.min(sheet.rowCount, 30);
        rowNumber++
      ) {
        rows.push(getExcelRowCells(sheet, rowNumber));
      }

      try {
        const detected = chooseHeaderRow(rows, input.preferredHeaders);

        const score = detected.headers.filter(Boolean).length;

        const cleanedHeaders = detected.headers
          .map((value) => cleanCell(value))
          .filter((value) => value.trim() !== "");

        if (!best || score > best.score) {
          best = {
            format: "xlsx",
            fingerprint: makeFingerprint(cleanedHeaders),
            sheetName: sheet.name,
            headerRow: detected.row,
            dataStartRow: detected.row + 1,
            headers: detected.headers,
            score,
          };
        }
      } catch (error) {
        // continue;
        lastError = error;

        console.error(
          `Excel detection failed for worksheet "${sheet.name}":`,
          error,
        );
      }
    }

    if (!best) {
      throw new Error(
        `No usable Excel table found. ${
          lastError instanceof Error
            ? lastError.message
            : String(lastError ?? "No header row detected")
        }`,
      );
    }

    const { score: _score, ...result } = best;
    return result;
  }

  throw new Error("Only CSV and XLSX files are supported");
}
