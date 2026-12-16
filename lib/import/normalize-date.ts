export function normalizeDate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  // ExcelJS may return an actual Date object
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;

    const year = value.getUTCFullYear();
    const month = String(value.getUTCMonth() + 1).padStart(2, "0");
    const day = String(value.getUTCDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  const input = String(value).trim();

  // Already in yyyy-mm-dd format
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [year, month, day] = input.split("-").map(Number);

    if (!isValidDate(year, month, day)) return null;

    return input;
  }

  // Convert dd/mm/yyyy to yyyy-mm-dd
  const match = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);

  if (match) {
    const [, dayStr, monthStr, yearStr] = match;

    const day = Number(dayStr);
    const month = Number(monthStr);
    const year = Number(yearStr);

    if (!isValidDate(year, month, day)) return null;

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  return null;
}

function isValidDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
