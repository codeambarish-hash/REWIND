import { jsPDF } from 'jspdf';
import type { IntensityLevel } from './heatmapMath';
import { getMonogramInitials } from './reportAvatar';
import type { RewindReportModel } from './rewindReportModel';

const PAGE_W = 210; // A4 portrait width (mm)
const PAGE_H = 297; // A4 portrait height (mm)
const MARGIN = 14;
const CONTENT_W = PAGE_W - MARGIN * 2; // 182 mm

const COLORS = {
  bg: [3, 6, 14] as const,
  surface: [7, 15, 34] as const,
  surfaceAlt: [10, 21, 46] as const,
  border: [34, 57, 102] as const,
  borderSoft: [22, 38, 70] as const,
  accent: [79, 139, 255] as const,
  accentBright: [123, 169, 255] as const,
  accentDeep: [29, 91, 255] as const,
  text: [242, 246, 255] as const,
  textSub: [191, 212, 247] as const,
  textMuted: [143, 163, 196] as const,
  textDim: [108, 130, 166] as const,
  heatmap: {
    0: [9, 18, 36] as const,
    1: [14, 43, 110] as const,
    2: [23, 70, 181] as const,
    3: [29, 91, 255] as const,
    4: [107, 164, 255] as const,
  } as Record<IntensityLevel, readonly [number, number, number]>,
  langPalette: [
    [59, 130, 246] as const,
    [96, 165, 250] as const,
    [37, 99, 235] as const,
    [147, 197, 253] as const,
    [29, 78, 216] as const,
    [191, 219, 254] as const,
    [125, 211, 252] as const,
  ],
};

function sanitizePdfText(value: string): string {
  // Replace non-Latin1 characters cleanly so standard PDF Helvetica never renders garbled glyphs
  return value.replace(/[^\x20-\x7E\xA0-\xFF]/g, '-');
}

function fillPageBg(doc: jsPDF) {
  doc.setFillColor(...COLORS.bg);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');
  // Subtle cobalt top accent stripe
  doc.setFillColor(...COLORS.accentDeep);
  doc.rect(0, 0, PAGE_W, 1.4, 'F');
}

function drawCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: readonly [number, number, number] = COLORS.surface,
  border: readonly [number, number, number] = COLORS.border,
  radius = 3,
) {
  doc.setFillColor(...fill);
  doc.setDrawColor(...border);
  doc.setLineWidth(0.28);
  doc.roundedRect(x, y, w, h, radius, radius, 'FD');
}

function drawCubeEmblem(doc: jsPDF, originX: number, originY: number, cell = 4.2, gap = 1.1) {
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const shade = (row + col) % 3;
      const fill: readonly [number, number, number] =
        shade === 0 ? [22, 52, 120] : shade === 1 ? [36, 86, 196] : [79, 139, 255];
      doc.setFillColor(...fill);
      doc.setDrawColor(147, 197, 253);
      doc.setLineWidth(0.15);
      doc.roundedRect(originX + col * (cell + gap), originY + row * (cell + gap), cell, cell, 0.7, 0.7, 'FD');
    }
  }
}

function drawCircularAvatar(
  doc: jsPDF,
  x: number,
  y: number,
  diameter: number,
  avatarDataUrl: string | null,
  displayName: string,
  login: string,
) {
  if (avatarDataUrl) {
    try {
      doc.addImage(avatarDataUrl, 'PNG', x, y, diameter, diameter, undefined, 'FAST');
      return;
    } catch {
      // Fall through cleanly to circular monogram
    }
  }
  const cx = x + diameter / 2;
  const cy = y + diameter / 2;
  doc.setFillColor(12, 26, 56);
  doc.setDrawColor(...COLORS.accentBright);
  doc.setLineWidth(0.5);
  doc.circle(cx, cy, diameter / 2, 'FD');

  doc.setTextColor(...COLORS.text);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(Math.max(8, diameter * 1.05));
  doc.text(getMonogramInitials(displayName, login), cx, cy + diameter * 0.13, { align: 'center' });
}

function drawPageFooter(doc: jsPDF, model: RewindReportModel, pageNum: number, totalPages: number) {
  doc.setDrawColor(...COLORS.borderSoft);
  doc.setLineWidth(0.25);
  doc.line(MARGIN, PAGE_H - 13, PAGE_W - MARGIN, PAGE_H - 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.textDim);
  doc.text(
    sanitizePdfText(`MY GITHUB REWIND 2026  ·  @${model.header.login}  ·  Jan 1 - Dec 31, 2026 (UTC)`),
    MARGIN,
    PAGE_H - 8.2,
  );
  doc.text(`Page ${pageNum} of ${totalPages}`, PAGE_W - MARGIN, PAGE_H - 8.2, { align: 'right' });
}

