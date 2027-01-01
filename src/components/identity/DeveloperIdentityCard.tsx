import { memo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  ExternalLink,
  Globe,
  MapPin,
  Sparkles,
  User,
} from 'lucide-react';
import type { GitHubAccountInfo, GitHubActivityReport } from '../../../server/githubTypes';
import type { PersonalityAnalysis } from '../../utils/developerIdentity';
import type { RewindInsights } from '../../utils/rewindInsights';
import { AnimatedNumber } from '../AnimatedNumber';

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

interface DeveloperIdentityCardProps {
  profile: GitHubAccountInfo | null;
  report: GitHubActivityReport;
  insights: RewindInsights;
  personality: PersonalityAnalysis;
  reducedMotion: boolean;
}

function formatSnapshotNumber(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 'Unavailable';
  }
  return NUMBER_FORMATTER.format(value);
}

function getSafeBlogHref(blog: string | null | undefined): string | null {
  if (!blog) return null;
  const trimmed = blog.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  try {
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getInitials(name: string | null, login: string): string {
  const source = (name || login || 'GH').trim();
  const parts = source.split(/[\s_-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export const DeveloperIdentityCard = memo(function DeveloperIdentityCard({
  profile,
  report,
  insights,
  personality,
  reducedMotion,
}: DeveloperIdentityCardProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const login = profile?.login ?? report.targetUsername;
  const displayName = profile?.name ?? null;
  const avatarUrl = !avatarFailed ? profile?.avatarUrl ?? null : null;
  const profileUrl = profile?.profileUrl ?? `https://github.com/${encodeURIComponent(login)}`;
  const blogHref = getSafeBlogHref(profile?.blog);
  const memberSince = profile?.accountCreatedAt ? profile.accountCreatedAt.slice(0, 4) : null;

  const oc = report.ownerContributions;

  const snapshotStats = [
    { label: 'Public Repos', value: formatSnapshotNumber(profile?.publicRepos) },
    { label: 'Followers', value: formatSnapshotNumber(profile?.followers) },
    { label: 'Following', value: formatSnapshotNumber(profile?.following) },
  ];

  const historicalStats = [
    {
      label: 'Commit Contributions',
      metric: oc.commits,
      fallback: null,
    },
    {
      label: 'Calendar Total',
      metric: oc.calendarTotalContributions,
      fallback: insights.calendarDaysCount > 0 ? insights.calendarTotal : null,
    },
    {
      label: 'Active Days',
      metric: null,
      fallback: insights.calendarDaysCount > 0 ? insights.activeDaysCount : null,
    },
    {
      label: 'PRs Opened',
      metric: oc.pullRequestsOpened,
      fallback: null,
    },
    {
      label: 'PRs Merged',
      metric: oc.pullRequestsMerged,
      fallback: null,
    },
    {
      label: 'Repos Created (2026)',
      metric: oc.repositoriesCreated,
      fallback: null,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Split Identity Card: Current Profile Snapshot vs Historical 2026 UTC Summary */}
      <div
        className="quorum-glass-panel rounded-xl p-6 sm:p-8"
        data-testid="developer-identity-card"
      >
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: Current GitHub Profile Snapshot */}
          <div className="min-w-0 lg:col-span-6 lg:border-r lg:border-white/[0.08] lg:pr-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
                Current GitHub Profile Snapshot
              </p>
              <a
                href={profileUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9FB3D4] transition-colors hover:text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
              >
                Open profile
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-5 flex min-w-0 items-start gap-3.5 sm:gap-5">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={`${login} GitHub avatar`}
                  width={76}
                  height={76}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-14 w-14 shrink-0 rounded-xl border border-[#4F8BFF]/35 object-cover sm:h-[76px] sm:w-[76px]"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#4F8BFF]/35 bg-[#0C1A38] font-display text-base font-bold text-[#BFD4F7] sm:h-[76px] sm:w-[76px] sm:text-lg"
                >
                  {displayName || login ? (
                    getInitials(displayName, login)
                  ) : (
                    <User className="h-6 w-6" />
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h3 className="break-words font-display text-xl font-bold tracking-tight text-[#F2F6FF] sm:text-[1.75rem]">
                  {displayName || `@${login}`}
                </h3>
                <p className="mt-0.5 break-all font-mono text-xs text-[#8FA3C4] sm:text-sm">
                  @{login}
                </p>
                {profile?.bio ? (
                  <p className="mt-2.5 break-words text-sm leading-relaxed text-[#C2D4F2]">
                    {profile.bio}
                  </p>
                ) : (
                  <p className="mt-2.5 text-sm text-[#7F94B8]">
                    No public bio provided on the current GitHub profile snapshot.
                  </p>
                )}
              </div>
            </div>

            {/* Metadata row */}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#9FB3D4]">
              {profile?.company ? (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
                  {profile.company}
                </span>
              ) : null}
              {profile?.location ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
                  {profile.location}
                </span>
              ) : null}
              {blogHref ? (
                <a
                  href={blogHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#F2F6FF]"
                >
                  <Globe className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
                  Website
                </a>
              ) : null}
              {memberSince ? (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <CalendarDays className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
                  On GitHub since {memberSince}
                </span>
              ) : null}
            </div>

            {/* Current snapshot numeric stats */}
            <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-white/[0.08] pt-5">
              {snapshotStats.map((stat) => (
                <div key={stat.label}>
                  <dt className="text-[11px] font-medium tracking-wide text-[#7F94B8]">
                    {stat.label}
                  </dt>
                  <dd
                    className={`mt-1.5 font-mono tabular-nums ${
                      stat.value === 'Unavailable'
                        ? 'text-sm font-medium text-[#7F94B8]'
                        : 'text-xl font-bold text-[#E8F0FF] sm:text-2xl'
                    }`}
                  >
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[11px] text-[#6C82A6]">
              Snapshot values reflect the account right now and are separate from historical 2026
              UTC activity.
            </p>
          </div>

          {/* Right: Historical 2026 UTC Activity Summary */}
          <div className="flex min-w-0 flex-col justify-between lg:col-span-6 lg:pl-2">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
                  Historical 2026 Activity Summary
                </p>
                <span className="font-mono text-[11px] text-[#7F94B8] tabular-nums">
                  Jan 1 – Dec 31, 2026 UTC
                </span>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
                {historicalStats.map((item) => (
                  <div key={item.label} className="border-t border-white/[0.08] pt-3.5">
                    <dt className="text-xs text-[#8FA3C4]">{item.label}</dt>
                    <dd className="mt-1.5">
                      {item.metric ? (
                        <AnimatedNumber
                          metric={item.metric}
                          reducedMotion={reducedMotion}
                          className="text-2xl font-bold text-[#F2F6FF] sm:text-[1.75rem]"
                        />
                      ) : (
                        <AnimatedNumber
                          value={item.fallback}
                          reducedMotion={reducedMotion}
                          className="text-2xl font-bold text-[#F2F6FF] sm:text-[1.75rem]"
                        />
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.08] pt-4 text-xs text-[#8FA3C4]">
              <span>
                Longest 2026 streak:{' '}
                <strong className="font-mono font-semibold text-[#E8F0FF] tabular-nums">
                  {insights.calendarDaysCount > 0 ? `${insights.longestStreak2026} days` : 'Unavailable'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Issues opened:{' '}
                <strong className="font-mono font-semibold text-[#E8F0FF] tabular-nums">
                  {oc.issuesOpened.availability !== 'unavailable' && oc.issuesOpened.value !== null
                    ? NUMBER_FORMATTER.format(oc.issuesOpened.value)
                    : 'Unavailable'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Reviews:{' '}
                <strong className="font-mono font-semibold text-[#E8F0FF] tabular-nums">
                  {oc.codeReviewsSubmitted.availability !== 'unavailable' &&
                  oc.codeReviewsSubmitted.value !== null
                    ? NUMBER_FORMATTER.format(oc.codeReviewsSubmitted.value)
                    : 'Unavailable'}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Coding Personality Analysis Panel */}
      <div
        className="quorum-glass-card rounded-xl p-6 sm:p-8"
        data-testid="personality-analysis-panel"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#7BA9FF]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Coding Personality Analysis</span>
              <span aria-hidden="true" className="text-[#4F688F]">
                ·
              </span>
              <span className="text-[#8FA3C4]">
                {personality.status === 'derived'
                  ? 'Evidence-backed title'
                  : personality.status === 'zero'
                    ? 'No title assigned (zero activity)'
                    : 'No title assigned (insufficient data)'}
              </span>
            </div>

            <h3 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#F2F6FF] sm:text-3xl">
              {personality.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#BFD4F7] sm:text-base">
              {personality.tagline}
            </p>
          </div>

          {personality.preferredLanguages.length > 0 ? (
            <div className="shrink-0 lg:text-right">
              <p className="text-[11px] font-medium tracking-wide text-[#7F94B8]">
                Preferred 2026 Languages
              </p>
              <p className="mt-1.5 font-mono text-sm font-medium text-[#E8F0FF]">
                {personality.preferredLanguages.join(' · ')}
              </p>
            </div>
          ) : null}
        </div>

        <div className="mt-6 grid gap-6 border-t border-white/[0.08] pt-6 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-[11px] font-medium tracking-wide text-[#7F94B8]">Working Pattern</p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#DCE7FA]">
              {personality.workingPattern}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium tracking-wide text-[#7F94B8]">Consistency</p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#DCE7FA]">
              {personality.consistencyNote}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium tracking-wide text-[#7F94B8]">Collaboration</p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#DCE7FA]">
              {personality.collaborationPattern}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium tracking-wide text-[#7F94B8]">
              Most Active Period
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#DCE7FA]">
              {personality.mostActivePeriod ?? 'Unavailable from the current 2026 calendar.'}
            </p>
          </div>
        </div>

        {personality.evidence.length > 0 ? (
          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-white/[0.08] pt-4 text-xs text-[#9FB3D4]">
            <span className="font-medium text-[#7BA9FF]">Supporting evidence:</span>
            {personality.evidence.map((item, idx) => (
              <span key={item} className="inline-flex items-center gap-x-3">
                {idx > 0 ? (
                  <span aria-hidden="true" className="text-[#4F688F]">
                    ·
                  </span>
                ) : null}
                <span>{item}</span>
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
});
