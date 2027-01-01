import type { IntensityLevel } from './heatmapMath';
import { getMonogramInitials } from './reportAvatar';
import type { RewindReportModel } from './rewindReportModel';

export type SocialCardKind =
  | 'activity'
  | 'heatmap'
  | 'identity'
  | 'languages'
  | 'achievements';

export interface SocialCardMeta {
  kind: SocialCardKind;
  title: string;
  subtitle: string;
  filenameSuffix: string;
}

export const SOCIAL_CARDS_META: SocialCardMeta[] = [
  {
    kind: 'activity',
    title: 'My 2026 GitHub Activity',
    subtitle: 'Verified contributions, commits, PRs, issues, and repos',
    filenameSuffix: 'activity-card',
  },
  {
    kind: 'heatmap',
    title: 'My Contribution Heatmap',
    subtitle: 'All 365 days of 2026 UTC with recorded vs unrecorded distinction',
    filenameSuffix: 'heatmap-card',
  },
  {
    kind: 'identity',
    title: 'My Developer Identity',
    subtitle: 'Evidence-backed personality title and active rhythm',
    filenameSuffix: 'identity-card',
  },
  {
    kind: 'languages',
    title: 'My Top Programming Languages',
    subtitle: 'Detected source language share across 2026 repositories',
    filenameSuffix: 'languages-card',
  },
  {
    kind: 'achievements',
    title: 'My Biggest GitHub Achievements',
    subtitle: 'Strictly verified 2026 milestones backed by API evidence',
    filenameSuffix: 'achievements-card',
  },
];

const HEATMAP_COLORS: Record<IntensityLevel, string> = {
  0: '#091224',
  1: '#0E2B6E',
  2: '#1746B5',
  3: '#1D5BFF',
  4: '#6BA4FF',
};

const LANG_COLORS = [
  '#3B82F6',
  '#60A5FA',
  '#2563EB',
  '#93C5FD',
  '#1D4ED8',
  '#BFDBFE',
  '#7DD3FC',
];

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCardShell(ctx: CanvasRenderingContext2D, w: number, h: number, fill = '#071024', stroke = 'rgba(147, 197, 253, 0.16)') {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#03060E');
  bg.addColorStop(0.55, '#060F24');
  bg.addColorStop(1, '#030713');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.85, h * 0.14, 30, w * 0.85, h * 0.14, Math.max(w, h) * 0.52);
  glow.addColorStop(0, 'rgba(37, 99, 235, 0.28)');
  glow.addColorStop(0.5, 'rgba(29, 91, 255, 0.08)');
  glow.addColorStop(1, 'rgba(3, 6, 14, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#1D5BFF';
  ctx.fillRect(0, 0, w, 6);
}

