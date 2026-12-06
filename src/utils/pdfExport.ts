import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import type { DateKey, DiaryEntry, DiaryImage, ThemeId, TodoItem } from '../types/models';
import {
  WEEKDAY_HEADERS,
  formatDateKey,
  formatShortDateLabel,
  getDaysInMonth,
  getMonthGrid,
  getMonthNameEn,
  pad2,
} from './date';
import { computeDayTodoState, sortTodos } from './todoStatus';

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const MARGIN_MM = 16;
const CONTENT_WIDTH_MM = A4_WIDTH_MM - MARGIN_MM * 2; // 178mm
const CONTENT_HEIGHT_MM = A4_HEIGHT_MM - MARGIN_MM * 2; // 265mm
const RENDER_WIDTH_PX = 680; // Maps to 178mm cleanly at scale=2 (~192 DPI)

interface PdfDayRecord {
  dateKey: DateKey;
  diary?: DiaryEntry;
  todos: TodoItem[];
  images: DiaryImage[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createHiddenHost(): HTMLDivElement {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = `${RENDER_WIDTH_PX}px`;
  host.style.background = '#ffffff';
  host.style.color = '#2d3b49';
  host.style.fontFamily =
    "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif";
  document.body.appendChild(host);
  return host;
}

async function renderNodeToCanvas(node: HTMLElement): Promise<HTMLCanvasElement> {
  return html2canvas(node, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
  });
}

function buildCalendarPageElement(
  year: number,
  month: number,
  theme: ThemeId,
  diaries: Record<DateKey, DiaryEntry>,
  todosByDate: Record<DateKey, TodoItem[]>
): HTMLElement {
  const accent = theme === 'bordeaux' ? '#882639' : '#3879ad';
  const headBg = theme === 'bordeaux' ? '#f8eff1' : '#ebf4fc';
  const cells = getMonthGrid(year, month, '');

  const wrap = document.createElement('div');
  wrap.style.width = `${RENDER_WIDTH_PX}px`;
  wrap.style.padding = '12px';
  wrap.style.boxSizing = 'border-box';
  wrap.style.background = '#fdfcf9';

  const headerRows = WEEKDAY_HEADERS.map(
    (w) =>
      `<th style="padding:8px 4px;border:1px solid #c9cfd6;background:${headBg};font-size:12px;color:#333;">${w.zh}/${w.en}</th>`
  ).join('');

  const rowsHtml: string[] = [];
  for (let r = 0; r < cells.length; r += 7) {
    const slice = cells.slice(r, r + 7);
    const tds = slice
      .map((cell) => {
        const diary = diaries[cell.dateKey];
        const todos = todosByDate[cell.dateKey] ?? [];
        const todoState = computeDayTodoState(todos);
        const hasDiary = Boolean(diary?.content.trim());
        const opacity = cell.isCurrentMonth ? '1' : '0.35';
        const todoBadge =
          todoState.kind === 'all_done'
            ? `<span style="display:inline-block;padding:1px 6px;border-radius:99px;background:#e6f6f0;color:#3d9276;font-size:10px;font-weight:700;">✓ 全完</span>`
            : todoState.kind === 'partial'
              ? `<span style="display:inline-block;padding:1px 6px;border-radius:99px;background:${headBg};color:${accent};font-size:10px;">${todoState.completed}/${todoState.total}</span>`
              : '';
        const diaryTag = hasDiary
          ? `<div style="margin-top:6px;font-size:10px;color:#6c757d;line-height:1.35;max-height:28px;overflow:hidden;">${escapeHtml(
              diary!.content.trim().slice(0, 14)
            )}</div>`
          : '';

        return `<td style="vertical-align:top;height:88px;padding:6px;border:1px solid #d5dbe2;opacity:${opacity};">
          <div style="font-size:11px;font-weight:700;color:#495057;">${pad2(cell.month)}/${pad2(cell.day)}</div>
          ${diaryTag}
          <div style="margin-top:6px;">${todoBadge}</div>
        </td>`;
      })
      .join('');
    rowsHtml.push(`<tr>${tds}</tr>`);
  }

  wrap.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid ${accent};padding-bottom:8px;margin-bottom:14px;">
      <div style="font-size:24px;font-weight:700;letter-spacing:0.06em;color:${accent};">MY ${getMonthNameEn(month)}</div>
      <div style="font-size:15px;color:#555;font-weight:600;">${year} 年 ${pad2(month)} 月</div>
    </div>
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;">
      <thead><tr>${headerRows}</tr></thead>
      <tbody>${rowsHtml.join('')}</tbody>
    </table>
    <div style="margin-top:12px;font-size:11px;color:#777;text-align:right;">日历待办手账 · 月度归档</div>
  `;

  return wrap;
}

function buildDayBlocks(record: PdfDayRecord, accent: string): HTMLElement[] {
  const blocks: HTMLElement[] = [];
  const dateHeaderHtml = `<div style="font-size:15px;font-weight:700;color:${accent};border-bottom:1px dashed #d5dbe2;padding-bottom:4px;margin-bottom:8px;">${formatShortDateLabel(record.dateKey)}</div>`;

  // Split diary text into chunks (~320 chars per block) so very long diaries flow cleanly across pages
  const diaryParagraphs: string[] = [];
  const rawDiary = record.diary?.content.trim() ?? '';
  if (rawDiary) {
    const lines = rawDiary.split(/\n+/);
    for (const line of lines) {
      if (line.length <= 320) {
        diaryParagraphs.push(line);
      } else {
        for (let i = 0; i < line.length; i += 320) {
          diaryParagraphs.push(line.slice(i, i + 320));
        }
      }
    }
  }

  const contentUnits: string[] = [];
  for (const p of diaryParagraphs) {
    contentUnits.push(
      `<p style="margin:0 0 6px;font-size:13px;line-height:1.7;color:#2b3035;white-space:pre-wrap;">${escapeHtml(p)}</p>`
    );
  }
  for (const img of record.images) {
    contentUnits.push(
      `<div style="margin:8px 0;"><img src="${img.dataUrl}" style="max-width:100%;max-height:260px;border-radius:8px;border:1px solid #e0e4e8;display:block;" /></div>`
    );
  }
  for (const todo of sortTodos(record.todos)) {
    const mark = todo.completed ? '☑' : '☐';
    const textStyle = todo.completed
      ? 'text-decoration:line-through;color:#8a929a;'
      : 'color:#2b3035;';
    contentUnits.push(
      `<div style="font-size:12.5px;line-height:1.6;margin:3px 0;${textStyle}"><span style="color:${accent};margin-right:6px;">${mark}</span>${escapeHtml(todo.title)}</div>`
    );
  }

  if (contentUnits.length === 0) return blocks;

  // Bind date heading to its first content block (orphan-heading prevention per PRD 3.4)
  const firstEl = document.createElement('div');
  firstEl.style.width = `${RENDER_WIDTH_PX}px`;
  firstEl.style.padding = '10px 8px 4px';
  firstEl.style.boxSizing = 'border-box';
  firstEl.innerHTML = dateHeaderHtml + contentUnits[0];
  blocks.push(firstEl);

  for (let i = 1; i < contentUnits.length; i++) {
    const unitEl = document.createElement('div');
    unitEl.style.width = `${RENDER_WIDTH_PX}px`;
    unitEl.style.padding = '2px 8px';
    unitEl.style.boxSizing = 'border-box';
    unitEl.innerHTML = contentUnits[i];
    blocks.push(unitEl);
  }

  return blocks;
}

/**
 * Exports the specified month's notebook to an A4 portrait PDF:
 * - Page 1: Monthly calendar
 * - Following pages: Non-empty daily diary/image/todo records (routines explicitly excluded)
 * - Fixed 16mm margins, scale=2 rendering, orphan-heading protection
 */
export async function exportMonthNotebookPdf(params: {
  year: number;
  month: number;
  theme: ThemeId;
  diaries: Record<DateKey, DiaryEntry>;
  todosByDate: Record<DateKey, TodoItem[]>;
  imagesByDate: Record<DateKey, DiaryImage[]>;
}): Promise<{ activeDayCount: number; filename: string }> {
  const { year, month, theme, diaries, todosByDate, imagesByDate } = params;
  const accent = theme === 'bordeaux' ? '#882639' : '#3879ad';

  const daysCount = getDaysInMonth(year, month);
  const activeDays: PdfDayRecord[] = [];
  for (let d = 1; d <= daysCount; d++) {
    const dateKey = formatDateKey(year, month, d);
    const diary = diaries[dateKey];
    const todos = todosByDate[dateKey] ?? [];
    const images = imagesByDate[dateKey] ?? [];
    if (diary?.content.trim() || todos.length > 0 || images.length > 0) {
      activeDays.push({ dateKey, diary, todos, images });
    }
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const host = createHiddenHost();
  try {
    // Page 1: Calendar page
    const calNode = buildCalendarPageElement(year, month, theme, diaries, todosByDate);
    host.appendChild(calNode);
    const calCanvas = await renderNodeToCanvas(calNode);
    const calImgHeightMm = Math.min(
      CONTENT_HEIGHT_MM,
      (calCanvas.height * CONTENT_WIDTH_MM) / calCanvas.width
    );
    pdf.addImage(
      calCanvas.toDataURL('image/png'),
      'PNG',
      MARGIN_MM,
      MARGIN_MM,
      CONTENT_WIDTH_MM,
      calImgHeightMm
    );
    host.innerHTML = '';

    // Subsequent pages: Daily entries (skipping empty days)
    if (activeDays.length > 0) {
      pdf.addPage();
      let cursorY = MARGIN_MM;

      for (const record of activeDays) {
        const blocks = buildDayBlocks(record, accent);
        for (const block of blocks) {
          host.innerHTML = '';
          host.appendChild(block);
          const canvas = await renderNodeToCanvas(block);
          const blockHeightMm = (canvas.height * CONTENT_WIDTH_MM) / canvas.width;

          if (cursorY + blockHeightMm > A4_HEIGHT_MM - MARGIN_MM && cursorY > MARGIN_MM) {
            pdf.addPage();
            cursorY = MARGIN_MM;
          }

          pdf.addImage(
            canvas.toDataURL('image/png'),
            'PNG',
            MARGIN_MM,
            cursorY,
            CONTENT_WIDTH_MM,
            Math.min(blockHeightMm, CONTENT_HEIGHT_MM)
          );
          cursorY += blockHeightMm;
        }
        cursorY += 4; // Space between days
      }
    }

    const filename = `${year}年${month}月手账本.pdf`;
    pdf.save(filename);
    return { activeDayCount: activeDays.length, filename };
  } finally {
    host.remove();
  }
}
