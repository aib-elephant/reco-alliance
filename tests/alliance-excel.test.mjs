import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { detectFileFormat } from "../lib/import/format-detector.ts";
import { parseExcelTables } from "../lib/parsers/excel.parser.ts";
import { rowsWithPolicyNumber } from "../lib/parsers/table-utils.ts";

const fileName = "ALLIANCE_INSURANCE_BROKERS_PVT_LTD-Oct_2026.xlsx";
const filePath = new URL("./fixtures/alliance-oct-2026.xlsx", import.meta.url);

test("Alliance workbook detects the transaction header row", async () => {
  const buffer = await readFile(filePath);
  const detected = await detectFileFormat({ fileName, buffer });

  assert.equal(detected.format, "xlsx");
  assert.equal(detected.sheetName, "Sheet1");
  assert.equal(detected.headerRow, 15);
  assert.equal(detected.dataStartRow, 16);
  assert.ok(detected.headers.includes("Policy Number"));
  assert.ok(detected.headers.includes("Premium"));
  assert.ok(detected.headers.includes("Commission"));
});

test("Alliance parser imports only detail rows from the first table", async () => {
  const buffer = await readFile(filePath);
  const detected = await detectFileFormat({ fileName, buffer });
  const [table] = await parseExcelTables(buffer, {
    headerRow: detected.headerRow,
    dataStartRow: detected.dataStartRow,
    sheetName: detected.sheetName,
  });

  assert.equal(table.headerRow, 15);
  assert.equal(table.rows.at(-1)?.rowType, "grand_total");
  assert.equal(table.rows.at(-1)?.rowNumber, 69);
  assert.equal(
    table.rows.some((row) => row.rowNumber >= 71),
    false,
  );

  const policyRows = rowsWithPolicyNumber(table, {
    approvedMappings: { "Policy Number": ["Policy Number"] },
  });

  assert.equal(policyRows.length, 26);
  assert.equal(policyRows[0].rowNumber, 17);
  assert.equal(policyRows.at(-1).rowNumber, 67);
  assert.equal(
    policyRows.some((row) => row.rowType !== "detail"),
    false,
  );

  // Preserve reversals/negative transactions exactly as supplied.
  assert.equal(
    policyRows.find((row) => row.rowNumber === 57).rawData.Premium,
    -289551,
  );
  assert.equal(
    policyRows.find((row) => row.rowNumber === 65).rawData.Commission,
    -918,
  );
});
