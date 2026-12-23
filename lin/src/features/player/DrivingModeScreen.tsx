import React from 'react';
import { LinInvertedButton, LinOutlinedButton, LinScrubber } from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import { useLinStore } from '../../store/useLinStore';

export const DrivingModeScreen: React.FC = () => {
  const {
    showDrivingMode,
    closeDrivingMode,
    queueSnapshot,
    tracks,
    isPlaying,
    positionMs,
    durationMs,
    artworkPalette,
    preferences,
    togglePlayPause,
    skipNext,
    skipPrevious,
    seekTo,
    toggleLike,
    openSleepTimerSheet,
  } = useLinStore();

  if (!showDrivingMode) return null;

  const raw = queueSnapshot.items[queueSnapshot.currentIndex];
  const track = raw ? tracks.find((t) => t.videoId === raw.videoId) ?? raw : null;
  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between p-6 select-none"
      style={{ backgroundColor: '#000000', color: '#FFFFFF' }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em]" style={{ color: LIN_BRAND_ORANGE }}>
          <LinIcon name="Driving" size={18} />
          <span>{formatLinLabel('driving mode', cap)}</span>
        </div>

        <LinOutlinedButton compact capitalizeLabels={cap} onClick={closeDrivingMode}>
          <LinIcon name="Close" size={14} />
          exit driving
        </LinOutlinedButton>
      </div>

      {track ? (
        <div className="my-auto max-w-2xl mx-auto w-full space-y-8 text-center">
          <div className="space-y-2">
            <div className="text-3xl sm:text-5xl font-light tracking-tight leading-tight">
              {track.title}
            </div>
            <div className="text-lg sm:text-xl text-neutral-400">
              {track.artists.map((a) => a.name).join(', ')}
            </div>
          </div>

          <LinScrubber
            positionMs={positionMs}
            durationMs={durationMs || track.durationMs}
            onSeek={seekTo}
            accentColor={accent}
          />

          <div className="grid grid-cols-3 gap-4 pt-2">
            <button
              type="button"
              onClick={skipPrevious}
              aria-label="Previous track"
              className="h-24 flex items-center justify-center border border-white/15 hover:bg-white/10 cursor-pointer"
            >
              <LinIcon name="SkipBack" size={34} />
            </button>
            <LinInvertedButton
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="h-24 text-lg"
            >
              <LinIcon name={isPlaying ? 'Pause' : 'Play'} size={36} />
            </LinInvertedButton>
            <button
              type="button"
              onClick={skipNext}
              aria-label="Next track"
              className="h-24 flex items-center justify-center border border-white/15 hover:bg-white/10 cursor-pointer"
            >
              <LinIcon name="SkipForward" size={34} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => toggleLike(track)}
              className="py-4 flex items-center justify-center gap-2 border text-sm font-medium cursor-pointer"
              style={{
                borderColor: track.isLiked ? accent : 'rgba(255,255,255,0.18)',
                color: track.isLiked ? accent : '#FFFFFF',
              }}
            >
              <LinIcon name={track.isLiked ? 'HeartFilled' : 'Heart'} size={18} />
              {formatLinLabel(track.isLiked ? 'liked' : 'like track', cap)}
            </button>
            <button
              type="button"
              onClick={openSleepTimerSheet}
              className="py-4 flex items-center justify-center gap-2 border border-white/20 text-sm font-medium cursor-pointer"
            >
              <LinIcon name="SleepTimer" size={18} />
              {formatLinLabel('sleep timer', cap)}
            </button>
          </div>
        </div>
      ) : (
        <div className="my-auto text-center text-sm text-neutral-400">
          {formatLinLabel('no active track queued.', cap)}
        </div>
      )}

      <div className="text-center text-[11px] tracking-[0.14em] text-neutral-500">
        {formatLinLabel('high-contrast car console view', cap)}
      </div>
    </div>
  );
};
