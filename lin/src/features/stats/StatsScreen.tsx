import React, { useMemo } from 'react';
import { LinOutlinedButton, LinTagPill } from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import { STATS_RANGE_LABELS } from '../../core/model/constants';
import { formatDurationMs } from '../../core/model/libraryUtils';
import type { StatsRange } from '../../core/model/types';
import { computeStatsSummary, useLinStore } from '../../store/useLinStore';
import { renderStatsCardBlob, shareOrDownloadBlob } from '../../util/shareHelper';

export const StatsScreen: React.FC = () => {
  const state = useLinStore();
  const {
    preferences,
    statsRange,
    artworkPalette,
    popDetail,
    selectStatsRange,
    playContext,
    openDetail,
    showToast,
  } = state;

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const summary = useMemo(
    () => computeStatsSummary(state),
    [state.playSessions, state.tracks, state.statsRange]
  );

  const mins = Math.floor(summary.totalListenedMs / 60000);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  const totalTimeLabel = hrs > 0 ? `${hrs}h ${remMins}m` : `${remMins}m`;
  const maxHourMs = Math.max(1, ...summary.hourlyMs);

  const handleShareStats = async () => {
    try {
      const blob = await renderStatsCardBlob(summary, accent);
      const res = await shareOrDownloadBlob(
        blob,
        `lin-stats-${statsRange.toLowerCase()}.png`,
        'LIN Listening Stats',
        `Listened ${totalTimeLabel} across ${summary.totalPlays} plays on LIN.`
      );
      showToast(res === 'shared' ? 'shared stats card' : 'downloaded stats card png');
    } catch {
      showToast('unable to export stats card');
    }
  };

  return (
    <div className="space-y-6 pb-8 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <LinOutlinedButton compact capitalizeLabels={cap} onClick={popDetail}>
          <LinIcon name="ArrowLeft" size={14} />
          back
        </LinOutlinedButton>
        <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => void handleShareStats()}>
          <LinIcon name="Share" size={14} />
          share stats card png
        </LinOutlinedButton>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold tracking-[0.14em]" style={{ color: LIN_BRAND_ORANGE }}>
            {formatLinLabel('personal listening telemetry', cap)}
          </div>
          <h1 className="text-2xl font-light mt-1">{formatLinLabel('listening stats', cap)}</h1>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(STATS_RANGE_LABELS) as StatsRange[]).map((r) => (
            <LinTagPill
              key={r}
              label={STATS_RANGE_LABELS[r].label.toLowerCase()}
              active={statsRange === r}
              accentColor={accent}
              capitalizeLabels={cap}
              onClick={() => selectStatsRange(r)}
            />
          ))}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'listening time', value: totalTimeLabel },
          { label: 'total plays', value: String(summary.totalPlays) },
          { label: 'unique artists', value: String(summary.uniqueArtists) },
          { label: 'active streak', value: `${summary.activeStreakDays}d` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4"
            style={{
              backgroundColor: 'var(--lin-queue-item-bg)',
              border: '1px solid var(--lin-glass-border)',
            }}
          >
            <div className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel(kpi.label, cap)}
            </div>
            <div className="text-2xl font-light mt-1 tabular-nums">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Hourly Rhythm Chart */}
      <section
        className="p-4 space-y-3"
        style={{
          backgroundColor: 'var(--lin-queue-item-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-[0.12em]">
            {formatLinLabel('hourly listening rhythm (00:00 – 23:00)', cap)}
          </h2>
          {summary.peakHourOfDay !== null && (
            <span className="text-[11px]" style={{ color: LIN_BRAND_ORANGE }}>
              {formatLinLabel('peak hour:', cap)}{' '}
              {String(summary.peakHourOfDay).padStart(2, '0')}:00
            </span>
          )}
        </div>

        <div className="h-28 flex items-end gap-1 pt-2">
          {summary.hourlyMs.map((ms, hr) => {
            const pct = Math.max(4, Math.round((ms / maxHourMs) * 100));
            const isPeak = hr === summary.peakHourOfDay && ms > 0;
            return (
              <div
                key={hr}
                title={`${String(hr).padStart(2, '0')}:00 — ${formatDurationMs(ms)}`}
                className="flex-1 h-full flex flex-col justify-end items-center gap-1"
              >
                <div
                  className="w-full transition-all"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: isPeak ? LIN_BRAND_ORANGE : ms > 0 ? accent : 'var(--lin-glass-border)',
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="flex justify-between text-[10px] tabular-nums" style={{ color: 'var(--lin-text-secondary)' }}>
          <span>00</span>
          <span>06</span>
          <span>12</span>
          <span>18</span>
          <span>23</span>
        </div>
      </section>

      {/* Top Tracks & Top Artists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section
          className="p-4 space-y-3"
          style={{
            backgroundColor: 'var(--lin-queue-item-bg)',
            border: '1px solid var(--lin-glass-border)',
          }}
        >
          <h2 className="text-xs font-semibold tracking-[0.12em]" style={{ color: accent }}>
            {formatLinLabel('top tracks', cap)}
          </h2>
          {summary.topTracks.length === 0 ? (
            <div className="text-xs py-4" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('play tracks to populate statistics.', cap)}
            </div>
          ) : (
            <div className="divide-y divide-[var(--lin-glass-border)]">
              {summary.topTracks.slice(0, 6).map((item, i) => (
                <button
                  key={item.track.videoId}
                  type="button"
                  onClick={() => void playContext([item.track], 0, 'top stats')}
                  className="w-full flex items-center justify-between gap-3 py-2 text-left hover:bg-[var(--lin-queue-item-hover)] px-1 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">
                      {i + 1}. {item.track.title}
                    </div>
                    <div className="text-[11px] truncate" style={{ color: 'var(--lin-text-secondary)' }}>
                      {item.track.artists.map((a) => a.name).join(', ')}
                    </div>
                  </div>
                  <div className="text-right shrink-0 text-[11px] tabular-nums">
                    <div>{item.playCount}×</div>
                    <div style={{ color: 'var(--lin-text-secondary)' }}>
                      {formatDurationMs(item.totalListenedMs)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section
          className="p-4 space-y-3"
          style={{
            backgroundColor: 'var(--lin-queue-item-bg)',
            border: '1px solid var(--lin-glass-border)',
          }}
        >
          <h2 className="text-xs font-semibold tracking-[0.12em]" style={{ color: accent }}>
            {formatLinLabel('top artists', cap)}
          </h2>
          {summary.topArtists.length === 0 ? (
            <div className="text-xs py-4" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('no artist play data yet.', cap)}
            </div>
          ) : (
            <div className="divide-y divide-[var(--lin-glass-border)]">
              {summary.topArtists.slice(0, 6).map((ar, i) => (
                <button
                  key={ar.name}
                  type="button"
                  onClick={() =>
                    ar.artistId && openDetail({ type: 'Artist', browseId: ar.artistId })
                  }
                  className="w-full flex items-center justify-between gap-3 py-2 text-left hover:bg-[var(--lin-queue-item-hover)] px-1 cursor-pointer"
                >
                  <span className="text-xs font-medium truncate">
                    {i + 1}. {ar.name}
                  </span>
                  <span className="text-[11px] tabular-nums shrink-0" style={{ color: 'var(--lin-text-secondary)' }}>
                    {ar.playCount} {formatLinLabel('plays', cap)} · {formatDurationMs(ar.totalListenedMs)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
