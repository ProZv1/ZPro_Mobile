import type {
  CellEventEntry,
  EventTagChoice,
  ExtractedFocusItem,
  PlannerRow,
  PlannerTable,
  SessionSlot,
} from '../types/models';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(iso.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
  return dt;
}

export function addDaysISO(iso: string, delta: number): string {
  const base = parseISODate(iso) ?? new Date();
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + delta);
  return toISODate(next);
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function getWeekdayName(iso: string): string {
  const dt = parseISODate(iso);
  return dt ? WEEKDAYS[dt.getDay()] : '';
}

export function formatShortDate(iso: string): string {
  const dt = parseISODate(iso);
  if (!dt) return iso;
  return `${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]}`;
}

export function formatFriendlyDate(iso: string): string {
  const dt = parseISODate(iso);
  if (!dt) return iso;
  return `${WEEKDAYS[dt.getDay()]}, ${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

/**
 * Smart date normalizer:
 * Understands:
 *  - ISO "2026-12-13"
 *  - Bare day number "1" .. "31" (uses reference year & month)
 *  - Slash/dash dates "12/12" or "12/12/2026"
 *  - Month name dates "12 Dec" or "Dec 12"
 */
export function normalizeRowDate(
  raw: string,
  baseYear: number,
  baseMonth: number
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Already ISO
  const isoParsed = parseISODate(trimmed);
  if (isoParsed) return toISODate(isoParsed);

  // 2. Bare day number e.g. "1" .. "31"
  if (/^\d{1,2}$/.test(trimmed)) {
    const day = Number(trimmed);
    if (day < 1 || day > 31) return null;
    const dt = new Date(baseYear, baseMonth - 1, day);
    if (dt.getMonth() === baseMonth - 1 && dt.getDate() === day) {
      return toISODate(dt);
    }
    return null;
  }

  // 3. DD/MM or DD/MM/YYYY
  const slashMatch = /^(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?$/.exec(trimmed);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    let y = slashMatch[3] ? Number(slashMatch[3]) : baseYear;
    if (y < 100) y += 2000;
    const day = a > 12 ? a : b > 12 ? b : a;
    const month = a > 12 ? b : b > 12 ? a : b;
    const dt = new Date(y, month - 1, day);
    if (dt.getMonth() === month - 1 && dt.getDate() === day) {
      return toISODate(dt);
    }
  }

  // 4. Month name format e.g. "12 Dec" or "Dec 12"
  const lower = trimmed.toLowerCase();
  for (let i = 0; i < SHORT_MONTHS.length; i++) {
    const mName = SHORT_MONTHS[i].toLowerCase();
    if (lower.includes(mName)) {
      const dayMatch = /\b(\d{1,2})\b/.exec(lower);
      const yearMatch = /\b(20\d{2})\b/.exec(lower);
      if (dayMatch) {
        const y = yearMatch ? Number(yearMatch[1]) : baseYear;
        const d = Number(dayMatch[1]);
        const dt = new Date(y, i, d);
        if (dt.getMonth() === i && dt.getDate() === d) {
          return toISODate(dt);
        }
      }
    }
  }

  return null;
}

/**
 * Formats a row date as "DD Mon" (e.g., "12 Dec", "23 Dec") in the teal Date column.
 */
export function formatTableDateCell(raw: string, baseYear: number, baseMonth: number): string {
  const iso = normalizeRowDate(raw, baseYear, baseMonth);
  if (!iso) return raw;
  const dt = parseISODate(iso);
  if (!dt) return raw;
  return `${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]}`;
}

/**
 * Auto-roll forward a Type 3 Rolling 7-Day Deadlines & Events Calendar table
 * so Row 1 is always `todayISO` and Rows 2..7 are the next 6 consecutive days.
 * Old dates (< todayISO) drop off; matching future dates preserve all their selected tags.
 */
export function rollForwardDeadlinesTable(
  table: PlannerTable,
  todayISO: string
): PlannerTable {
  if (table.type !== 'rolling_deadlines') return table;

  const targetDates = Array.from({ length: 7 }, (_, i) => addDaysISO(todayISO, i));

  const alreadyAligned =
    table.rows.length === 7 &&
    table.rows.every(
      (r, idx) => normalizeRowDate(r.date, table.baseYear, table.baseMonth) === targetDates[idx]
    );

  if (alreadyAligned) return table;

  const byDate = new Map<string, PlannerRow>();
  for (const row of table.rows) {
    const norm = normalizeRowDate(row.date, table.baseYear, table.baseMonth);
    if (norm && !byDate.has(norm)) {
      byDate.set(norm, row);
    }
  }

  const todayDt = parseISODate(todayISO) ?? new Date();
  const nextRows: PlannerRow[] = targetDates.map((iso) => {
    const existing = byDate.get(iso);
    if (existing) {
      const nextEventCells: Record<string, CellEventEntry[]> = { ...(existing.eventCells ?? {}) };
      for (const c of table.columns) {
        if (!nextEventCells[c.id]) nextEventCells[c.id] = [];
      }
      return {
        ...existing,
        date: iso,
        dayLabel: undefined,
        eventCells: nextEventCells,
      };
    }

    const emptyCells: Record<string, []> = {};
    const emptyEvents: Record<string, CellEventEntry[]> = {};
    for (const c of table.columns) {
      emptyCells[c.id] = [];
      emptyEvents[c.id] = [];
    }
    return {
      id: `roll-${table.id}-${iso}`,
      date: iso,
      cells: emptyCells,
      eventCells: emptyEvents,
    };
  });

  return {
    ...table,
    baseYear: todayDt.getFullYear(),
    baseMonth: todayDt.getMonth() + 1,
    rows: nextRows,
  };
}

/**
 * Smart Today's Focus Auto-Extractor:
 * Scans BOTH Classic 7-Day Schedule tables AND Rolling 7-Day Deadlines calendars,
 * matches normalized dates against `targetDateISO`, and returns live-synced items.
 */
export function extractItemsForDate(
  tables: PlannerTable[],
  targetDateISO: string,
  eventTagChoices: EventTagChoice[]
): ExtractedFocusItem[] {
  const results: ExtractedFocusItem[] = [];
  const choiceMap = new Map(eventTagChoices.map((c) => [c.id, c]));

  for (const table of tables) {
    if (table.type === 'cycle' || table.type === 'weekly_overview') continue;

    for (const row of table.rows) {
      const resolvedISO = normalizeRowDate(row.date, table.baseYear, table.baseMonth);
      if (resolvedISO !== targetDateISO) continue;

      if (table.type === 'rolling_deadlines') {
        for (const col of table.columns) {
          const entries = row.eventCells?.[col.id] ?? [];
          for (const entry of entries) {
            const choice = choiceMap.get(entry.choiceId);
            if (!choice) continue;
            results.push({
              kind: 'event',
              tableId: table.id,
              tableTitle: table.title,
              tableType: table.type,
              rowId: row.id,
              columnId: col.id,
              subjectName: col.name,
              subjectColor: col.color,
              itemId: entry.id,
              text: choice.label,
              status: entry.status,
              eventColor: choice.color,
            });
          }
        }
      } else {
        for (const col of table.columns) {
          const tasks = row.cells[col.id] ?? [];
          for (const task of tasks) {
            results.push({
              kind: 'task',
              tableId: table.id,
              tableTitle: table.title,
              tableType: table.type,
              rowId: row.id,
              columnId: col.id,
              subjectName: col.name,
              subjectColor: col.color,
              itemId: task.id,
              text: task.text,
              status: task.status,
            });
          }
        }
      }
    }
  }

  return results;
}

/**
 * Finds all Classic Schedule rows matching `targetDateISO` so quick-add inside
 * Today's Focus syncs directly back into the matching planner table cell.
 */
export function findMatchingTaskRowsForDate(
  tables: PlannerTable[],
  targetDateISO: string
): Array<{ table: PlannerTable; rowId: string }> {
  const matches: Array<{ table: PlannerTable; rowId: string }> = [];
  for (const table of tables) {
    if (table.type !== 'classic_schedule') continue;
    for (const row of table.rows) {
      if (normalizeRowDate(row.date, table.baseYear, table.baseMonth) === targetDateISO) {
        matches.push({ table, rowId: row.id });
      }
    }
  }
  return matches;
}

export function getCurrentSessionSlot(): SessionSlot {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}