function drawRunningHeader(
  doc: jsPDF,
  model: RewindReportModel,
  avatarDataUrl: string | null,
  sectionTag: string,
) {
  fillPageBg(doc);
  drawCircularAvatar(doc, MARGIN, 10, 9.5, avatarDataUrl, model.header.displayName, model.header.login);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.text);
  doc.text('MY GITHUB REWIND 2026', MARGIN + 12.5, 14.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(sanitizePdfText(`@${model.header.login}  ·  ${model.header.dateRange} (UTC)`), MARGIN + 12.5, 18.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.accentBright);
  doc.text(sanitizePdfText(sectionTag), PAGE_W - MARGIN, 15.6, { align: 'right' });

  doc.setDrawColor(...COLORS.borderSoft);
  doc.setLineWidth(0.25);
  doc.line(MARGIN, 23, PAGE_W - MARGIN, 23);
}

function drawSectionHeading(doc: jsPDF, indexLabel: string, title: string, y: number, rightNote?: string) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.accentBright);
  doc.text(sanitizePdfText(indexLabel.toUpperCase()), MARGIN, y);

  if (rightNote) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.textDim);
    doc.text(sanitizePdfText(rightNote), PAGE_W - MARGIN, y, { align: 'right' });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...COLORS.text);
  doc.text(sanitizePdfText(title), MARGIN, y + 6.2);
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${bytes} B`;
}

/**
 * Generates a real, multi-page A4 portrait vector PDF (4 pages) using jsPDF.
 * Contains zero mock data and never exposes credentials or access tokens.
 */
export function buildRewindPdfDocument(
  model: RewindReportModel,
  avatarDataUrl: string | null,
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const TOTAL_PAGES = 4;

  // =========================================================================
  // PAGE 1 — Header + Section 1 (Activity Overview) + Section 2 (Heatmap)
  // =========================================================================
  fillPageBg(doc);

  // Header panel
  drawCard(doc, MARGIN, 14, CONTENT_W, 44, COLORS.surfaceAlt, COLORS.border, 4);
  // Circular profile picture at TOP LEFT corner
  drawCircularAvatar(
    doc,
    MARGIN + 6,
    22,
    26,
    avatarDataUrl,
    model.header.displayName,
    model.header.login,
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.accentBright);
  doc.text(model.header.title, MARGIN + 38, 25);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(...COLORS.text);
  doc.text(sanitizePdfText(model.header.displayName), MARGIN + 38, 34);

  doc.setFont('courier', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.textSub);
  doc.text(sanitizePdfText(`@${model.header.login}`), MARGIN + 38, 40.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(`${model.header.dateRange} (${model.header.timezone})`, MARGIN + 38, 48);

  drawCubeEmblem(doc, PAGE_W - MARGIN - 22, 23.5, 4.4, 1.2);

  // Section 1 — Activity Overview (10 cards: 5 columns x 2 rows)
  drawSectionHeading(
    doc,
    'Section 01  ·  Activity Overview',
    'Verified 2026 GitHub Activity',
    71,
    'Contributions & commits tracked separately',
  );

  const cols = 5;
  const cardGap = 3.2;
  const cardW = (CONTENT_W - cardGap * (cols - 1)) / cols;
  const cardH = 24;
  const gridStartY = 82;

  model.activityOverview.cards.forEach((metric, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = MARGIN + col * (cardW + cardGap);
    const y = gridStartY + row * (cardH + cardGap);
    drawCard(doc, x, y, cardW, cardH, COLORS.surface, COLORS.borderSoft, 2.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(sanitizePdfText(metric.label), x + 3, y + 6.5, { maxWidth: cardW - 6 });

    const isUnavail = metric.availability === 'unavailable';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isUnavail ? 9.5 : 14);
    const valueColor = isUnavail ? COLORS.textDim : COLORS.text;
    doc.setTextColor(valueColor[0], valueColor[1], valueColor[2]);
    doc.text(sanitizePdfText(metric.formatted), x + 3, y + 16.5);

    if (metric.availability === 'partial') {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(...COLORS.accentBright);
      doc.text('partial public records', x + 3, y + 21);
    }
  });

  // Important distinction callout
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...COLORS.textDim);
  doc.text(
    'Note: Total Contributions reflects the GitHub contributionCalendar total. Total Commits reflects commit contributions separately and excludes unreturned data.',
    MARGIN,
    138,
    { maxWidth: CONTENT_W },
  );

  // Section 2 — Full 365-Day Contribution Heatmap
  drawSectionHeading(
    doc,
    'Section 02  ·  Full Contribution Heatmap',
    'All 365 Days of 2026 (UTC)',
    152,
    model.heatmap.available
      ? `${model.heatmap.activeDays} active days · ${model.heatmap.daysRecorded}/365 recorded`
      : 'Unavailable',
  );

  const heatmapBoxY = 163;
  const heatmapBoxH = 82;
  drawCard(doc, MARGIN, heatmapBoxY, CONTENT_W, heatmapBoxH, COLORS.surface, COLORS.border, 3);

  if (!model.heatmap.available) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...COLORS.textSub);
    doc.text('Contribution Calendar Unavailable', MARGIN + 8, heatmapBoxY + 34);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(
      sanitizePdfText(
        model.heatmap.availabilityNote ||
          'GitHub GraphQL contributionCalendar was not returned for this session.',
      ),
      MARGIN + 8,
      heatmapBoxY + 42,
      { maxWidth: CONTENT_W - 16 },
    );
  } else {
    const labelLeftW = 10;
    const innerPadX = 6;
    const matrixX = MARGIN + innerPadX + labelLeftW;
    const matrixW = CONTENT_W - innerPadX * 2 - labelLeftW;
    const numWeeks = model.heatmap.weeks.length; // 53
    const cellGap = 0.65;
    const cellSize = Math.min(2.9, (matrixW - cellGap * (numWeeks - 1)) / numWeeks);
    const matrixY = heatmapBoxY + 19;

    // Headline inside card
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...COLORS.textSub);
    doc.text(
      sanitizePdfText(
        `${model.heatmap.totalContributions} contributions recorded  ·  Peak day: ${model.heatmap.maxDailyCount}`,
      ),
      MARGIN + innerPadX,
      heatmapBoxY + 9,
    );

    // Month labels
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...COLORS.textMuted);
    model.heatmap.monthLabels.forEach((m) => {
      const mx = matrixX + m.weekIndex * (cellSize + cellGap);
      doc.text(m.label, mx, matrixY - 2.6);
    });

    // Weekday labels (Mon, Wed, Fri)
    const weekdays: Array<{ row: number; label: string }> = [
      { row: 1, label: 'Mon' },
      { row: 3, label: 'Wed' },
      { row: 5, label: 'Fri' },
    ];
    weekdays.forEach(({ row, label }) => {
      const wy = matrixY + row * (cellSize + cellGap) + cellSize * 0.78;
      doc.text(label, matrixX - 2, wy, { align: 'right' });
    });

    // Vector cells
    model.heatmap.weeks.forEach((week, weekIdx) => {
      week.forEach((cell, rowIdx) => {
        if (!cell) return;
        const cx = matrixX + weekIdx * (cellSize + cellGap);
        const cy = matrixY + rowIdx * (cellSize + cellGap);
        if (!cell.isRecorded) {
          // Unavailable / unrecorded day — hollow muted outline clearly distinct from verified zero
          doc.setFillColor(5, 10, 22);
          doc.setDrawColor(56, 74, 107);
          doc.setLineWidth(0.14);
          doc.rect(cx, cy, cellSize, cellSize, 'FD');
        } else {
          doc.setFillColor(...COLORS.heatmap[cell.intensity]);
          doc.setDrawColor(cell.intensity === 0 ? 22 : 40, cell.intensity === 0 ? 35 : 70, cell.intensity === 0 ? 60 : 120);
          doc.setLineWidth(0.08);
          doc.roundedRect(cx, cy, cellSize, cellSize, 0.35, 0.35, 'FD');
        }
      });
    });

    // Legend row at bottom of heatmap card
    const legendY = heatmapBoxY + heatmapBoxH - 9.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...COLORS.textDim);
    doc.text('Source: GitHub GraphQL contributionCalendar (UTC)', MARGIN + innerPadX, legendY + 2);

    const legendRightX = PAGE_W - MARGIN - innerPadX;
    let lx = legendRightX - 66;
    // Unrecorded swatch
    doc.setFillColor(5, 10, 22);
    doc.setDrawColor(56, 74, 107);
    doc.setLineWidth(0.18);
    doc.rect(lx, legendY, 2.7, 2.7, 'FD');
    doc.text('Unrecorded', lx + 3.8, legendY + 2.2);

    lx += 21;
    doc.text('Less', lx, legendY + 2.2);
    lx += 7;
    ([0, 1, 2, 3, 4] as IntensityLevel[]).forEach((lvl) => {
      doc.setFillColor(...COLORS.heatmap[lvl]);
      doc.rect(lx, legendY, 2.7, 2.7, 'F');
      lx += 3.5;
    });
    doc.text('More', lx + 1.2, legendY + 2.2);

    if (model.heatmap.unrecordedDays > 0) {
      doc.setFontSize(6.5);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(
        sanitizePdfText(
          `${model.heatmap.unrecordedDays} day(s) not returned by API are shown as hollow outlined cells (distinct from verified zero days).`,
        ),
        MARGIN + innerPadX,
        heatmapBoxY + heatmapBoxH - 22,
        { maxWidth: CONTENT_W - innerPadX * 2 },
      );
    }
  }

  // Verification banner at bottom of Page 1
  drawCard(doc, MARGIN, 254, CONTENT_W, 20, COLORS.surfaceAlt, COLORS.borderSoft, 2.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.accentBright);
  doc.text('DATA ACCURACY & REPORTING WINDOW', MARGIN + 5, 261);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(
    sanitizePdfText(
      `Every record is filtered strictly to 2026-01-01T00:00:00Z through 2026-12-31T23:59:59Z. Unavailable metrics: ${model.dataIntegrity.unavailableMetricsCount}. Restricted/private contributions excluded: ${model.dataIntegrity.restrictedExcluded ? 'Yes' : 'No'}.`,
    ),
    MARGIN + 5,
    267.5,
    { maxWidth: CONTENT_W - 10 },
  );

  drawPageFooter(doc, model, 1, TOTAL_PAGES);

  // =========================================================================
  // PAGE 2 — Section 3 (Monthly) + Section 4 (Languages) + Section 6 (PR/Issue)
  // =========================================================================
  doc.addPage();
  drawRunningHeader(doc, model, avatarDataUrl, 'MONTHLY  ·  LANGUAGES  ·  COLLABORATION');

  // Section 3 — Monthly Activity Overview
  drawSectionHeading(
    doc,
    'Section 03  ·  Monthly Activity Overview',
    'January to December 2026 Rhythm',
    34,
    model.monthlyActivity.busiestMonth
      ? `Peak: ${model.monthlyActivity.busiestMonth.label} (${model.monthlyActivity.busiestMonth.count})`
      : undefined,
  );

  const monthCardY = 45;
  const monthCardH = 68;
  drawCard(doc, MARGIN, monthCardY, CONTENT_W, monthCardH, COLORS.surface, COLORS.border, 3);

  if (!model.monthlyActivity.available) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.textMuted);
    doc.text('Monthly contribution data unavailable for this session.', MARGIN + 8, monthCardY + 34);
  } else {
    const chartX = MARGIN + 8;
    const chartW = CONTENT_W - 16;
    const baseLineY = monthCardY + 46;
    const maxBarH = 30;
    const colSlot = chartW / 12;
    const barW = colSlot * 0.56;

    doc.setDrawColor(...COLORS.borderSoft);
    doc.setLineWidth(0.25);
    doc.line(chartX, baseLineY, chartX + chartW, baseLineY);

    model.monthlyActivity.months.forEach((m, idx) => {
      const cx = chartX + idx * colSlot + (colSlot - barW) / 2;
      const barH =
        model.monthlyActivity.maxMonthlyCount > 0
          ? Math.max(m.count > 0 ? 1.5 : 0.4, (m.count / model.monthlyActivity.maxMonthlyCount) * maxBarH)
          : 0.4;
      const isBusiest = model.monthlyActivity.busiestMonth?.monthIndex === m.monthIndex;

      const barColor = isBusiest ? COLORS.accent : COLORS.accentDeep;
      doc.setFillColor(barColor[0], barColor[1], barColor[2]);
      if (m.count === 0) doc.setFillColor(22, 36, 66);
      doc.roundedRect(cx, baseLineY - barH, barW, barH, 0.8, 0.8, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.4);
      const labelColor = isBusiest ? COLORS.text : COLORS.textMuted;
      doc.setTextColor(labelColor[0], labelColor[1], labelColor[2]);
      doc.text(String(m.count), cx + barW / 2, baseLineY - barH - 1.8, { align: 'center' });

      doc.setTextColor(...COLORS.textSub);
      doc.text(m.label, cx + barW / 2, baseLineY + 4.8, { align: 'center' });
    });

    const summaryY = monthCardY + 60;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...COLORS.textSub);
    const peakText = model.monthlyActivity.busiestMonth
      ? `Most active month: ${model.monthlyActivity.busiestMonth.label} (${model.monthlyActivity.busiestMonth.count})`
      : 'Most active month: Unavailable';
    const lowText = model.monthlyActivity.leastActiveMonth
      ? `Least active recorded month: ${model.monthlyActivity.leastActiveMonth.label} (${model.monthlyActivity.leastActiveMonth.count})`
      : 'Least active month: Not distinct / insufficient spread';
    doc.text(sanitizePdfText(`${peakText}    ·    ${lowText}`), MARGIN + 8, summaryY);
  }

  // Section 4 — Programming Language Overview
  drawSectionHeading(
    doc,
    'Section 04  ·  Programming Language Overview',
    'Detected Languages in 2026 Repositories',
    126,
    model.languages.topLanguage ? `Top: ${model.languages.topLanguage}` : 'No languages detected',
  );

  const langCardY = 137;
  const langCardH = 66;
  drawCard(doc, MARGIN, langCardY, CONTENT_W, langCardH, COLORS.surface, COLORS.border, 3);

  if (model.languages.distribution.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(
      'No programming languages were detected across public repositories created in 2026 UTC.',
      MARGIN + 8,
      langCardY + 30,
    );
  } else {
    // Segmented bar
    const barX = MARGIN + 7;
    const barW = CONTENT_W - 14;
    const barY = langCardY + 12;
    let bx = barX;
    const denom = model.languages.hasByteBreakdown
      ? model.languages.totalBytes
      : model.languages.distribution.reduce((s, e) => s + e.repoCount, 0);

    model.languages.distribution.forEach((entry, idx) => {
      const val = model.languages.hasByteBreakdown ? entry.bytes : entry.repoCount;
      const segW = denom > 0 ? Math.max(0.8, (val / denom) * barW) : 0;
      const remaining = barX + barW - bx;
      const drawW = Math.min(segW, Math.max(0, remaining));
      if (drawW > 0) {
        const segColor = COLORS.langPalette[idx % COLORS.langPalette.length];
        doc.setFillColor(segColor[0], segColor[1], segColor[2]);
        doc.rect(bx, barY, drawW, 4.5, 'F');
        bx += drawW;
      }
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(
      sanitizePdfText(
        `Top language: ${model.languages.topLanguage ?? 'Unavailable'}   ·   Diversity: ${model.languages.languageDiversity}   ·   Repos analyzed: ${model.languages.totalReposAnalyzed}   ·   Mode: ${model.languages.hasByteBreakdown ? 'REST /languages bytes' : 'Primary language count'}`,
      ),
      barX,
      langCardY + 23.5,
    );

    const topLangs = model.languages.distribution.slice(0, 6);
    const lColW = (barW - 8) / 2;
    topLangs.forEach((entry, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const lx = barX + col * (lColW + 8);
      const ly = langCardY + 31 + row * 9;
      const dotColor = COLORS.langPalette[idx % COLORS.langPalette.length];
      doc.setFillColor(dotColor[0], dotColor[1], dotColor[2]);
      doc.circle(lx + 1.5, ly - 1.2, 1.3, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...COLORS.text);
      doc.text(sanitizePdfText(entry.language), lx + 4.8, ly);

      const pctText =
        model.languages.hasByteBreakdown && entry.byteSharePct !== null
          ? `${entry.byteSharePct}% (${formatBytes(entry.bytes)})`
          : `${entry.repoSharePct}% (${entry.repoCount} repo${entry.repoCount === 1 ? '' : 's'})`;
      doc.setFont('courier', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(...COLORS.textSub);
      doc.text(sanitizePdfText(pctText), lx + lColW, ly, { align: 'right' });
    });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.6);
    doc.setTextColor(...COLORS.textDim);
    doc.text(sanitizePdfText(model.languages.disclaimer), barX, langCardY + 60.5, {
      maxWidth: barW,
    });
  }

  // Section 6 — Pull Request & Issue Activity
  drawSectionHeading(
    doc,
    'Section 06  ·  Pull Request & Issue Activity',
    'Collaboration & Resolution Overview',
    216,
  );

  const colCardY = 227;
  const colCardH = 50;
  const halfW = (CONTENT_W - 4) / 2;

  // Left card: PRs
  drawCard(doc, MARGIN, colCardY, halfW, colCardH, COLORS.surface, COLORS.border, 3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.accentBright);
  doc.text('PULL REQUESTS (2026 UTC)', MARGIN + 5, colCardY + 8);

  const prOpened = model.collaboration.pullRequestsOpened;
  const prMerged = model.collaboration.pullRequestsMerged;
  const prMax = Math.max(1, prOpened.value ?? 0, prMerged.value ?? 0);
  const bMaxW = halfW - 14;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.textSub);
  doc.text(`Opened: ${prOpened.formatted}`, MARGIN + 5, colCardY + 17);
  doc.setFillColor(...COLORS.accentDeep);
  doc.roundedRect(MARGIN + 5, colCardY + 19.2, prOpened.value ? Math.max(2, (prOpened.value / prMax) * bMaxW) : 0, 3.6, 0.8, 0.8, 'F');

  doc.text(`Merged: ${prMerged.formatted}`, MARGIN + 5, colCardY + 30);
  doc.setFillColor(...COLORS.accentBright);
  doc.roundedRect(MARGIN + 5, colCardY + 32.2, prMerged.value ? Math.max(2, (prMerged.value / prMax) * bMaxW) : 0, 3.6, 0.8, 0.8, 'F');

  doc.setFontSize(7.1);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(
    sanitizePdfText(
      `Merge rate: ${model.collaboration.prMergeRatePct !== null ? `${model.collaboration.prMergeRatePct}%` : 'Unavailable'}  ·  Reviews: ${model.collaboration.codeReviewsSubmitted.formatted}`,
    ),
    MARGIN + 5,
    colCardY + 43.5,
  );

  // Right card: Issues + External
  const rightX = MARGIN + halfW + 4;
  drawCard(doc, rightX, colCardY, halfW, colCardH, COLORS.surface, COLORS.border, 3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.accentBright);
  doc.text('ISSUES & EXTERNAL ACTIVITY', rightX + 5, colCardY + 8);

  const issOpened = model.collaboration.issuesOpened;
  const issClosed = model.collaboration.issuesClosed;
  const issMax = Math.max(1, issOpened.value ?? 0, issClosed.value ?? 0);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.textSub);
  doc.text(`Opened: ${issOpened.formatted}`, rightX + 5, colCardY + 17);
  doc.setFillColor(...COLORS.accentDeep);
  doc.roundedRect(rightX + 5, colCardY + 19.2, issOpened.value ? Math.max(2, (issOpened.value / issMax) * bMaxW) : 0, 3.6, 0.8, 0.8, 'F');

  doc.text(`Closed: ${issClosed.formatted}`, rightX + 5, colCardY + 30);
  doc.setFillColor(...COLORS.accentBright);
  doc.roundedRect(rightX + 5, colCardY + 32.2, issClosed.value ? Math.max(2, (issClosed.value / issMax) * bMaxW) : 0, 3.6, 0.8, 0.8, 'F');

  doc.setFontSize(7.1);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(
    sanitizePdfText(
      `Close rate: ${model.collaboration.issueCloseRatePct !== null ? `${model.collaboration.issueCloseRatePct}%` : 'Unavailable'}  ·  Ext PRs/Issues: ${model.collaboration.externalPullRequestsReceived.formatted} / ${model.collaboration.externalIssuesReceived.formatted}`,
    ),
    rightX + 5,
    colCardY + 43.5,
  );

  drawPageFooter(doc, model, 2, TOTAL_PAGES);

  // =========================================================================
  // PAGE 3 — Section 5 (Repositories) + Section 7 (Identity & Achievements)
  // =========================================================================
  doc.addPage();
  drawRunningHeader(doc, model, avatarDataUrl, 'REPOSITORIES  ·  IDENTITY  ·  ACHIEVEMENTS');

  drawSectionHeading(
    doc,
    'Section 05  ·  Repository Highlights',
    'Notable Public Repositories Created in 2026',
    34,
    'Stars & forks are current snapshots',
  );

  let repoY = 45;
  if (model.repositories.length === 0) {
    drawCard(doc, MARGIN, repoY, CONTENT_W, 22, COLORS.surface, COLORS.borderSoft, 2.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(
      'No public repositories with a 2026 UTC creation date were returned for this account.',
      MARGIN + 6,
      repoY + 13,
    );
    repoY += 28;
  } else {
    const rCols = 2;
    const rGap = 4;
    const rCardW = (CONTENT_W - rGap) / rCols;
    const rCardH = 31;
    const visibleRepos = model.repositories.slice(0, 6);

    visibleRepos.forEach((repo, idx) => {
      const col = idx % rCols;
      const row = Math.floor(idx / rCols);
      const rx = MARGIN + col * (rCardW + rGap);
      const ry = repoY + row * (rCardH + 3.2);

      drawCard(doc, rx, ry, rCardW, rCardH, COLORS.surface, COLORS.borderSoft, 2.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...COLORS.text);
      doc.text(sanitizePdfText(repo.name), rx + 4.5, ry + 7.2, { maxWidth: rCardW - 24 });

      doc.setFont('courier', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(...COLORS.textDim);
      doc.text(repo.isFork ? 'Fork' : 'Original', rx + rCardW - 4.5, ry + 7, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.1);
      doc.setTextColor(...COLORS.textMuted);
      const desc = repo.description ? repo.description.slice(0, 96) : 'No description provided on GitHub.';
      doc.text(sanitizePdfText(desc), rx + 4.5, ry + 13, { maxWidth: rCardW - 9 });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.6);
      doc.setTextColor(...COLORS.accentBright);
      doc.text(sanitizePdfText(repo.highlightReason), rx + 4.5, ry + 21);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(...COLORS.textSub);
      const starsStr = repo.starsCurrentSnapshot !== null ? String(repo.starsCurrentSnapshot) : 'N/A';
      const forksStr = repo.forksCurrentSnapshot !== null ? String(repo.forksCurrentSnapshot) : 'N/A';
      doc.text(
        sanitizePdfText(
          `${repo.primaryLanguage ?? 'Unlisted'}  ·  ${repo.createdAt.slice(0, 10)}  ·  Stars: ${starsStr}, Forks: ${forksStr} (snapshot)`,
        ),
        rx + 4.5,
        ry + 25.8,
        { maxWidth: rCardW - 9 },
      );

      doc.setFont('courier', 'normal');
      doc.setFontSize(5.7);
      doc.setTextColor(...COLORS.textDim);
      doc.text(sanitizePdfText(repo.url.replace(/^https?:\/\//, '')), rx + 4.5, ry + 29, {
        maxWidth: rCardW - 9,
      });
    });

    const rowsUsed = Math.ceil(visibleRepos.length / rCols);
    repoY += rowsUsed * (rCardH + 3.2) + 8;
  }

  // Section 7 — Developer Identity & Achievements
  drawSectionHeading(
    doc,
    'Section 07  ·  Developer Identity & Achievements',
    model.identityAndAchievements.personality.title,
    Math.max(repoY + 2, 160),
    model.identityAndAchievements.personality.status === 'derived'
      ? 'Evidence-backed title'
      : 'No title assigned',
  );

  const idCardY = Math.max(repoY + 13, 171);
  drawCard(doc, MARGIN, idCardY, CONTENT_W, 38, COLORS.surfaceAlt, COLORS.border, 3);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.textSub);
  doc.text(sanitizePdfText(model.identityAndAchievements.personality.tagline), MARGIN + 6, idCardY + 9, {
    maxWidth: CONTENT_W - 12,
  });

  doc.setFontSize(7.4);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(
    sanitizePdfText(
      `Most active period: ${model.identityAndAchievements.mostActivePeriod ?? 'Unavailable'}   ·   Most active repo: ${model.identityAndAchievements.mostActiveRepository?.name ?? 'None verified'}`,
    ),
    MARGIN + 6,
    idCardY + 18,
    { maxWidth: CONTENT_W - 12 },
  );

  const evidenceLine =
    model.identityAndAchievements.personality.evidence.length > 0
      ? `Evidence: ${model.identityAndAchievements.personality.evidence.join('  ·  ')}`
      : 'No sufficient verified evidence to assign a coding personality title.';
  doc.setFontSize(7.1);
  doc.setTextColor(...COLORS.accentBright);
  doc.text(sanitizePdfText(evidenceLine), MARGIN + 6, idCardY + 26, {
    maxWidth: CONTENT_W - 12,
  });

  if (model.identityAndAchievements.highlights.length > 0) {
    doc.setTextColor(...COLORS.textDim);
    doc.setFontSize(6.8);
    doc.text(
      sanitizePdfText(model.identityAndAchievements.highlights.slice(0, 3).join('   ·   ')),
      MARGIN + 6,
      idCardY + 33.5,
      { maxWidth: CONTENT_W - 12 },
    );
  }

  // Verified achievements grid below
  const achStartY = idCardY + 45;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.accentBright);
  doc.text('VERIFIED 2026 MILESTONES', MARGIN, achStartY);

  if (model.identityAndAchievements.achievements.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(
      'No milestone thresholds have been met yet in the verified 2026 UTC dataset.',
      MARGIN,
      achStartY + 8,
    );
  } else {
    const aCols = 3;
    const aGap = 3.2;
    const aCardW = (CONTENT_W - aGap * (aCols - 1)) / aCols;
    const aCardH = 19;
    model.identityAndAchievements.achievements.slice(0, 6).forEach((ach, idx) => {
      const col = idx % aCols;
      const row = Math.floor(idx / aCols);
      const ax = MARGIN + col * (aCardW + aGap);
      const ay = achStartY + 4 + row * (aCardH + 3);
      if (ay + aCardH > PAGE_H - 18) return;

      drawCard(doc, ax, ay, aCardW, aCardH, COLORS.surface, COLORS.borderSoft, 2);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(...COLORS.accentBright);
      doc.text(sanitizePdfText(ach.category.toUpperCase()), ax + 3.2, ay + 5.2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...COLORS.text);
      doc.text(sanitizePdfText(ach.title), ax + 3.2, ay + 10.2, { maxWidth: aCardW - 6.4 });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.1);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(sanitizePdfText(ach.evidence), ax + 3.2, ay + 14.5, { maxWidth: aCardW - 6.4 });
    });
  }

  drawPageFooter(doc, model, 3, TOTAL_PAGES);

  // =========================================================================
  // PAGE 4 — Section 8 (Final Summary: YOUR 2026 IN CODE)
  // =========================================================================
  doc.addPage();
  fillPageBg(doc);

  // Subtle decorative cobalt framing bands
  doc.setFillColor(8, 22, 54);
  doc.rect(0, 0, PAGE_W, 88, 'F');
  doc.setFillColor(...COLORS.accentDeep);
  doc.rect(0, 0, PAGE_W, 1.8, 'F');

  drawCircularAvatar(doc, MARGIN, 18, 22, avatarDataUrl, model.header.displayName, model.header.login);
  drawCubeEmblem(doc, PAGE_W - MARGIN - 22, 18.5, 4.6, 1.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.accentBright);
  doc.text('SECTION 08  ·  FINAL SUMMARY', MARGIN, 52);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(30);
  doc.setTextColor(...COLORS.text);
  doc.text(model.finalSummary.heading, MARGIN, 66);

  doc.setFont('courier', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLORS.textSub);
  doc.text(
    sanitizePdfText(`@${model.header.login}  ·  ${model.header.dateRange} (UTC)`),
    MARGIN,
    76,
  );

  // 6 hero metric cards (2 columns x 3 rows)
  const finalStats = [
    { label: 'TOTAL CONTRIBUTIONS', value: model.finalSummary.totalContributionsText },
    { label: 'TOTAL COMMITS', value: model.finalSummary.totalCommitsText },
    { label: 'TOP 2026 LANGUAGE', value: model.finalSummary.topLanguageText },
    { label: 'MOST ACTIVE MONTH', value: model.finalSummary.mostActiveMonthText },
    { label: 'REPOSITORIES CREATED', value: model.finalSummary.repositoryCountText },
    { label: 'DEVELOPER IDENTITY', value: model.finalSummary.developerIdentityText },
  ];

  const fGap = 5;
  const fCardW = (CONTENT_W - fGap) / 2;
  const fCardH = 34;
  const fStartY = 104;

  finalStats.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const fx = MARGIN + col * (fCardW + fGap);
    const fy = fStartY + row * (fCardH + fGap);
    drawCard(doc, fx, fy, fCardW, fCardH, COLORS.surface, COLORS.border, 3.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.accentBright);
    doc.text(stat.label, fx + 7, fy + 10.5);

    const isLong = stat.value.length > 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isLong ? 14 : 20);
    const finalValueColor = stat.value === 'Unavailable' ? COLORS.textDim : COLORS.text;
    doc.setTextColor(finalValueColor[0], finalValueColor[1], finalValueColor[2]);
    doc.text(sanitizePdfText(stat.value), fx + 7, fy + 24.5, { maxWidth: fCardW - 14 });
  });

  // Closing statement card
  const closeY = 224;
  drawCard(doc, MARGIN, closeY, CONTENT_W, 38, COLORS.surfaceAlt, COLORS.accent, 3.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.accentBright);
  doc.text('2026 IN RETROSPECT', MARGIN + 7, closeY + 9.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLORS.text);
  doc.text(sanitizePdfText(model.finalSummary.closingStatement), MARGIN + 7, closeY + 18, {
    maxWidth: CONTENT_W - 14,
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(
    sanitizePdfText(
      `Generated locally from verified public GitHub API responses (${model.dataIntegrity.collectedAtIso.slice(0, 10)} UTC). Zero OAuth tokens or private credentials are stored in this PDF.`,
    ),
    MARGIN + 7,
    closeY + 32.5,
    { maxWidth: CONTENT_W - 14 },
  );

  drawPageFooter(doc, model, 4, TOTAL_PAGES);

  return doc;
}

export async function generateRewindPdfBlob(
  model: RewindReportModel,
  avatarDataUrl: string | null,
): Promise<Blob> {
  const doc = buildRewindPdfDocument(model, avatarDataUrl);
  return doc.output('blob');
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
