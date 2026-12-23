import React from 'react';
import { LinOutlinedButton, LinSquareToggle } from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import {
  ALL_CONTENT_REGIONS,
  AMBIENT_MODE_LABELS,
  AMBIENT_REACTIVITY_CONFIG,
  AUDIO_QUALITY_LABELS,
  SHUFFLE_MODE_LABELS,
} from '../../core/model/constants';
import { formatStorageBytes } from '../../core/model/libraryUtils';
import type {
  AmbientMode,
  AmbientReactivity,
  AudioQuality,
  ShuffleMode,
} from '../../core/model/types';
import { useLinStore } from '../../store/useLinStore';

export const SettingsScreen: React.FC = () => {
  const {
    preferences,
    session,
    downloads,
    artworkPalette,
    popDetail,
    openDetail,
    openLoginScreen,
    signOut,
    updatePref,
    toggleTheme,
    toggleOfflineMode,
    syncSmartDownloadsNow,
    syncRecentlyPlayedDownloadsNow,
    clearStreamCache,
    deleteAllDownloads,
    exportBackupJson,
    importBackupJson,
    showToast,
  } = useLinStore();

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const totalBytes = Object.values(downloads)
    .filter((d) => d.state === 2)
    .reduce((sum, d) => sum + d.bytesDownloaded, 0);

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lin-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('exported settings & tags backup');
  };

  const Section: React.FC<{ title: string; children: React.ReactNode }> = ({
    title,
    children,
  }) => (
    <section
      className="space-y-3 p-4"
      style={{
        backgroundColor: 'var(--lin-queue-item-bg)',
        border: '1px solid var(--lin-glass-border)',
      }}
    >
      <h2
        className="text-[11px] font-semibold tracking-[0.14em] pb-2"
        style={{ color: LIN_BRAND_ORANGE, borderBottom: '1px solid var(--lin-glass-border)' }}
      >
        {formatLinLabel(title, cap)}
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );

  const ToggleRow: React.FC<{
    label: string;
    hint?: string;
    checked: boolean;
    onChange: (v: boolean) => void;
  }> = ({ label, hint, checked, onChange }) => (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-xs font-medium">{formatLinLabel(label, cap)}</div>
        {hint && (
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--lin-text-secondary)' }}>
            {formatLinLabel(hint, cap)}
          </div>
        )}
      </div>
      <LinSquareToggle
        checked={checked}
        onChange={onChange}
        ariaLabel={label}
        accentColor={accent}
      />
    </div>
  );

  return (
    <div className="space-y-6 pb-8 max-w-4xl">
      <div className="flex items-center justify-between">
        <LinOutlinedButton compact capitalizeLabels={cap} onClick={popDetail}>
          <LinIcon name="ArrowLeft" size={14} />
          back
        </LinOutlinedButton>
        <div className="flex gap-2">
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            onClick={() => openDetail({ type: 'Equalizer' })}
          >
            <LinIcon name="Equalizer" size={14} />
            equalizer
          </LinOutlinedButton>
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            onClick={() => openDetail({ type: 'Stats' })}
          >
            <LinIcon name="BarChart" size={14} />
            stats
          </LinOutlinedButton>
        </div>
      </div>

      <div>
        <div className="text-[11px] font-semibold tracking-[0.14em]" style={{ color: LIN_BRAND_ORANGE }}>
          {formatLinLabel('preferences & engine control', cap)}
        </div>
        <h1 className="text-2xl font-light mt-1">{formatLinLabel('settings', cap)}</h1>
      </div>

      {/* Account */}
      <Section title="google & youtube music account">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">
              {session?.mode === 'google_oauth' && session.verified
                ? `${session.accountName} (Google OAuth)`
                : session?.mode === 'cookie' && session.verified
                  ? `${session.accountName} (YTM Cookies)`
                  : formatLinLabel('live guest discovery (not signed in)', cap)}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
              {session?.verified
                ? `${session.email || session.accountHandle} · automatic sync enabled`
                : formatLinLabel(
                    'streaming public youtube music catalog; sign in with google to auto-sync your library',
                    cap
                  )}
            </div>
          </div>
          <div className="flex gap-2">
            <LinOutlinedButton compact capitalizeLabels={cap} onClick={openLoginScreen}>
              {session?.verified ? 'manage account' : 'sign in with google'}
            </LinOutlinedButton>
            {session?.verified && (
              <LinOutlinedButton
                compact
                capitalizeLabels={cap}
                style={{ color: 'var(--lin-danger)' }}
                onClick={signOut}
              >
                sign out
              </LinOutlinedButton>
            )}
          </div>
        </div>
      </Section>

      {/* Appearance & Ambient Engine */}
      <Section title="appearance & ambient canvas">
        <ToggleRow
          label="dark oled theme"
          hint="switch between pure #000000 oled dark and #ffffff light"
          checked={preferences.isDarkTheme}
          onChange={toggleTheme}
        />
        <ToggleRow
          label="capitalize ui labels"
          hint="toggle lowercase brutalist vs title case labels"
          checked={preferences.capitalizeLabels}
          onChange={(v) => updatePref('capitalizeLabels', v)}
        />
        <ToggleRow
          label="show track thumbnails in lists"
          checked={preferences.showTrackThumbnails}
          onChange={(v) => updatePref('showTrackThumbnails', v)}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <label className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('ambient shader mode', cap)}
            </label>
            <select
              value={preferences.ambientMode}
              onChange={(e) => updatePref('ambientMode', e.target.value as AmbientMode)}
              className="w-full px-2.5 py-2 text-xs outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--lin-bg)',
                border: '1px solid var(--lin-glass-border)',
                color: 'var(--lin-text-primary)',
              }}
            >
              {(Object.keys(AMBIENT_MODE_LABELS) as AmbientMode[]).map((k) => (
                <option key={k} value={k}>
                  {formatLinLabel(AMBIENT_MODE_LABELS[k], cap)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('ambient audio reactivity', cap)}
            </label>
            <select
              value={preferences.ambientReactivity}
              onChange={(e) =>
                updatePref('ambientReactivity', e.target.value as AmbientReactivity)
              }
              className="w-full px-2.5 py-2 text-xs outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--lin-bg)',
                border: '1px solid var(--lin-glass-border)',
                color: 'var(--lin-text-primary)',
              }}
            >
              {(Object.keys(AMBIENT_REACTIVITY_CONFIG) as AmbientReactivity[]).map((k) => (
                <option key={k} value={k}>
                  {formatLinLabel(AMBIENT_REACTIVITY_CONFIG[k].label, cap)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Section>

      {/* Audio & Playback */}
      <Section title="audio & playback dsp">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('streaming audio quality', cap)}
            </label>
            <select
              value={preferences.audioQuality}
              onChange={(e) => updatePref('audioQuality', e.target.value as AudioQuality)}
              className="w-full px-2.5 py-2 text-xs outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--lin-bg)',
                border: '1px solid var(--lin-glass-border)',
                color: 'var(--lin-text-primary)',
              }}
            >
              {(Object.keys(AUDIO_QUALITY_LABELS) as AudioQuality[]).map((k) => (
                <option key={k} value={k}>
                  {formatLinLabel(AUDIO_QUALITY_LABELS[k], cap)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('shuffle strategy', cap)}
            </label>
            <select
              value={preferences.shuffleMode}
              onChange={(e) => updatePref('shuffleMode', e.target.value as ShuffleMode)}
              className="w-full px-2.5 py-2 text-xs outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--lin-bg)',
                border: '1px solid var(--lin-glass-border)',
                color: 'var(--lin-text-primary)',
              }}
            >
              {(Object.keys(SHUFFLE_MODE_LABELS) as ShuffleMode[]).map((k) => (
                <option key={k} value={k}>
                  {SHUFFLE_MODE_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <ToggleRow
          label="normalize volume"
          hint="applies replaygain-style headroom limiting"
          checked={preferences.normalizeVolume}
          onChange={(v) => updatePref('normalizeVolume', v)}
        />
        <ToggleRow
          label="micro-fade on pause/resume"
          checked={preferences.microFadeOnPause}
          onChange={(v) => updatePref('microFadeOnPause', v)}
        />
        <ToggleRow
          label="skip silence"
          hint="automatically fast-forwards silent sections"
          checked={preferences.skipSilence}
          onChange={(v) => updatePref('skipSilence', v)}
        />
        <ToggleRow
          label="auto mix"
          hint="append radio recommendations when queue finishes"
          checked={preferences.autoMix}
          onChange={(v) => updatePref('autoMix', v)}
        />
        <ToggleRow
          label="sponsorblock segment skipper"
          hint="skip non-music intros/outros from sponsorblock api"
          checked={preferences.sponsorBlockEnabled}
          onChange={(v) => updatePref('sponsorBlockEnabled', v)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs">
            {formatLinLabel('crossfade duration:', cap)} {preferences.crossfadeSeconds}s
          </span>
          <input
            type="range"
            min={0}
            max={12}
            step={1}
            value={preferences.crossfadeSeconds}
            onChange={(e) => updatePref('crossfadeSeconds', parseInt(e.target.value, 10))}
            className="w-48 accent-[var(--lin-accent)] cursor-pointer"
          />
        </div>
      </Section>

      {/* Offline & Downloads */}
      <Section title="offline cache & smart downloads">
        <ToggleRow
          label="offline mode"
          hint="restrict playback & browsing to cached tracks"
          checked={preferences.offlineMode}
          onChange={toggleOfflineMode}
        />
        <ToggleRow
          label="smart downloads"
          hint="auto-cache liked & library songs into indexeddb"
          checked={preferences.smartDownloadsEnabled}
          onChange={(v) => updatePref('smartDownloadsEnabled', v)}
        />
        <ToggleRow
          label="cache recently played tracks"
          checked={preferences.recentlyPlayedDownloadsEnabled}
          onChange={(v) => updatePref('recentlyPlayedDownloadsEnabled', v)}
        />

        <div className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
          {formatLinLabel('cached audio footprint:', cap)} {formatStorageBytes(totalBytes)}
        </div>

        <div className="flex flex-wrap gap-2">
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            onClick={() => void syncSmartDownloadsNow()}
          >
            sync smart downloads
          </LinOutlinedButton>
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            onClick={() => void syncRecentlyPlayedDownloadsNow()}
          >
            sync recent cache
          </LinOutlinedButton>
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            onClick={() => void clearStreamCache()}
          >
            clear stream cache
          </LinOutlinedButton>
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            style={{ color: 'var(--lin-danger)' }}
            onClick={() => void deleteAllDownloads()}
          >
            wipe all downloads
          </LinOutlinedButton>
        </div>
      </Section>

      {/* Region, Lyrics & Backup */}
      <Section title="region, lyrics & backup">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('content region', cap)}
            </label>
            <select
              value={preferences.contentRegion}
              onChange={(e) => updatePref('contentRegion', e.target.value)}
              className="w-full px-2.5 py-2 text-xs outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--lin-bg)',
                border: '1px solid var(--lin-glass-border)',
                color: 'var(--lin-text-primary)',
              }}
            >
              {ALL_CONTENT_REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name} ({r.code})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('lyrics translation language', cap)}
            </label>
            <select
              value={preferences.lyricsTranslationLanguage}
              onChange={(e) => updatePref('lyricsTranslationLanguage', e.target.value)}
              className="w-full px-2.5 py-2 text-xs outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--lin-bg)',
                border: '1px solid var(--lin-glass-border)',
                color: 'var(--lin-text-primary)',
              }}
            >
              <option value="en">English (en)</option>
              <option value="es">Spanish (es)</option>
              <option value="fr">French (fr)</option>
              <option value="de">German (de)</option>
              <option value="ja">Japanese (ja)</option>
              <option value="ko">Korean (ko)</option>
              <option value="hi">Hindi (hi)</option>
            </select>
          </div>
        </div>

        <ToggleRow
          label="record listening statistics"
          checked={preferences.reportPlaybackHistory}
          onChange={(v) => updatePref('reportPlaybackHistory', v)}
        />

        <div className="flex flex-wrap gap-2 pt-2">
          <LinOutlinedButton compact capitalizeLabels={cap} onClick={handleDownloadBackup}>
            export backup json
          </LinOutlinedButton>
          <label
            className="inline-flex items-center px-2.5 py-1.5 text-xs font-medium cursor-pointer hover:bg-[var(--lin-queue-item-hover)]"
            style={{ border: '1px solid var(--lin-glass-border)' }}
          >
            {formatLinLabel('restore backup json', cap)}
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then((raw) => {
                  if (!importBackupJson(raw)) {
                    showToast('invalid backup json file');
                  }
                });
              }}
            />
          </label>
        </div>
      </Section>
    </div>
  );
};