function drawCubeEmblem(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, gap: number) {
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const alpha = 0.2 + ((row + col) % 3) * 0.16;
      roundRect(ctx, x + col * (cell + gap), y + row * (cell + gap), cell, cell, Math.max(3, cell * 0.18));
      ctx.fillStyle = `rgba(79, 139, 255, ${alpha.toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(191, 212, 247, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

async function drawCircularAvatarCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  avatarDataUrl: string | null,
  displayName: string,
  login: string,
): Promise<void> {
  if (avatarDataUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = avatarDataUrl;
      });
      ctx.drawImage(img, x, y, size, size);
      return;
    } catch {
      // Fall back to circular monogram
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#0C1A38';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(123, 169, 255, 0.72)';
  ctx.stroke();
  ctx.fillStyle = '#E8F0FF';
  ctx.font = `700 ${Math.round(size * 0.36)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(getMonogramInitials(displayName, login), x + size / 2, y + size / 2 + 1);
  ctx.restore();
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 3): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawHeatmapOnCanvas(
  ctx: CanvasRenderingContext2D,
  model: RewindReportModel,
  x: number,
  y: number,
  w: number,
  cellSize: number,
  gap: number,
) {
  if (!model.heatmap.available) {
    ctx.fillStyle = '#9FB3D4';
    ctx.font = `500 20px ${SANS}`;
    ctx.fillText('Contribution calendar data unavailable for this session.', x, y + 60);
    return;
  }

  const labelW = 46;
  const gx = x + labelW;
  const gy = y + 30;

  // Month labels
  ctx.fillStyle = '#8FA3C4';
  ctx.font = `500 13px ${MONO}`;
  model.heatmap.monthLabels.forEach((m) => {
    ctx.fillText(m.label, gx + m.weekIndex * (cellSize + gap), gy - 10);
  });

  // Weekday labels
  ctx.textAlign = 'right';
  const rows = [
    { row: 1, label: 'Mon' },
    { row: 3, label: 'Wed' },
    { row: 5, label: 'Fri' },
  ];
  rows.forEach(({ row, label }) => {
    ctx.fillText(label, gx - 10, gy + row * (cellSize + gap) + cellSize * 0.78);
  });
  ctx.textAlign = 'left';

  model.heatmap.weeks.forEach((week, weekIdx) => {
    week.forEach((cell, weekday) => {
      if (!cell) return;
      const cx = gx + weekIdx * (cellSize + gap);
      const cy = gy + weekday * (cellSize + gap);
      if (!cell.isRecorded) {
        ctx.fillStyle = '#050A16';
        ctx.strokeStyle = 'rgba(108, 130, 166, 0.48)';
        ctx.lineWidth = 1;
        ctx.fillRect(cx, cy, cellSize, cellSize);
        ctx.strokeRect(cx, cy, cellSize, cellSize);
      } else {
        roundRect(ctx, cx, cy, cellSize, cellSize, Math.max(2, cellSize * 0.2));
        ctx.fillStyle = HEATMAP_COLORS[cell.intensity];
        ctx.fill();
      }
    });
  });

  // Legend
  const legendY = gy + 7 * (cellSize + gap) + 28;
  ctx.fillStyle = '#7F94B8';
  ctx.font = `500 12px ${MONO}`;
  ctx.fillText('Source: GitHub GraphQL contributionCalendar (UTC)', x, legendY + 10);

  let lx = x + w - 280;
  ctx.fillStyle = '#050A16';
  ctx.strokeStyle = 'rgba(108, 130, 166, 0.55)';
  ctx.fillRect(lx, legendY, 12, 12);
  ctx.strokeRect(lx, legendY, 12, 12);
  ctx.fillStyle = '#8FA3C4';
  ctx.fillText('Unrecorded', lx + 18, legendY + 10);
  lx += 112;
  ctx.fillText('Less', lx, legendY + 10);
  lx += 36;
  ([0, 1, 2, 3, 4] as IntensityLevel[]).forEach((lvl) => {
    roundRect(ctx, lx, legendY, 12, 12, 2);
    ctx.fillStyle = HEATMAP_COLORS[lvl];
    ctx.fill();
    lx += 17;
  });
  ctx.fillStyle = '#8FA3C4';
  ctx.fillText('More', lx + 4, legendY + 10);
}

function drawPageFooterCanvas(ctx: CanvasRenderingContext2D, model: RewindReportModel, w: number, h: number, pageNum: number, total: number) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(64, h - 68);
  ctx.lineTo(w - 64, h - 68);
  ctx.stroke();

  ctx.fillStyle = '#7F94B8';
  ctx.font = `500 16px ${MONO}`;
  ctx.fillText(`MY GITHUB REWIND 2026  ·  @${model.header.login}  ·  Jan 1 – Dec 31, 2026 UTC`, 64, h - 38);
  ctx.textAlign = 'right';
  ctx.fillText(`Page ${pageNum} of ${total}`, w - 64, h - 38);
  ctx.textAlign = 'left';
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${bytes} B`;
}

export interface CanvasReportExportOptions {
  includeAiStory?: boolean;
}

/**
 * Generates 6 numbered high-resolution A4-ratio PNG report pages (1240 × 1754 px)
 * when the AI Developer Story & Yearbook is enabled, or 5 pages when disabled.
 */
export async function renderFullReportPages(
  model: RewindReportModel,
  avatarDataUrl: string | null,
  options?: CanvasReportExportOptions,
): Promise<Array<{ pageNumber: number; filename: string; blob: Blob }>> {
  const includeAiStory = options?.includeAiStory ?? true;
  const W = 1240;
  const H = 1754;
  const PAD = 64;
  const CW = W - PAD * 2;
  const TOTAL = includeAiStory ? 6 : 5;

  const pages: HTMLCanvasElement[] = [];

  // ----- Page 1: Header + Activity Overview + Heatmap -----
  {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    drawBackground(ctx, W, H);

    roundRect(ctx, PAD, 68, CW, 240, 22);
    drawCardShell(ctx, CW, 240, '#09152E', 'rgba(123, 169, 255, 0.28)');

    await drawCircularAvatarCanvas(ctx, PAD + 36, 114, 148, avatarDataUrl, model.header.displayName, model.header.login);
    drawCubeEmblem(ctx, W - PAD - 150, 120, 32, 8);

    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 18px ${SANS}`;
    ctx.fillText(model.header.title, PAD + 216, 136);

    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 48px ${SANS}`;
    ctx.fillText(model.header.displayName, PAD + 216, 192);

    ctx.fillStyle = '#BFD4F7';
    ctx.font = `500 24px ${MONO}`;
    ctx.fillText(`@${model.header.login}`, PAD + 216, 228);

    ctx.fillStyle = '#8FA3C4';
    ctx.font = `500 18px ${SANS}`;
    ctx.fillText(`${model.header.dateRange} (${model.header.timezone})`, PAD + 216, 266);

    // Section 1
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('SECTION 01 · ACTIVITY OVERVIEW', PAD, 376);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText('Verified 2026 GitHub Activity', PAD, 418);

    const cols = 5;
    const gap = 18;
    const cw = (CW - gap * (cols - 1)) / cols;
    const ch = 138;
    model.activityOverview.cards.forEach((m, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = PAD + col * (cw + gap);
      const y = 450 + row * (ch + gap);
      roundRect(ctx, x, y, cw, ch, 14);
      drawCardShell(ctx, cw, ch);

      ctx.fillStyle = '#8FA3C4';
      ctx.font = `600 14px ${SANS}`;
      ctx.fillText(m.label, x + 18, y + 36);

      ctx.fillStyle = m.availability === 'unavailable' ? '#7F94B8' : '#F2F6FF';
      ctx.font = `700 ${m.availability === 'unavailable' ? 24 : 36}px ${MONO}`;
      ctx.fillText(m.formatted, x + 18, y + 92);

      if (m.availability === 'partial') {
        ctx.fillStyle = '#7BA9FF';
        ctx.font = `500 12px ${SANS}`;
        ctx.fillText('partial public', x + 18, y + 118);
      }
    });

    // Section 2
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('SECTION 02 · FULL CONTRIBUTION HEATMAP', PAD, 816);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText('All 365 Days of 2026 (UTC)', PAD, 858);

    roundRect(ctx, PAD, 892, CW, 360, 18);
    drawCardShell(ctx, CW, 360);
    drawHeatmapOnCanvas(ctx, model, PAD + 34, 944, CW - 68, 14.5, 3.2);

    roundRect(ctx, PAD, 1300, CW, 120, 16);
    drawCardShell(ctx, CW, 120, '#09152E');
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('CONTRIBUTIONS VS COMMITS & DATA INTEGRITY', PAD + 30, 1344);
    ctx.fillStyle = '#BFD4F7';
    ctx.font = `400 18px ${SANS}`;
    ctx.fillText(
      `Contributions and commits are shown separately. Unavailable metrics: ${model.dataIntegrity.unavailableMetricsCount}. Restricted excluded: ${model.dataIntegrity.restrictedExcluded ? 'Yes' : 'No'}.`,
      PAD + 30,
      1384,
    );

    drawPageFooterCanvas(ctx, model, W, H, 1, TOTAL);
    pages.push(c);
  }

  // ----- Page 2: Monthly + Languages + PR & Issue Activity -----
  {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    drawBackground(ctx, W, H);
    await drawCircularAvatarCanvas(ctx, PAD, 56, 62, avatarDataUrl, model.header.displayName, model.header.login);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 24px ${SANS}`;
    ctx.fillText('MY GITHUB REWIND 2026', PAD + 80, 82);
    ctx.fillStyle = '#8FA3C4';
    ctx.font = `500 16px ${MONO}`;
    ctx.fillText(`@${model.header.login} · MONTHLY · LANGUAGES · COLLABORATION`, PAD + 80, 108);

    // Monthly Activity
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('SECTION 03 · MONTHLY ACTIVITY OVERVIEW', PAD, 190);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText('January to December 2026', PAD, 232);

    roundRect(ctx, PAD, 260, CW, 390, 18);
    drawCardShell(ctx, CW, 390);
    if (!model.monthlyActivity.available) {
      ctx.fillStyle = '#9FB3D4';
      ctx.font = `500 22px ${SANS}`;
      ctx.fillText('Monthly contribution data unavailable for this session.', PAD + 40, 460);
    } else {
      const slot = (CW - 80) / 12;
      const bw = slot * 0.56;
      const base = 540;
      const maxH = 200;
      model.monthlyActivity.months.forEach((m, i) => {
        const bx = PAD + 40 + i * slot + (slot - bw) / 2;
        const bh =
          model.monthlyActivity.maxMonthlyCount > 0
            ? Math.max(m.count > 0 ? 10 : 3, (m.count / model.monthlyActivity.maxMonthlyCount) * maxH)
            : 3;
        const isPeak = model.monthlyActivity.busiestMonth?.monthIndex === m.monthIndex;
        roundRect(ctx, bx, base - bh, bw, bh, 6);
        ctx.fillStyle = isPeak ? '#4F8BFF' : m.count > 0 ? '#1D5BFF' : '#132242';
        ctx.fill();

        ctx.fillStyle = isPeak ? '#F2F6FF' : '#9FB3D4';
        ctx.font = `600 16px ${MONO}`;
        ctx.textAlign = 'center';
        ctx.fillText(String(m.count), bx + bw / 2, base - bh - 12);
        ctx.fillText(m.label, bx + bw / 2, base + 28);
      });
      ctx.textAlign = 'left';

      ctx.fillStyle = '#BFD4F7';
      ctx.font = `500 18px ${SANS}`;
      const peakStr = model.monthlyActivity.busiestMonth
        ? `Peak month: ${model.monthlyActivity.busiestMonth.label} (${model.monthlyActivity.busiestMonth.count})`
        : 'Peak month: Unavailable';
      const lowStr = model.monthlyActivity.leastActiveMonth
        ? `Least active recorded month: ${model.monthlyActivity.leastActiveMonth.label} (${model.monthlyActivity.leastActiveMonth.count})`
        : 'Least active month: Not distinct';
      ctx.fillText(`${peakStr}   ·   ${lowStr}`, PAD + 40, 616);
    }

    // Languages
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('SECTION 04 · PROGRAMMING LANGUAGE OVERVIEW', PAD, 730);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText('Languages Inside 2026 Repositories', PAD, 772);

    roundRect(ctx, PAD, 800, CW, 360, 18);
    drawCardShell(ctx, CW, 360);
    if (model.languages.distribution.length === 0) {
      ctx.fillStyle = '#9FB3D4';
      ctx.font = `500 22px ${SANS}`;
      ctx.fillText('No programming languages detected in 2026 public repositories.', PAD + 40, 960);
    } else {
      const denom = model.languages.hasByteBreakdown
        ? model.languages.totalBytes
        : model.languages.distribution.reduce((s, e) => s + e.repoCount, 0);
      let bx = PAD + 40;
      const barW = CW - 80;
      model.languages.distribution.forEach((e, idx) => {
        const val = model.languages.hasByteBreakdown ? e.bytes : e.repoCount;
        const seg = denom > 0 ? Math.max(8, (val / denom) * barW) : 0;
        const drawW = Math.min(seg, Math.max(0, PAD + 40 + barW - bx));
        if (drawW > 0) {
          ctx.fillStyle = LANG_COLORS[idx % LANG_COLORS.length];
          ctx.fillRect(bx, 856, drawW, 24);
          bx += drawW;
        }
      });

      model.languages.distribution.slice(0, 6).forEach((e, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const lx = PAD + 40 + col * ((barW - 48) / 2 + 48);
        const ly = 936 + row * 56;
        ctx.fillStyle = LANG_COLORS[idx % LANG_COLORS.length];
        ctx.beginPath();
        ctx.arc(lx + 8, ly - 6, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F2F6FF';
        ctx.font = `700 22px ${SANS}`;
        ctx.fillText(e.language, lx + 26, ly);
        ctx.fillStyle = '#BFD4F7';
        ctx.font = `500 18px ${MONO}`;
        ctx.textAlign = 'right';
        ctx.fillText(
          model.languages.hasByteBreakdown && e.byteSharePct !== null
            ? `${e.byteSharePct}% (${formatBytes(e.bytes)})`
            : `${e.repoSharePct}% (${e.repoCount} repos)`,
          lx + (barW - 48) / 2,
          ly,
        );
        ctx.textAlign = 'left';
      });

      ctx.fillStyle = '#7F94B8';
      ctx.font = `400 15px ${SANS}`;
      const lines = wrapTextLines(ctx, model.languages.disclaimer, barW, 2);
      lines.forEach((line, i) => ctx.fillText(line, PAD + 40, 1110 + i * 22));
    }

    // PR & Issue activity
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('SECTION 06 · PULL REQUEST & ISSUE ACTIVITY', PAD, 1234);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText('Collaboration Overview', PAD, 1276);

    const hw = (CW - 28) / 2;
    roundRect(ctx, PAD, 1304, hw, 300, 18);
    drawCardShell(ctx, hw, 300);
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 17px ${SANS}`;
    ctx.fillText('PULL REQUESTS', PAD + 30, 1352);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 42px ${MONO}`;
    ctx.fillText(`${model.collaboration.pullRequestsOpened.formatted}`, PAD + 30, 1418);
    ctx.fillStyle = '#9FB3D4';
    ctx.font = `500 18px ${SANS}`;
    ctx.fillText(`Opened · Merged: ${model.collaboration.pullRequestsMerged.formatted}`, PAD + 30, 1456);
    ctx.fillText(
      `Merge rate: ${model.collaboration.prMergeRatePct !== null ? `${model.collaboration.prMergeRatePct}%` : 'Unavailable'}`,
      PAD + 30,
      1498,
    );
    ctx.fillText(`Code reviews: ${model.collaboration.codeReviewsSubmitted.formatted}`, PAD + 30, 1538);

    const rx = PAD + hw + 28;
    roundRect(ctx, rx, 1304, hw, 300, 18);
    drawCardShell(ctx, hw, 300);
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 17px ${SANS}`;
    ctx.fillText('ISSUES & EXTERNAL', rx + 30, 1352);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 42px ${MONO}`;
    ctx.fillText(`${model.collaboration.issuesOpened.formatted}`, rx + 30, 1418);
    ctx.fillStyle = '#9FB3D4';
    ctx.font = `500 18px ${SANS}`;
    ctx.fillText(`Opened · Closed: ${model.collaboration.issuesClosed.formatted}`, rx + 30, 1456);
    ctx.fillText(
      `Close rate: ${model.collaboration.issueCloseRatePct !== null ? `${model.collaboration.issueCloseRatePct}%` : 'Unavailable'}`,
      rx + 30,
      1498,
    );
    ctx.fillText(
      `External PRs / Issues: ${model.collaboration.externalPullRequestsReceived.formatted} / ${model.collaboration.externalIssuesReceived.formatted}`,
      rx + 30,
      1538,
    );

    drawPageFooterCanvas(ctx, model, W, H, 2, TOTAL);
    pages.push(c);
  }

  // ----- Page 3: Repositories + Identity & Achievements -----
  {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    drawBackground(ctx, W, H);
    await drawCircularAvatarCanvas(ctx, PAD, 56, 62, avatarDataUrl, model.header.displayName, model.header.login);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 24px ${SANS}`;
    ctx.fillText('MY GITHUB REWIND 2026', PAD + 80, 82);
    ctx.fillStyle = '#8FA3C4';
    ctx.font = `500 16px ${MONO}`;
    ctx.fillText(`@${model.header.login} · REPOSITORIES · IDENTITY · ACHIEVEMENTS`, PAD + 80, 108);

    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('SECTION 05 · REPOSITORY HIGHLIGHTS', PAD, 190);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText('Notable 2026 Repositories (Stars & Forks: Current Snapshot)', PAD, 232);

    const hw = (CW - 24) / 2;
    if (model.repositories.length === 0) {
      roundRect(ctx, PAD, 260, CW, 120, 16);
      drawCardShell(ctx, CW, 120);
      ctx.fillStyle = '#9FB3D4';
      ctx.font = `500 20px ${SANS}`;
      ctx.fillText('No public repositories created in 2026 UTC were returned.', PAD + 30, 326);
    } else {
      model.repositories.slice(0, 6).forEach((repo, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const rx = PAD + col * (hw + 24);
        const ry = 260 + row * 196;
        roundRect(ctx, rx, ry, hw, 174, 14);
        drawCardShell(ctx, hw, 174);

        ctx.fillStyle = '#F2F6FF';
        ctx.font = `700 24px ${SANS}`;
        ctx.fillText(repo.name, rx + 24, ry + 42);

        ctx.fillStyle = '#9FB3D4';
        ctx.font = `400 16px ${SANS}`;
        const lines = wrapTextLines(ctx, repo.description || 'No description provided.', hw - 48, 2);
        lines.forEach((l, i) => ctx.fillText(l, rx + 24, ry + 72 + i * 22));

        ctx.fillStyle = '#7BA9FF';
        ctx.font = `600 15px ${SANS}`;
        ctx.fillText(repo.highlightReason, rx + 24, ry + 124);

        ctx.fillStyle = '#8FA3C4';
        ctx.font = `500 14px ${MONO}`;
        ctx.fillText(
          `${repo.primaryLanguage ?? 'Unlisted'} · ${repo.createdAt.slice(0, 10)} · Stars ${repo.starsCurrentSnapshot ?? 'N/A'} · Forks ${repo.forksCurrentSnapshot ?? 'N/A'} (snapshot)`,
          rx + 24,
          ry + 152,
        );
      });
    }

    // Identity & Achievements
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('SECTION 07 · DEVELOPER IDENTITY & ACHIEVEMENTS', PAD, 916);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 38px ${SANS}`;
    ctx.fillText(model.identityAndAchievements.personality.title, PAD, 964);

    roundRect(ctx, PAD, 994, CW, 170, 18);
    drawCardShell(ctx, CW, 170, '#09152E');
    ctx.fillStyle = '#BFD4F7';
    ctx.font = `500 22px ${SANS}`;
    ctx.fillText(model.identityAndAchievements.personality.tagline, PAD + 32, 1046);
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `500 17px ${MONO}`;
    const evLines = wrapTextLines(
      ctx,
      model.identityAndAchievements.personality.evidence.join(' · ') || 'No verified evidence available.',
      CW - 64,
      2,
    );
    evLines.forEach((l, i) => ctx.fillText(l, PAD + 32, 1094 + i * 26));

    const aw = (CW - 32) / 3;
    model.identityAndAchievements.achievements.slice(0, 6).forEach((ach, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const ax = PAD + col * (aw + 16);
      const ay = 1200 + row * 170;
      roundRect(ctx, ax, ay, aw, 148, 14);
      drawCardShell(ctx, aw, 148);
      ctx.fillStyle = '#7BA9FF';
      ctx.font = `700 13px ${SANS}`;
      ctx.fillText(ach.category.toUpperCase(), ax + 20, ay + 34);
      ctx.fillStyle = '#F2F6FF';
      ctx.font = `700 21px ${SANS}`;
      ctx.fillText(ach.title, ax + 20, ay + 70);
      ctx.fillStyle = '#9FB3D4';
      ctx.font = `400 15px ${SANS}`;
      const lines = wrapTextLines(ctx, ach.evidence, aw - 40, 2);
      lines.forEach((l, i) => ctx.fillText(l, ax + 20, ay + 102 + i * 20));
    });

    drawPageFooterCanvas(ctx, model, W, H, 3, TOTAL);
    pages.push(c);
  }

  // ----- Page 4: Deep Analytics & Data Completeness -----
  {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    drawBackground(ctx, W, H);
    await drawCircularAvatarCanvas(ctx, PAD, 56, 62, avatarDataUrl, model.header.displayName, model.header.login);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 24px ${SANS}`;
    ctx.fillText('MY GITHUB REWIND 2026', PAD + 80, 82);
    ctx.fillStyle = '#8FA3C4';
    ctx.font = `500 16px ${MONO}`;
    ctx.fillText(`@${model.header.login} · DEEP ANALYTICS · DATA COMPLETENESS`, PAD + 80, 108);

    const da = model.deepAnalytics;
    const ds = da.contributionStats;
    const dp = da.patterns;

    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('SECTION 08 · DEEP ANALYTICS & PATTERNS', PAD, 190);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText('Averages, Consistency & Repository Origins', PAD, 232);

    const qCols = 4;
    const qGap = 18;
    const qW = (CW - qGap * (qCols - 1)) / qCols;
    const qCards = [
      { label: 'DAILY AVG', val: ds.dailyAverage !== null ? String(ds.dailyAverage) : 'N/A', sub: `${ds.recordedDays} recorded days` },
      { label: 'WEEKLY AVG', val: ds.weeklyAverage !== null ? String(ds.weeklyAverage) : 'N/A', sub: ds.mostActiveWeek ? `Peak: ${ds.mostActiveWeek.total}` : 'No peak week' },
      { label: 'MONTHLY AVG', val: ds.monthlyAverage !== null ? String(ds.monthlyAverage) : 'N/A', sub: ds.mostActiveMonth ? `Peak: ${ds.mostActiveMonth.label}` : 'No peak month' },
      { label: 'ACTIVE-DAY RATE', val: dp.consistencyScorePct !== null ? `${dp.consistencyScorePct}%` : 'N/A', sub: `${ds.activeDays ?? 0}/${ds.recordedDays} days` },
    ];
    qCards.forEach((qc, i) => {
      const x = PAD + i * (qW + qGap);
      roundRect(ctx, x, 266, qW, 138, 14);
      drawCardShell(ctx, qW, 138);
      ctx.fillStyle = '#7BA9FF';
      ctx.font = `700 13px ${SANS}`;
      ctx.fillText(qc.label, x + 20, 304);
      ctx.fillStyle = qc.val === 'N/A' ? '#7F94B8' : '#F2F6FF';
      ctx.font = `700 38px ${MONO}`;
      ctx.fillText(qc.val, x + 20, 356);
      ctx.fillStyle = '#8FA3C4';
      ctx.font = `500 14px ${SANS}`;
      ctx.fillText(qc.sub, x + 20, 384);
    });

    // Cadence & Inactive card
    roundRect(ctx, PAD, 434, CW, 190, 16);
    drawCardShell(ctx, CW, 190);
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('WEEKDAY VS WEEKEND & INACTIVE RUNS', PAD + 32, 480);
    const wdPct = dp.weekdayVsWeekend.weekdaySharePct ?? 0;
    const wePct = dp.weekdayVsWeekend.weekendSharePct ?? 0;
    ctx.fillStyle = '#132242';
    ctx.fillRect(PAD + 32, 504, CW - 64, 20);
    if (ds.hasCalendarData && wdPct + wePct > 0) {
      ctx.fillStyle = '#1D5BFF';
      ctx.fillRect(PAD + 32, 504, ((CW - 64) * wdPct) / 100, 20);
      ctx.fillStyle = '#7BA9FF';
      ctx.fillRect(PAD + 32 + ((CW - 64) * wdPct) / 100, 504, ((CW - 64) * wePct) / 100, 20);
    }
    ctx.fillStyle = '#BFD4F7';
    ctx.font = `500 18px ${SANS}`;
    ctx.fillText(
      `Weekdays: ${dp.weekdayVsWeekend.weekdaySharePct !== null ? `${wdPct}%` : 'Unavailable'} (${dp.weekdayVsWeekend.weekdayTotal})   ·   Weekends: ${dp.weekdayVsWeekend.weekendSharePct !== null ? `${wePct}%` : 'Unavailable'} (${dp.weekdayVsWeekend.weekendTotal})   ·   Longest inactive: ${dp.longestInactivePeriod ? `${dp.longestInactivePeriod.days} days` : ds.hasCalendarData ? '0 days' : 'Unavailable'}`,
      PAD + 32,
      556,
    );
    ctx.fillStyle = '#7F94B8';
    ctx.font = `400 15px ${SANS}`;
    ctx.fillText(dp.disclaimer, PAD + 32, 594);

    // Repository Intelligence split
    const riHalf = (CW - 24) / 2;
    const ri = da.repositoryIntelligence;
    roundRect(ctx, PAD, 656, riHalf, 260, 16);
    drawCardShell(ctx, riHalf, 260);
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText(`CREATED IN 2026 UTC (${ri.createdIn2026.length})`, PAD + 28, 702);
    ctx.fillStyle = '#E8F0FF';
    ctx.font = `500 17px ${SANS}`;
    if (ri.createdIn2026.length === 0) {
      ctx.fillText('No public repos created in 2026 UTC.', PAD + 28, 746);
    } else {
      ri.createdIn2026.slice(0, 5).forEach((r, i) => {
        ctx.fillText(`${r.name} · ${r.primaryLanguage ?? 'Unlisted'}`, PAD + 28, 744 + i * 32);
      });
    }

    const rRx = PAD + riHalf + 24;
    roundRect(ctx, rRx, 656, riHalf, 260, 16);
    drawCardShell(ctx, riHalf, 260);
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText(`OLDER / EXTERNAL (${ri.olderContributedIn2026.length})`, rRx + 28, 702);
    ctx.fillStyle = '#E8F0FF';
    ctx.font = `500 17px ${SANS}`;
    if (ri.olderContributedIn2026.length === 0) {
      ctx.fillText('No PR/issue records in older/external repos.', rRx + 28, 746);
    } else {
      ri.olderContributedIn2026.slice(0, 5).forEach((r, i) => {
        ctx.fillText(`${r.fullName} (${r.prsIn2026} PR, ${r.issuesIn2026} iss)`, rRx + 28, 744 + i * 32);
      });
    }

    // Data Completeness box
    const dc = da.completeness;
    roundRect(ctx, PAD, 956, CW, 620, 18);
    drawCardShell(ctx, CW, 620, '#09152E');
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 17px ${SANS}`;
    ctx.fillText('DATA COMPLETENESS & API LIMITATIONS', PAD + 36, 1006);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 28px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${dc.coveragePct}% coverage`, W - PAD - 36, 1006);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#9FB3D4';
    ctx.font = `500 16px ${SANS}`;
    ctx.fillText(dc.coverageFormulaNote, PAD + 36, 1044);

    dc.categories.slice(0, 10).forEach((cat, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cwCat = (CW - 110) / 2;
      const cx = PAD + 36 + col * (cwCat + 38);
      const cy = 1100 + row * 56;
      ctx.fillStyle = '#E8F0FF';
      ctx.font = `500 18px ${SANS}`;
      ctx.fillText(cat.label, cx, cy);
      ctx.fillStyle =
        cat.availability === 'available'
          ? '#7BA9FF'
          : cat.availability === 'partial'
            ? '#E8C57B'
            : '#7F94B8';
      ctx.font = `600 16px ${MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(cat.availability.toUpperCase(), cx + cwCat, cy);
      ctx.textAlign = 'left';
    });

    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.moveTo(PAD + 36, 1390);
    ctx.lineTo(W - PAD - 36, 1390);
    ctx.stroke();

    ctx.fillStyle = '#8FA3C4';
    ctx.font = `400 16px ${SANS}`;
    dc.limitations.slice(0, 3).forEach((lim, idx) => {
      const lines = wrapTextLines(ctx, `- ${lim}`, CW - 72, 1);
      ctx.fillText(lines[0] ?? '', PAD + 36, 1434 + idx * 36);
    });
    ctx.fillStyle = '#6C82A6';
    ctx.font = `500 14px ${MONO}`;
    ctx.fillText(`Snapshot collected: ${dc.collectedAtIso}`, PAD + 36, 1550);

    drawPageFooterCanvas(ctx, model, W, H, 4, TOTAL);
    pages.push(c);
  }

  // ----- Optional Page 5: AI Developer Story & Yearbook -----
  if (includeAiStory) {
    const dsStory = model.developerStory;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    drawBackground(ctx, W, H);
    await drawCircularAvatarCanvas(ctx, PAD, 56, 62, avatarDataUrl, model.header.displayName, model.header.login);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 24px ${SANS}`;
    ctx.fillText('MY GITHUB REWIND 2026', PAD + 80, 82);
    ctx.fillStyle = '#8FA3C4';
    ctx.font = `500 16px ${MONO}`;
    ctx.fillText(`@${model.header.login} · AI DEVELOPER STORY · YEARBOOK`, PAD + 80, 108);

    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText('SECTION 09 · AI DEVELOPER STORY & YEARBOOK', PAD, 186);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText('Your 2026 Narrative in Code', PAD, 228);

    // Disclosure card
    roundRect(ctx, PAD, 256, CW, 98, 14);
    drawCardShell(ctx, CW, 98, '#09152E', 'rgba(79, 139, 255, 0.5)');
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 14px ${SANS}`;
    ctx.fillText('VERIFIED ANALYTICS VS. LOCAL NARRATIVE PROSE', PAD + 26, 290);
    ctx.fillStyle = '#9FB3D4';
    ctx.font = `400 15px ${SANS}`;
    const dLines = wrapTextLines(ctx, dsStory.disclosure, CW - 52, 2);
    dLines.forEach((l, i) => ctx.fillText(l, PAD + 26, 316 + i * 20));

    // 7 Narrative chapters
    let cy = 382;
    dsStory.chapters.forEach((ch) => {
      roundRect(ctx, PAD, cy, CW, 128, 12);
      drawCardShell(ctx, CW, 128);
      ctx.fillStyle = '#7BA9FF';
      ctx.font = `700 13px ${MONO}`;
      ctx.fillText(`CH ${String(ch.chapterNumber).padStart(2, '0')} · ${ch.label.toUpperCase()}`, PAD + 24, cy + 32);

      ctx.fillStyle = '#F2F6FF';
      ctx.font = `700 20px ${SANS}`;
      ctx.fillText(ch.title, PAD + 210, cy + 32);

      ctx.fillStyle = ch.isAvailable ? '#7BA9FF' : '#7F94B8';
      ctx.font = `700 18px ${MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(ch.statValue, W - PAD - 24, cy + 32);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#BFD4F7';
      ctx.font = `400 15px ${SANS}`;
      const nLines = wrapTextLines(ctx, ch.narrative, CW - 48, 2);
      nLines.forEach((l, i) => ctx.fillText(l, PAD + 24, cy + 62 + i * 21));

      ctx.fillStyle = '#6C82A6';
      ctx.font = `500 13px ${MONO}`;
      ctx.fillText(`Evidence: ${ch.evidence}`.slice(0, 108), PAD + 24, cy + 110);
      cy += 142;
    });

    // Evolution summary footer box
    roundRect(ctx, PAD, 1398, CW, 178, 16);
    drawCardShell(ctx, CW, 178, '#09152E');
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 15px ${SANS}`;
    ctx.fillText(`PERSONALITY EVOLUTION · ${dsStory.evolution.primaryTitle.toUpperCase()}`, PAD + 28, 1442);
    ctx.fillStyle = '#E8F0FF';
    ctx.font = `500 18px ${SANS}`;
    const tStr =
      dsStory.evolution.traits.length > 0
        ? dsStory.evolution.traits.map((t) => `[${t.title}]`).join('  ')
        : 'No multi-trait labels forced (thresholds not met or insufficient data).';
    const tLines = wrapTextLines(ctx, tStr, CW - 56, 2);
    tLines.forEach((l, i) => ctx.fillText(l, PAD + 28, 1482 + i * 26));
    ctx.fillStyle = '#8FA3C4';
    ctx.font = `400 15px ${SANS}`;
    ctx.fillText(dsStory.evolution.summary, PAD + 28, 1546);

    drawPageFooterCanvas(ctx, model, W, H, 5, TOTAL);
    pages.push(c);
  }

  // ----- Final Page: Page 6 (with Yearbook) or Page 5 (without Yearbook) -----
  {
    const finalPageNum = includeAiStory ? 6 : 5;
    const finalReveal = model.developerStory.finalReveal;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    drawBackground(ctx, W, H);
    await drawCircularAvatarCanvas(ctx, PAD, 88, 132, avatarDataUrl, model.header.displayName, model.header.login);
    drawCubeEmblem(ctx, W - PAD - 160, 96, 36, 9);

    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 18px ${SANS}`;
    ctx.fillText(
      includeAiStory ? 'SECTION 10 · FINAL REWIND' : 'SECTION 09 · FINAL SUMMARY',
      PAD,
      316,
    );
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `800 ${includeAiStory ? 54 : 72}px ${SANS}`;
    ctx.fillText(includeAiStory ? finalReveal.heading : model.finalSummary.heading, PAD, 398);
    ctx.fillStyle = '#BFD4F7';
    ctx.font = `500 24px ${MONO}`;
    ctx.fillText(`@${model.header.login}  ·  ${model.header.dateRange} (UTC)`, PAD, 452);

    const fStats = includeAiStory
      ? [
          { label: 'TOTAL CONTRIBUTIONS', value: finalReveal.totalContributions },
          { label: 'TOTAL COMMITS', value: finalReveal.totalCommits },
          { label: 'TOP 2026 LANGUAGE', value: finalReveal.topLanguage },
          { label: 'MOST ACTIVE REPOSITORY', value: finalReveal.mostActiveRepository },
          { label: 'BIGGEST MILESTONE', value: finalReveal.biggestMilestone },
          { label: 'DEVELOPER IDENTITY', value: finalReveal.developerIdentity },
        ]
      : [
          { label: 'TOTAL CONTRIBUTIONS', value: model.finalSummary.totalContributionsText },
          { label: 'TOTAL COMMITS', value: model.finalSummary.totalCommitsText },
          { label: 'TOP 2026 LANGUAGE', value: model.finalSummary.topLanguageText },
          { label: 'MOST ACTIVE MONTH', value: model.finalSummary.mostActiveMonthText },
          { label: 'REPOSITORIES CREATED', value: model.finalSummary.repositoryCountText },
          { label: 'DEVELOPER IDENTITY', value: model.finalSummary.developerIdentityText },
        ];
    const fw = (CW - 28) / 2;
    fStats.forEach((s, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = PAD + col * (fw + 28);
      const y = 540 + row * 214;
      roundRect(ctx, x, y, fw, 184, 20);
      drawCardShell(ctx, fw, 184);
      ctx.fillStyle = '#7BA9FF';
      ctx.font = `700 16px ${SANS}`;
      ctx.fillText(s.label, x + 36, y + 58);
      ctx.fillStyle =
        s.value === 'Unavailable' || s.value === 'None verified' ? '#7F94B8' : '#F2F6FF';
      ctx.font = `700 ${s.value.length > 15 ? 32 : 54}px ${SANS}`;
      ctx.fillText(s.value, x + 36, y + 132);
    });

    roundRect(ctx, PAD, 1230, CW, 270, 22);
    drawCardShell(ctx, CW, 270, '#09152E', 'rgba(79, 139, 255, 0.55)');
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `700 18px ${SANS}`;
    ctx.fillText('2026 IN RETROSPECT', PAD + 44, 1296);
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `500 28px ${SANS}`;
    const cLines = wrapTextLines(
      ctx,
      includeAiStory ? finalReveal.closingLine : model.finalSummary.closingStatement,
      CW - 88,
      3,
    );
    cLines.forEach((l, i) => ctx.fillText(l, PAD + 44, 1352 + i * 40));

    drawPageFooterCanvas(ctx, model, W, H, finalPageNum, TOTAL);
    pages.push(c);
  }

  const results: Array<{ pageNumber: number; filename: string; blob: Blob }> = [];
  for (let i = 0; i < pages.length; i += 1) {
    const blob = await new Promise<Blob | null>((resolve) =>
      pages[i].toBlob((res) => resolve(res), 'image/png'),
    );
    if (!blob) {
      throw new Error(`Failed to render report image page ${i + 1}.`);
    }
    results.push({
      pageNumber: i + 1,
      filename: `${model.filenameSlug}-page-${i + 1}.png`,
      blob,
    });
  }
  return results;
}

/**
 * Renders any of the 5 dedicated 1200 × 630 Quorum social share cards.
 */
export async function renderSocialCardCanvas(
  kind: SocialCardKind,
  model: RewindReportModel,
  avatarDataUrl: string | null,
): Promise<HTMLCanvasElement> {
  const W = 1200;
  const H = 630;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  drawBackground(ctx, W, H);

  roundRect(ctx, 40, 40, W - 80, H - 80, 22);
  ctx.strokeStyle = 'rgba(191, 212, 247, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  await drawCircularAvatarCanvas(ctx, 84, 78, 72, avatarDataUrl, model.header.displayName, model.header.login);
  drawCubeEmblem(ctx, W - 188, 76, 26, 7);

  ctx.fillStyle = '#7BA9FF';
  ctx.font = `700 15px ${SANS}`;
  const cardLabel = SOCIAL_CARDS_META.find((m) => m.kind === kind)?.title.toUpperCase() ?? 'GITHUB REWIND 2026';
  ctx.fillText(cardLabel, 176, 108);
  ctx.fillStyle = '#BFD4F7';
  ctx.font = `500 16px ${MONO}`;
  ctx.fillText(`@${model.header.login}  ·  Jan 1 – Dec 31, 2026 (UTC)`, 176, 136);

  if (kind === 'activity') {
    const stats = [
      model.activityOverview.totalContributions,
      model.activityOverview.totalCommits,
      model.activityOverview.pullRequestsOpened,
      model.activityOverview.issuesOpened,
      model.activityOverview.repositoriesCreated,
      model.activityOverview.activeDays,
    ];
    const cw = (W - 168 - 40) / 3;
    stats.forEach((s, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 84 + col * (cw + 20);
      const y = 200 + row * 158;
      roundRect(ctx, x, y, cw, 138, 16);
      drawCardShell(ctx, cw, 138);
      ctx.fillStyle = '#8FA3C4';
      ctx.font = `600 14px ${SANS}`;
      ctx.fillText(s.label.toUpperCase(), x + 24, y + 42);
      ctx.fillStyle = s.availability === 'unavailable' ? '#7F94B8' : '#F2F6FF';
      ctx.font = `700 ${s.availability === 'unavailable' ? 28 : 48}px ${MONO}`;
      ctx.fillText(s.formatted, x + 24, y + 104);
    });
  } else if (kind === 'heatmap') {
    drawHeatmapOnCanvas(ctx, model, 84, 210, W - 168, 14.2, 3.2);
  } else if (kind === 'identity') {
    ctx.fillStyle = '#F2F6FF';
    ctx.font = `800 54px ${SANS}`;
    ctx.fillText(model.identityAndAchievements.personality.title, 84, 276);
    ctx.fillStyle = '#BFD4F7';
    ctx.font = `500 24px ${SANS}`;
    const lines = wrapTextLines(ctx, model.identityAndAchievements.personality.tagline, W - 168, 2);
    lines.forEach((l, i) => ctx.fillText(l, 84, 336 + i * 34));

    roundRect(ctx, 84, 424, W - 168, 96, 16);
    drawCardShell(ctx, W - 168, 96);
    ctx.fillStyle = '#7BA9FF';
    ctx.font = `600 13px ${SANS}`;
    ctx.fillText('SUPPORTING 2026 EVIDENCE', 112, 460);
    ctx.fillStyle = '#E8F0FF';
    ctx.font = `500 16px ${MONO}`;
    ctx.fillText(
      model.identityAndAchievements.personality.evidence.slice(0, 3).join(' · ') ||
        'Insufficient verified data',
      112,
      494,
    );
  } else if (kind === 'languages') {
    const entries = model.languages.distribution.slice(0, 5);
    if (entries.length === 0) {
      ctx.fillStyle = '#9FB3D4';
      ctx.font = `500 24px ${SANS}`;
      ctx.fillText('No programming languages detected in 2026 public repositories.', 84, 320);
    } else {
      ctx.fillStyle = '#F2F6FF';
      ctx.font = `700 32px ${SANS}`;
      ctx.fillText(`Top Language: ${model.languages.topLanguage ?? 'Unavailable'}`, 84, 232);
      entries.forEach((e, idx) => {
        const y = 278 + idx * 50;
        const pct = model.languages.hasByteBreakdown && e.byteSharePct !== null ? e.byteSharePct : e.repoSharePct;
        ctx.fillStyle = '#E8F0FF';
        ctx.font = `600 20px ${SANS}`;
        ctx.fillText(e.language, 84, y + 18);
        roundRect(ctx, 290, y, 660, 22, 11);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fill();
        roundRect(ctx, 290, y, Math.max(12, (pct / 100) * 660), 22, 11);
        ctx.fillStyle = LANG_COLORS[idx % LANG_COLORS.length];
        ctx.fill();
        ctx.fillStyle = '#BFD4F7';
        ctx.font = `600 18px ${MONO}`;
        ctx.textAlign = 'right';
        ctx.fillText(`${pct}%`, W - 84, y + 18);
        ctx.textAlign = 'left';
      });
    }
  } else {
    const list = model.identityAndAchievements.achievements.slice(0, 4);
    if (list.length === 0) {
      ctx.fillStyle = '#9FB3D4';
      ctx.font = `500 24px ${SANS}`;
      ctx.fillText('No verified 2026 milestones reached yet.', 84, 320);
    } else {
      const cw = (W - 168 - 24) / 2;
      list.forEach((ach, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 84 + col * (cw + 24);
        const y = 204 + row * 158;
        roundRect(ctx, x, y, cw, 136, 16);
        drawCardShell(ctx, cw, 136);
        ctx.fillStyle = '#7BA9FF';
        ctx.font = `700 13px ${SANS}`;
        ctx.fillText(ach.category.toUpperCase(), x + 24, y + 38);
        ctx.fillStyle = '#F2F6FF';
        ctx.font = `700 26px ${SANS}`;
        ctx.fillText(ach.title, x + 24, y + 78);
        ctx.fillStyle = '#9FB3D4';
        ctx.font = `400 15px ${SANS}`;
        ctx.fillText(ach.evidence.slice(0, 56), x + 24, y + 110);
      });
    }
  }

  ctx.fillStyle = '#6C82A6';
  ctx.font = `500 13px ${MONO}`;
  ctx.fillText('Verified public GitHub 2026 snapshot · No credentials included', 84, H - 64);

  return c;
}

export async function renderSocialCardBlob(
  kind: SocialCardKind,
  model: RewindReportModel,
  avatarDataUrl: string | null,
): Promise<Blob> {
  const canvas = await renderSocialCardCanvas(kind, model, avatarDataUrl);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((res) => resolve(res), 'image/png'),
  );
  if (!blob) {
    throw new Error(`Unable to render ${kind} social card PNG.`);
  }
  return blob;
}
