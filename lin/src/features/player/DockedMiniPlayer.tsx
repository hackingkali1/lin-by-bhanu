import React from 'react';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatDurationMs } from '../../core/model/libraryUtils';
import { useLinStore } from '../../store/useLinStore';

export const DockedMiniPlayer: React.FC = () => {
  const {
    queueSnapshot,
    isPlaying,
    positionMs,
    durationMs,
    artworkPalette,
    tracks,
    togglePlayPause,
    skipNext,
    skipPrevious,
    toggleLike,
    setPlayerExpanded,
  } = useLinStore();

  const rawTrack = queueSnapshot.items[queueSnapshot.currentIndex];
  if (!rawTrack) return null;

  const track = tracks.find((t) => t.videoId === rawTrack.videoId) ?? rawTrack;
  const accent = artworkPalette.brightestAccent;
  const safeDuration = Math.max(1, durationMs || track.durationMs || 1);
  const progressPct = Math.min(100, Math.max(0, (positionMs / safeDuration) * 100));

  return (
    <div
      className="relative w-full backdrop-blur-md select-none"
      style={{
        backgroundColor: 'var(--lin-glass-bg)',
        borderTop: '1px solid var(--lin-glass-border)',
      }}
    >
      {/* 2px top progress line */}
      <div className="h-[2px] w-full bg-[var(--lin-progress-track)]">
        <div
          className="h-full transition-[width] duration-150"
          style={{ width: `${progressPct}%`, backgroundColor: accent }}
        />
      </div>

      <div className="flex items-center justify-between gap-3 px-3 py-2">
        <button
          type="button"
          onClick={() => setPlayerExpanded(true)}
          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
        >
          <div
            className="h-10 w-10 shrink-0 overflow-hidden bg-[var(--lin-queue-item-bg)]"
            style={{ border: '1px solid var(--lin-glass-border)' }}
          >
            {track.thumbnailUrl ? (
              <img src={track.thumbnailUrl} alt={track.title} className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <LinIcon name="Album" size={16} color="var(--lin-text-secondary)" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="truncate text-xs sm:text-sm font-medium group-hover:underline">
              {track.title}
            </div>
            <div
              className="truncate text-[11px]"
              style={{ color: 'var(--lin-text-secondary)' }}
            >
              {track.artists.map((a) => a.name).join(', ')} ·{' '}
              <span className="tabular-nums">
                {formatDurationMs(positionMs)} / {formatDurationMs(safeDuration)}
              </span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => toggleLike(track)}
            aria-label={track.isLiked ? 'Unlike' : 'Like'}
            className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
            style={{ color: track.isLiked ? accent : 'var(--lin-text-secondary)' }}
          >
            <LinIcon name={track.isLiked ? 'HeartFilled' : 'Heart'} size={16} />
          </button>

          <button
            type="button"
            onClick={skipPrevious}
            aria-label="Previous track"
            className="hidden sm:inline-flex p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
          >
            <LinIcon name="SkipBack" size={16} />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="h-9 w-9 flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--lin-btn-invert-bg)',
              color: 'var(--lin-btn-invert-text)',
            }}
          >
            <LinIcon name={isPlaying ? 'Pause' : 'Play'} size={16} />
          </button>

          <button
            type="button"
            onClick={skipNext}
            aria-label="Next track"
            className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
          >
            <LinIcon name="SkipForward" size={16} />
          </button>

          <button
            type="button"
            onClick={() => setPlayerExpanded(true)}
            aria-label="Expand now playing"
            className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer rotate-180"
            style={{ color: 'var(--lin-text-secondary)' }}
          >
            <LinIcon name="ChevronDown" size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
