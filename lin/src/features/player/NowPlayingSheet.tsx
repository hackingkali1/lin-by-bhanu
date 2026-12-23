import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatedAmbientCanvas } from '../../core/designsystem/AnimatedAmbientCanvas';
import {
  LinInvertedButton,
  LinOutlinedButton,
  LinScrubber,
  SwipeableTrackRow,
} from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import { buildDemoSponsorSegments } from '../../core/innertube/innerTubeService';
import { findActiveLyricIndex } from '../../core/lyrics/lrcParser';
import { romanizeIfSupported } from '../../core/lyrics/lyricsTextProcessor';
import { SHUFFLE_MODE_LABELS } from '../../core/model/constants';
import { formatDurationMs } from '../../core/model/libraryUtils';
import type { NowPlayingDockTab } from '../../core/model/types';
import { audioEngine } from '../../core/playback/audioEngine';
import { useLinStore } from '../../store/useLinStore';
import {
  renderLyricsCardBlob,
  renderMediaCardBlob,
  shareOrDownloadBlob,
  trackCardMeta,
} from '../../util/shareHelper';

export const NowPlayingSheet: React.FC = () => {
  const {
    isPlayerExpanded,
    setPlayerExpanded,
    openDrivingMode,
    queueSnapshot,
    tracks,
    downloads,
    isPlaying,
    isBuffering,
    positionMs,
    durationMs,
    activeStreamInfo,
    artworkPalette,
    mixChips,
    sleepTimerState,
    preferences,
    lyricsResult,
    lyricsLoading,
    lyricsSearchResults,
    lyricsSearching,
    translatedLyricsLines,
    translatingLyrics,
    activeOutputDevice,
    togglePlayPause,
    skipNext,
    skipPrevious,
    seekTo,
    toggleQueueShuffleAction,
    cycleRepeat,
    toggleLike,
    toggleLibrary,
    toggleDownload,
    openAddToPlaylist,
    openSleepTimerSheet,
    openTagEditor,
    openTrackActions,
    openDetail,
    goToAlbum,
    goToArtist,
    openArtistPicker,
    jumpToQueueIndex,
    moveQueueItem,
    removeQueueItem,
    clearUpcomingQueue,
    saveQueueAsPlaylist,
    startMixForTrack,
    selectMixChip,
    playContext,
    playNext,
    addToQueue,
    ensureLyricsLoaded,
    adjustLyricsOffset,
    searchLyricsManual,
    applyLyricsCandidate,
    toggleLyricsDisplayMode,
    updatePref,
    showToast,
  } = useLinStore();

  const [dockTab, setDockTab] = useState<NowPlayingDockTab>('PLAYER');
  const [queuePlaylistName, setQueuePlaylistName] = useState('');
  const [showSaveQueue, setShowSaveQueue] = useState(false);
  const [showManualLyricsModal, setShowManualLyricsModal] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const [lyricsSelectMode, setLyricsSelectMode] = useState(false);
  const [selectedLyricIndices, setSelectedLyricIndices] = useState<number[]>([]);

  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const currentRaw = queueSnapshot.items[queueSnapshot.currentIndex];
  const track = currentRaw
    ? tracks.find((t) => t.videoId === currentRaw.videoId) ?? currentRaw
    : null;

  useEffect(() => {
    if (isPlayerExpanded && dockTab === 'LYRICS' && track) {
      void ensureLyricsLoaded(track);
    }
  }, [isPlayerExpanded, dockTab, track?.videoId]);

  useEffect(() => {
    if (isPlayerExpanded && dockTab === 'LYRICS') {
      activeLineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [positionMs, dockTab, isPlayerExpanded]);

  const sponsorSegments = useMemo(() => {
    if (!track || !preferences.sponsorBlockEnabled) return [];
    return buildDemoSponsorSegments(track.durationMs);
  }, [track?.videoId, track?.durationMs, preferences.sponsorBlockEnabled]);

  if (!isPlayerExpanded || !track) return null;

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const isDownloaded = downloads[track.videoId]?.state === 2;
  const activeLyricIdx =
    lyricsResult?.syncedLines && lyricsResult.syncedLines.length > 0
      ? findActiveLyricIndex(lyricsResult.syncedLines, positionMs, lyricsResult.syncOffsetMs)
      : -1;

  const cyclePlaybackSpeed = () => {
    const speeds = [0.75, 0.9, 1.0, 1.15, 1.25, 1.5];
    const idx = speeds.findIndex((s) => Math.abs(s - preferences.playbackSpeed) < 0.05);
    const next = speeds[(idx + 1) % speeds.length];
    updatePref('playbackSpeed', next);
    showToast(`playback speed: ${next}×`);
  };

  const handleShareTrackCard = async () => {
    try {
      const blob = await renderMediaCardBlob({
        eyebrow: 'LIN · Now Playing',
        title: track.title,
        subtitle: track.artists.map((a) => a.name).join(', '),
        meta: trackCardMeta(track, positionMs),
        thumbnailUrl: track.thumbnailUrl,
        accentColor: accent,
      });
      const res = await shareOrDownloadBlob(
        blob,
        `lin-playing-${track.videoId}.png`,
        track.title,
        `${track.title} — ${track.artists.map((a) => a.name).join(', ')}`
      );
      showToast(res === 'shared' ? 'shared playing card' : 'downloaded playing card png');
    } catch {
      showToast('failed to create share card');
    }
  };

  const handleShareLyricsCard = async () => {
    if (!lyricsResult || selectedLyricIndices.length === 0) return;
    const sorted = [...selectedLyricIndices].sort((a, b) => a - b).slice(0, 6);
    const sourceLines = lyricsResult.syncedLines;
    const chosenText = sorted
      .map((i) => sourceLines[i]?.text || '')
      .filter((t) => t.trim().length > 0);
    if (chosenText.length === 0) {
      showToast('select non-empty lyric lines first');
      return;
    }
    const roms = preferences.lyricsShowRomanized
      ? chosenText.map((t) => romanizeIfSupported(t) || '')
      : undefined;
    try {
      const blob = await renderLyricsCardBlob({
        track,
        selectedLines: chosenText,
        romanizedLines: roms,
        accentColor: accent,
      });
      const res = await shareOrDownloadBlob(
        blob,
        `lin-lyrics-${track.videoId}.png`,
        `${track.title} lyrics`,
        chosenText.join(' / ')
      );
      showToast(res === 'shared' ? 'shared lyrics card' : 'downloaded lyrics card png');
      setLyricsSelectMode(false);
      setSelectedLyricIndices([]);
    } catch {
      showToast('failed to render lyrics card');
    }
  };

  const upcomingCount = Math.max(0, queueSnapshot.items.length - queueSnapshot.currentIndex - 1);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--lin-bg)', color: 'var(--lin-text-primary)' }}
    >
      <AnimatedAmbientCanvas
        palette={artworkPalette}
        energyRef={audioEngine.getEnergyRef()}
        mode={preferences.ambientMode}
        isPlaying={isPlaying}
        isDark={preferences.isDarkTheme}
        reactivity={preferences.ambientReactivity}
        boosted
      />

      {/* Top Header */}
      <header
        className="relative z-10 flex items-center justify-between gap-3 px-4 py-3 backdrop-blur-md"
        style={{
          backgroundColor: 'var(--lin-glass-bg)',
          borderBottom: '1px solid var(--lin-glass-border)',
        }}
      >
        <button
          type="button"
          onClick={() => setPlayerExpanded(false)}
          aria-label="Collapse now playing"
          className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
        >
          <LinIcon name="ChevronDown" size={20} />
        </button>

        <div className="min-w-0 text-center flex-1">
          <div
            className="text-[10px] font-semibold tracking-[0.16em]"
            style={{ color: LIN_BRAND_ORANGE }}
          >
            {formatLinLabel('now playing', cap)}
          </div>
          <div className="truncate text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
            {queueSnapshot.sourceLabel} · {activeOutputDevice.name}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title={formatLinLabel('driving mode', cap)}
            onClick={() => openDrivingMode()}
            className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
          >
            <LinIcon name="Driving" size={18} />
          </button>
          <button
            type="button"
            title={formatLinLabel('sleep timer', cap)}
            onClick={openSleepTimerSheet}
            className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
            style={{
              color: sleepTimerState.kind !== 'off' ? accent : 'var(--lin-text-primary)',
            }}
          >
            <LinIcon name="SleepTimer" size={18} />
          </button>
          <button
            type="button"
            title={formatLinLabel('equalizer', cap)}
            onClick={() => {
              setPlayerExpanded(false);
              openDetail({ type: 'Equalizer' });
            }}
            className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
            style={{ color: preferences.eqEnabled ? accent : 'var(--lin-text-primary)' }}
          >
            <LinIcon name="Equalizer" size={18} />
          </button>
          <button
            type="button"
            title={formatLinLabel('share card', cap)}
            onClick={() => void handleShareTrackCard()}
            className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
          >
            <LinIcon name="Share" size={18} />
          </button>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="relative z-10 flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-3xl h-full flex flex-col">
          {/* TAB: PLAYER */}
          {dockTab === 'PLAYER' && (
            <div className="flex-1 flex flex-col justify-between gap-6 py-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center my-auto">
                {/* Artwork */}
                <div className="flex flex-col items-center">
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label="Toggle playback by tapping artwork"
                    className="relative w-64 h-64 sm:w-80 sm:h-80 overflow-hidden bg-[var(--lin-queue-item-bg)] cursor-pointer group"
                    style={{ border: `1px solid ${accent}66` }}
                  >
                    {track.thumbnailUrl ? (
                      <img
                        src={track.thumbnailUrl}
                        alt={track.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <LinIcon name="Album" size={64} color="var(--lin-text-secondary)" />
                      </div>
                    )}
                    {isBuffering && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-xs tracking-[0.14em]">
                        buffering...
                      </div>
                    )}
                  </button>

                  {activeStreamInfo && (
                    <div
                      className="mt-2 px-2.5 py-0.5 text-[10px] tracking-[0.12em]"
                      style={{
                        border: '1px solid var(--lin-glass-border)',
                        color: 'var(--lin-text-secondary)',
                      }}
                    >
                      {activeStreamInfo.codecLabel} ·{' '}
                      {Math.round(activeStreamInfo.bitrate / 1000)} kbps ·{' '}
                      {activeStreamInfo.clientSource}
                    </div>
                  )}
                </div>

                {/* Metadata + Scrubber + Transport */}
                <div className="space-y-5 min-w-0">
                  <div className="space-y-1.5">
                    <div className="flex items-start gap-2">
                      <h1 className="text-2xl font-light leading-tight flex-1 break-words">
                        {track.title}
                      </h1>
                      {track.isExplicit && (
                        <span
                          className="px-1.5 py-0.5 text-[10px] font-bold shrink-0"
                          style={{ border: '1px solid var(--lin-text-secondary)' }}
                        >
                          E
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          if (track.artists.length > 1) {
                            openArtistPicker(track.artists);
                          } else {
                            setPlayerExpanded(false);
                            goToArtist(track);
                          }
                        }}
                        className="hover:underline cursor-pointer"
                        style={{ color: accent }}
                      >
                        {track.artists.map((a) => a.name).join(', ')}
                      </button>
                      {track.album?.id && (
                        <>
                          <span style={{ color: 'var(--lin-text-secondary)' }}>·</span>
                          <button
                            type="button"
                            onClick={() => {
                              setPlayerExpanded(false);
                              goToAlbum(track);
                            }}
                            className="hover:underline cursor-pointer truncate"
                            style={{ color: 'var(--lin-text-secondary)' }}
                          >
                            {track.album.title}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <LinScrubber
                    positionMs={positionMs}
                    durationMs={durationMs || track.durationMs}
                    onSeek={seekTo}
                    accentColor={accent}
                    sponsorSegments={sponsorSegments}
                  />

                  {/* Main Transport */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={toggleQueueShuffleAction}
                      title={`Shuffle (${SHUFFLE_MODE_LABELS[preferences.shuffleMode]})`}
                      className="p-2.5 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                      style={{
                        color: queueSnapshot.shuffleEnabled
                          ? accent
                          : 'var(--lin-text-secondary)',
                      }}
                    >
                      <LinIcon name="Shuffle" size={18} />
                    </button>

                    <button
                      type="button"
                      onClick={skipPrevious}
                      aria-label="Previous"
                      className="p-3 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                    >
                      <LinIcon name="SkipBack" size={24} />
                    </button>

                    <button
                      type="button"
                      onClick={togglePlayPause}
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                      className="h-14 w-20 flex items-center justify-center cursor-pointer transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--lin-btn-invert-bg)',
                        color: 'var(--lin-btn-invert-text)',
                      }}
                    >
                      <LinIcon name={isPlaying ? 'Pause' : 'Play'} size={24} />
                    </button>

                    <button
                      type="button"
                      onClick={skipNext}
                      aria-label="Next"
                      className="p-3 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                    >
                      <LinIcon name="SkipForward" size={24} />
                    </button>

                    <button
                      type="button"
                      onClick={cycleRepeat}
                      title={`Repeat: ${queueSnapshot.repeatMode}`}
                      className="relative p-2.5 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                      style={{
                        color:
                          queueSnapshot.repeatMode !== 'OFF'
                            ? accent
                            : 'var(--lin-text-secondary)',
                      }}
                    >
                      <LinIcon name="Repeat" size={18} />
                      {queueSnapshot.repeatMode === 'ONE' && (
                        <span className="absolute right-1 top-1 text-[9px] font-bold">1</span>
                      )}
                    </button>
                  </div>

                  {/* Quick Actions Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2" style={{ borderTop: '1px solid var(--lin-glass-border)' }}>
                    <LinOutlinedButton
                      compact
                      active={track.isLiked}
                      accentColor={accent}
                      capitalizeLabels={cap}
                      onClick={() => toggleLike(track)}
                    >
                      <LinIcon name={track.isLiked ? 'HeartFilled' : 'Heart'} size={13} />
                      like
                    </LinOutlinedButton>
                    <LinOutlinedButton
                      compact
                      active={track.inLibrary}
                      accentColor={accent}
                      capitalizeLabels={cap}
                      onClick={() => toggleLibrary(track)}
                    >
                      <LinIcon name={track.inLibrary ? 'Check' : 'Plus'} size={13} />
                      library
                    </LinOutlinedButton>
                    <LinOutlinedButton
                      compact
                      active={isDownloaded}
                      accentColor={accent}
                      capitalizeLabels={cap}
                      onClick={() => void toggleDownload(track)}
                    >
                      <LinIcon name={isDownloaded ? 'Offline' : 'Download'} size={13} />
                      {isDownloaded ? 'cached' : 'download'}
                    </LinOutlinedButton>
                    <LinOutlinedButton
                      compact
                      capitalizeLabels={cap}
                      onClick={() => openAddToPlaylist(track)}
                    >
                      <LinIcon name="PlaylistAdd" size={13} />
                      playlist
                    </LinOutlinedButton>
                    <LinOutlinedButton compact onClick={cyclePlaybackSpeed}>
                      {preferences.playbackSpeed}×
                    </LinOutlinedButton>
                    <LinOutlinedButton
                      compact
                      capitalizeLabels={cap}
                      onClick={() =>
                        openTagEditor({
                          itemId: track.videoId,
                          itemType: 'track',
                          title: track.title,
                        })
                      }
                    >
                      <LinIcon name="Tag" size={13} />
                    </LinOutlinedButton>
                    <LinOutlinedButton
                      compact
                      aria-label="Track options"
                      onClick={() => openTrackActions(track)}
                    >
                      <LinIcon name="MoreVertical" size={13} />
                    </LinOutlinedButton>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: UP NEXT */}
          {dockTab === 'UP_NEXT' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold tracking-[0.14em]" style={{ color: accent }}>
                    {formatLinLabel('up next queue', cap)}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
                    {queueSnapshot.items.length} {formatLinLabel('total tracks', cap)} ·{' '}
                    {upcomingCount} {formatLinLabel('remaining', cap)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <LinOutlinedButton
                    compact
                    capitalizeLabels={cap}
                    onClick={() => setShowSaveQueue((s) => !s)}
                  >
                    <LinIcon name="PlaylistAdd" size={13} />
                    save as playlist
                  </LinOutlinedButton>
                  <LinOutlinedButton
                    compact
                    capitalizeLabels={cap}
                    disabled={upcomingCount === 0}
                    onClick={clearUpcomingQueue}
                  >
                    clear upcoming
                  </LinOutlinedButton>
                </div>
              </div>

              {showSaveQueue && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!queuePlaylistName.trim()) return;
                    saveQueueAsPlaylist(queuePlaylistName.trim());
                    setQueuePlaylistName('');
                    setShowSaveQueue(false);
                  }}
                  className="flex gap-2 p-3"
                  style={{
                    backgroundColor: 'var(--lin-queue-item-bg)',
                    border: `1px solid ${accent}`,
                  }}
                >
                  <input
                    type="text"
                    autoFocus
                    value={queuePlaylistName}
                    onChange={(e) => setQueuePlaylistName(e.target.value)}
                    placeholder={formatLinLabel('new playlist name from queue...', cap)}
                    className="flex-1 px-3 py-1.5 text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--lin-bg)',
                      border: '1px solid var(--lin-glass-border)',
                      color: 'var(--lin-text-primary)',
                    }}
                  />
                  <LinInvertedButton type="submit" compact capitalizeLabels={cap}>
                    save
                  </LinInvertedButton>
                </form>
              )}

              <div style={{ border: '1px solid var(--lin-glass-border)' }}>
                {queueSnapshot.items.map((item, idx) => {
                  const isCurr = idx === queueSnapshot.currentIndex;
                  return (
                    <div
                      key={`${item.videoId}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                      style={{
                        borderBottom: '1px solid var(--lin-glass-border)',
                        backgroundColor: isCurr
                          ? 'var(--lin-queue-item-hover)'
                          : 'transparent',
                        borderLeft: isCurr ? `2px solid ${accent}` : '2px solid transparent',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => jumpToQueueIndex(idx)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className="w-5 text-[11px] tabular-nums shrink-0"
                          style={{
                            color: isCurr ? accent : 'var(--lin-text-secondary)',
                          }}
                        >
                          {isCurr ? '▶' : idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            className="truncate text-sm"
                            style={{ color: isCurr ? accent : 'var(--lin-text-primary)' }}
                          >
                            {item.title}
                          </div>
                          <div
                            className="truncate text-[11px]"
                            style={{ color: 'var(--lin-text-secondary)' }}
                          >
                            {item.artists.map((a) => a.name).join(', ')} ·{' '}
                            {formatDurationMs(item.durationMs)}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveQueueItem(idx, idx - 1)}
                          aria-label="Move queue item up"
                          className="px-2 py-1 text-xs disabled:opacity-30 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                          style={{ border: '1px solid var(--lin-glass-border)' }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx >= queueSnapshot.items.length - 1}
                          onClick={() => moveQueueItem(idx, idx + 1)}
                          aria-label="Move queue item down"
                          className="px-2 py-1 text-xs disabled:opacity-30 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                          style={{ border: '1px solid var(--lin-glass-border)' }}
                        >
                          ↓
                        </button>
                        {!isCurr && (
                          <button
                            type="button"
                            onClick={() => removeQueueItem(idx)}
                            aria-label="Remove from queue"
                            className="p-1.5 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                            style={{ color: 'var(--lin-danger)' }}
                          >
                            <LinIcon name="Close" size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: LYRICS */}
          {dockTab === 'LYRICS' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style={{ borderBottom: '1px solid var(--lin-glass-border)' }}>
                <div className="flex flex-wrap gap-1.5">
                  <LinOutlinedButton
                    compact
                    active={preferences.lyricsShowOriginal}
                    accentColor={accent}
                    capitalizeLabels={cap}
                    onClick={() => void toggleLyricsDisplayMode('lyricsShowOriginal')}
                  >
                    orig
                  </LinOutlinedButton>
                  <LinOutlinedButton
                    compact
                    active={preferences.lyricsShowRomanized}
                    accentColor={accent}
                    capitalizeLabels={cap}
                    onClick={() => void toggleLyricsDisplayMode('lyricsShowRomanized')}
                  >
                    rom
                  </LinOutlinedButton>
                  <LinOutlinedButton
                    compact
                    active={preferences.lyricsShowTranslation}
                    accentColor={accent}
                    capitalizeLabels={cap}
                    onClick={() => void toggleLyricsDisplayMode('lyricsShowTranslation')}
                  >
                    {translatingLyrics ? '...' : `tr (${preferences.lyricsTranslationLanguage})`}
                  </LinOutlinedButton>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <LinOutlinedButton compact onClick={() => adjustLyricsOffset(-100)}>
                    -0.1s
                  </LinOutlinedButton>
                  <span className="text-[11px] tabular-nums px-1" style={{ color: 'var(--lin-text-secondary)' }}>
                    {((lyricsResult?.syncOffsetMs ?? 0) / 1000).toFixed(1)}s
                  </span>
                  <LinOutlinedButton compact onClick={() => adjustLyricsOffset(100)}>
                    +0.1s
                  </LinOutlinedButton>
                  <LinOutlinedButton
                    compact
                    capitalizeLabels={cap}
                    onClick={() => {
                      setManualQuery(`${track.title} ${track.artists[0]?.name || ''}`);
                      setShowManualLyricsModal(true);
                    }}
                  >
                    fix
                  </LinOutlinedButton>
                  {lyricsResult && lyricsResult.syncedLines.length > 0 && (
                    <LinOutlinedButton
                      compact
                      active={lyricsSelectMode}
                      accentColor={accent}
                      capitalizeLabels={cap}
                      onClick={() => {
                        setLyricsSelectMode((s) => !s);
                        setSelectedLyricIndices([]);
                      }}
                    >
                      {lyricsSelectMode ? `share (${selectedLyricIndices.length})` : 'card'}
                    </LinOutlinedButton>
                  )}
                </div>
              </div>

              {lyricsSelectMode && (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 p-3"
                  style={{
                    backgroundColor: 'var(--lin-queue-item-bg)',
                    border: `1px solid ${accent}`,
                  }}
                >
                  <span className="text-xs">
                    {formatLinLabel('tap up to 6 lyric lines to render a share card', cap)}
                  </span>
                  <div className="flex gap-2">
                    <LinOutlinedButton
                      compact
                      capitalizeLabels={cap}
                      onClick={() => {
                        setLyricsSelectMode(false);
                        setSelectedLyricIndices([]);
                      }}
                    >
                      cancel
                    </LinOutlinedButton>
                    <LinInvertedButton
                      compact
                      capitalizeLabels={cap}
                      disabled={selectedLyricIndices.length === 0}
                      onClick={() => void handleShareLyricsCard()}
                    >
                      export png
                    </LinInvertedButton>
                  </div>
                </div>
              )}

              {lyricsLoading ? (
                <div className="py-12 text-center text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
                  {formatLinLabel('loading synchronized lyrics...', cap)}
                </div>
              ) : lyricsResult && lyricsResult.syncedLines.length > 0 ? (
                <div className="space-y-3 py-4">
                  <div className="text-[10px] tracking-[0.14em]" style={{ color: 'var(--lin-text-secondary)' }}>
                    source: {lyricsResult.source}
                  </div>
                  {lyricsResult.syncedLines.map((line, i) => {
                    const isActive = i === activeLyricIdx;
                    const isSelected = selectedLyricIndices.includes(i);
                    const rom = preferences.lyricsShowRomanized
                      ? romanizeIfSupported(line.text)
                      : null;
                    const trLine = preferences.lyricsShowTranslation
                      ? translatedLyricsLines?.[i]
                      : null;
                    const isBlank = !line.text.trim();

                    return (
                      <button
                        key={`${line.timeMs}-${i}`}
                        ref={isActive ? activeLineRef : undefined}
                        type="button"
                        onClick={() => {
                          if (lyricsSelectMode) {
                            setSelectedLyricIndices((prev) =>
                              prev.includes(i)
                                ? prev.filter((x) => x !== i)
                                : prev.length < 6
                                  ? [...prev, i]
                                  : prev
                            );
                          } else {
                            seekTo(Math.max(0, line.timeMs - lyricsResult.syncOffsetMs));
                          }
                        }}
                        className="w-full text-left px-3 py-2 transition-all cursor-pointer block"
                        style={{
                          backgroundColor: isSelected
                            ? `${accent}22`
                            : isActive
                              ? 'var(--lin-queue-item-hover)'
                              : 'transparent',
                          borderLeft: isActive
                            ? `2px solid ${accent}`
                            : isSelected
                              ? `2px solid ${LIN_BRAND_ORANGE}`
                              : '2px solid transparent',
                          opacity: isActive || lyricsSelectMode ? 1 : 0.62,
                        }}
                      >
                        {isBlank ? (
                          <div className="text-sm tracking-[0.4em]" style={{ color: accent }}>
                            • • •
                          </div>
                        ) : (
                          <>
                            {preferences.lyricsShowOriginal && (
                              <div
                                className={`${
                                  isActive ? 'text-xl sm:text-2xl font-medium' : 'text-lg sm:text-xl font-light'
                                } leading-snug`}
                                style={{ color: isActive ? accent : 'var(--lin-text-primary)' }}
                              >
                                {line.text}
                              </div>
                            )}
                            {rom && (
                              <div className="text-xs mt-1" style={{ color: LIN_BRAND_ORANGE }}>
                                {rom}
                              </div>
                            )}
                            {trLine && (
                              <div
                                className="text-xs mt-0.5 italic"
                                style={{ color: 'var(--lin-text-secondary)' }}
                              >
                                {trLine}
                              </div>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="py-10 text-center space-y-3">
                  <div className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
                    {lyricsResult?.plainText || formatLinLabel('no synchronized lyrics found yet.', cap)}
                  </div>
                  <LinOutlinedButton
                    compact
                    capitalizeLabels={cap}
                    onClick={() => {
                      setManualQuery(`${track.title} ${track.artists[0]?.name || ''}`);
                      setShowManualLyricsModal(true);
                    }}
                  >
                    search lrclib manually
                  </LinOutlinedButton>
                </div>
              )}
            </div>
          )}

          {/* TAB: RELATED */}
          {dockTab === 'RELATED' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold tracking-[0.14em]" style={{ color: accent }}>
                    {formatLinLabel('related & radio mix', cap)}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
                    {formatLinLabel('dynamic mix seeds derived from current track', cap)}
                  </div>
                </div>
                <LinInvertedButton
                  compact
                  capitalizeLabels={cap}
                  onClick={() => startMixForTrack(track)}
                >
                  <LinIcon name="RadioMix" size={13} />
                  regenerate mix
                </LinInvertedButton>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {mixChips.map((chip) => (
                  <LinOutlinedButton
                    key={chip.title}
                    compact
                    active={chip.isSelected}
                    accentColor={accent}
                    capitalizeLabels={cap}
                    onClick={() => selectMixChip(chip)}
                  >
                    {chip.title}
                  </LinOutlinedButton>
                ))}
              </div>

              <div style={{ border: '1px solid var(--lin-glass-border)' }}>
                {tracks
                  .filter((t) => t.videoId !== track.videoId)
                  .slice(0, 8)
                  .map((rel) => (
                    <SwipeableTrackRow
                      key={rel.videoId}
                      track={rel}
                      showThumbnail={preferences.showTrackThumbnails}
                      isCurrentTrack={track.videoId === rel.videoId}
                      isPlaying={isPlaying}
                      isDownloaded={downloads[rel.videoId]?.state === 2}
                      accentColor={accent}
                      capitalizeLabels={cap}
                      onPlay={() => void playContext([rel, ...tracks.filter((x) => x.videoId !== rel.videoId)], 0, 'related mix')}
                      onPlayNext={() => playNext(rel)}
                      onAddToQueue={() => addToQueue(rel)}
                      onMoreActions={() => openTrackActions(rel)}
                    />
                  ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Dock Tabs */}
      <footer
        className="relative z-10 grid grid-cols-4 backdrop-blur-md"
        style={{
          backgroundColor: 'var(--lin-glass-bg)',
          borderTop: '1px solid var(--lin-glass-border)',
        }}
      >
        {(
          [
            { id: 'PLAYER', label: 'player' },
            { id: 'UP_NEXT', label: `up next (${queueSnapshot.items.length})` },
            { id: 'LYRICS', label: 'lyrics' },
            { id: 'RELATED', label: 'related' },
          ] as Array<{ id: NowPlayingDockTab; label: string }>
        ).map((t) => {
          const active = dockTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setDockTab(t.id)}
              className="py-3 text-[11px] font-semibold tracking-[0.12em] cursor-pointer transition-colors"
              style={{
                color: active ? accent : 'var(--lin-text-secondary)',
                borderTop: active ? `2px solid ${accent}` : '2px solid transparent',
              }}
            >
              {formatLinLabel(t.label, cap)}
            </button>
          );
        })}
      </footer>

      {/* Manual LRCLIB Fix Dialog */}
      {showManualLyricsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setShowManualLyricsModal(false)}
        >
          <div
            className="w-full max-w-md p-4 space-y-3"
            style={{
              backgroundColor: 'var(--lin-bg)',
              border: '1px solid var(--lin-glass-border)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-[0.1em]">
                {formatLinLabel('manual lrclib search', cap)}
              </span>
              <button
                type="button"
                onClick={() => setShowManualLyricsModal(false)}
                className="p-1 cursor-pointer"
              >
                <LinIcon name="Close" size={16} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void searchLyricsManual(manualQuery);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                autoFocus
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--lin-queue-item-bg)',
                  border: '1px solid var(--lin-glass-border)',
                  color: 'var(--lin-text-primary)',
                }}
              />
              <LinInvertedButton type="submit" compact capitalizeLabels={cap}>
                {lyricsSearching ? '...' : 'search'}
              </LinInvertedButton>
            </form>

            <div className="max-h-60 overflow-y-auto divide-y divide-[var(--lin-glass-border)]">
              {lyricsSearchResults.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => {
                    applyLyricsCandidate(cand);
                    setShowManualLyricsModal(false);
                  }}
                  className="w-full py-2.5 px-2 text-left hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                >
                  <div className="text-xs font-medium">{cand.trackName}</div>
                  <div className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
                    {cand.artistName}
                    {cand.syncedLyrics ? ' · [synced lrc]' : ' · [plain]'}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
