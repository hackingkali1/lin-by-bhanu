import React, { useRef, useState } from 'react';
import { formatDurationMs } from '../model/libraryUtils';
import type { HomeItem, SkipSegment, Track } from '../model/types';
import { LinIcon } from './LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from './theme';

export const LinBrandText: React.FC<{
  sizeClass?: string;
  capitalizeLabels?: boolean;
  subtitle?: string;
}> = ({ sizeClass = 'text-xl', capitalizeLabels = false, subtitle }) => (
  <div className="inline-flex items-baseline gap-2 select-none">
    <span
      className={`${sizeClass} font-bold tracking-[0.18em]`}
      style={{ color: LIN_BRAND_ORANGE }}
    >
      LIN
    </span>
    {subtitle && (
      <span
        className="text-[11px] font-medium tracking-[0.14em]"
        style={{ color: 'var(--lin-text-secondary)' }}
      >
        {formatLinLabel(subtitle, capitalizeLabels)}
      </span>
    )}
  </div>
);

export const LinInvertedButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    capitalizeLabels?: boolean;
    compact?: boolean;
  }
> = ({ children, className = '', capitalizeLabels = false, compact = false, style, ...rest }) => (
  <button
    type="button"
    {...rest}
    style={{
      backgroundColor: 'var(--lin-btn-invert-bg)',
      color: 'var(--lin-btn-invert-text)',
      border: '1px solid var(--lin-btn-invert-bg)',
      ...style,
    }}
    className={`inline-flex items-center justify-center gap-1.5 font-medium tracking-[0.06em] transition-opacity hover:opacity-85 active:opacity-75 disabled:opacity-40 cursor-pointer ${
      compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs'
    } ${className}`}
  >
    {typeof children === 'string' ? formatLinLabel(children, capitalizeLabels) : children}
  </button>
);

export const LinOutlinedButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    active?: boolean;
    accentColor?: string;
    compact?: boolean;
    capitalizeLabels?: boolean;
  }
> = ({
  children,
  className = '',
  active = false,
  accentColor,
  compact = false,
  capitalizeLabels = false,
  style,
  ...rest
}) => (
  <button
    type="button"
    {...rest}
    style={{
      backgroundColor: active ? 'var(--lin-queue-item-hover)' : 'transparent',
      color: active ? accentColor || 'var(--lin-accent)' : 'var(--lin-text-primary)',
      border: `1px solid ${active ? accentColor || 'var(--lin-accent)' : 'var(--lin-glass-border)'}`,
      ...style,
    }}
    className={`inline-flex items-center justify-center gap-1.5 font-medium tracking-[0.06em] transition-colors hover:bg-[var(--lin-queue-item-hover)] active:opacity-75 disabled:opacity-40 cursor-pointer ${
      compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
    } ${className}`}
  >
    {typeof children === 'string' ? formatLinLabel(children, capitalizeLabels) : children}
  </button>
);

export const LinSquareToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  accentColor?: string;
  disabled?: boolean;
}> = ({ checked, onChange, ariaLabel, accentColor = 'var(--lin-accent)', disabled = false }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className="relative inline-flex h-6 w-11 shrink-0 items-center transition-colors cursor-pointer disabled:opacity-40"
    style={{
      border: `1px solid ${checked ? accentColor : 'var(--lin-glass-border)'}`,
      backgroundColor: checked ? `${accentColor}22` : 'var(--lin-queue-item-bg)',
    }}
  >
    <span
      className="inline-block h-4 w-4 transition-transform duration-150"
      style={{
        backgroundColor: checked ? accentColor : 'var(--lin-text-secondary)',
        transform: checked ? 'translateX(22px)' : 'translateX(3px)',
      }}
    />
  </button>
);

export const LinTagPill: React.FC<{
  label: string;
  active?: boolean;
  accentColor?: string;
  onClick?: () => void;
  onRemove?: () => void;
  capitalizeLabels?: boolean;
}> = ({ label, active = false, accentColor, onClick, onRemove, capitalizeLabels = false }) => (
  <span
    className="inline-flex items-center gap-1 text-[11px] tracking-[0.06em] transition-colors"
    style={{
      backgroundColor: active ? 'var(--lin-tag-active-bg)' : 'var(--lin-queue-item-bg)',
      color: active ? 'var(--lin-tag-active-text)' : 'var(--lin-text-primary)',
      border: `1px solid ${active ? accentColor || 'var(--lin-tag-active-bg)' : 'var(--lin-glass-border)'}`,
    }}
  >
    <button
      type="button"
      onClick={onClick}
      className={`px-2.5 py-1 ${onClick ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
    >
      {formatLinLabel(label, capitalizeLabels)}
    </button>
    {onRemove && (
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className="pr-1.5 py-1 opacity-70 hover:opacity-100 cursor-pointer"
      >
        <LinIcon name="Close" size={11} />
      </button>
    )}
  </span>
);

export const LinScrubber: React.FC<{
  positionMs: number;
  durationMs: number;
  onSeek: (ms: number) => void;
  accentColor?: string;
  sponsorSegments?: SkipSegment[];
  compact?: boolean;
}> = ({
  positionMs,
  durationMs,
  onSeek,
  accentColor = 'var(--lin-accent)',
  sponsorSegments = [],
  compact = false,
}) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [hoverMs, setHoverMs] = useState<number | null>(null);

  const safeDuration = Math.max(1, durationMs);
  const clampedPos = Math.min(safeDuration, Math.max(0, positionMs));
  const progressPct = (clampedPos / safeDuration) * 100;

  const clientXToMs = (clientX: number): number => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return Math.round(ratio * safeDuration);
  };

  return (
    <div className="w-full select-none">
      <div
        ref={barRef}
        role="slider"
        aria-label="Seek audio position"
        aria-valuemin={0}
        aria-valuemax={safeDuration}
        aria-valuenow={clampedPos}
        tabIndex={0}
        onClick={(e) => onSeek(clientXToMs(e.clientX))}
        onMouseMove={(e) => setHoverMs(clientXToMs(e.clientX))}
        onMouseLeave={() => setHoverMs(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(Math.min(safeDuration, clampedPos + 5000));
          if (e.key === 'ArrowLeft') onSeek(Math.max(0, clampedPos - 5000));
        }}
        className={`relative w-full cursor-pointer flex items-center group ${
          compact ? 'h-4' : 'h-6'
        }`}
      >
        <div
          className="relative w-full overflow-hidden"
          style={{
            height: compact ? 2 : 3,
            backgroundColor: 'var(--lin-progress-track)',
          }}
        >
          {sponsorSegments.map((seg, i) => {
            const left = (seg.startMs / safeDuration) * 100;
            const width = Math.max(0.5, ((seg.endMs - seg.startMs) / safeDuration) * 100);
            return (
              <div
                key={`${seg.category}-${i}`}
                title={`SponsorBlock: ${seg.category}`}
                className="absolute top-0 bottom-0 opacity-75"
                style={{
                  left: `${left}%`,
                  width: `${width}%`,
                  backgroundColor: LIN_BRAND_ORANGE,
                }}
              />
            );
          })}
          <div
            className="absolute left-0 top-0 bottom-0 transition-[width] duration-75"
            style={{
              width: `${progressPct}%`,
              backgroundColor: accentColor,
            }}
          />
        </div>

        {/* Sharp rectangular thumb */}
        <div
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-transform ${
            compact ? 'h-2.5 w-1 opacity-0 group-hover:opacity-100' : 'h-3.5 w-1.5 group-hover:scale-125'
          }`}
          style={{
            left: `${progressPct}%`,
            backgroundColor: accentColor,
          }}
        />

        {hoverMs !== null && !compact && (
          <div
            className="pointer-events-none absolute -top-6 -translate-x-1/2 px-1.5 py-0.5 text-[10px] tabular-nums"
            style={{
              left: `${(hoverMs / safeDuration) * 100}%`,
              backgroundColor: 'var(--lin-bg)',
              color: 'var(--lin-text-primary)',
              border: '1px solid var(--lin-glass-border)',
            }}
          >
            {formatDurationMs(hoverMs)}
          </div>
        )}
      </div>

      {!compact && (
        <div
          className="mt-0.5 flex items-center justify-between text-[11px] tabular-nums"
          style={{ color: 'var(--lin-text-secondary)' }}
        >
          <span>{formatDurationMs(clampedPos)}</span>
          <span>{formatDurationMs(durationMs)}</span>
        </div>
      )}
    </div>
  );
};

export const LinToastBanner: React.FC<{
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
}> = ({ text, actionLabel, onAction, onDismiss }) => (
  <div
    role="status"
    className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 shadow-2xl backdrop-blur-md max-w-[92vw]"
    style={{
      backgroundColor: 'var(--lin-search-overlay-bg)',
      border: `1px solid ${LIN_BRAND_ORANGE}`,
      color: 'var(--lin-text-primary)',
    }}
  >
    <span className="text-xs tracking-[0.04em]">{text}</span>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={() => {
          onAction();
          onDismiss();
        }}
        className="text-xs font-semibold tracking-[0.08em] uppercase cursor-pointer"
        style={{ color: LIN_BRAND_ORANGE }}
      >
        {actionLabel}
      </button>
    )}
    <button
      type="button"
      onClick={onDismiss}
      aria-label="Dismiss notification"
      className="opacity-65 hover:opacity-100 cursor-pointer"
    >
      <LinIcon name="Close" size={14} />
    </button>
  </div>
);

export const TrackArtPreviewOverlay: React.FC<{
  track: Track | null;
  onClose: () => void;
  onPlay: (track: Track) => void;
  onPlayNext: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  capitalizeLabels: boolean;
}> = ({ track, onClose, onPlay, onPlayNext, onAddToQueue, capitalizeLabels }) => {
  if (!track) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-md"
      style={{ backgroundColor: 'var(--lin-search-overlay-bg)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm p-4"
        style={{
          backgroundColor: 'var(--lin-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <span
            className="text-[11px] font-semibold tracking-[0.12em]"
            style={{ color: LIN_BRAND_ORANGE }}
          >
            {formatLinLabel('track preview', capitalizeLabels)}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <LinIcon name="Close" size={16} />
          </button>
        </div>

        <div
          className="w-full aspect-square mb-4 overflow-hidden"
          style={{ border: '1px solid var(--lin-glass-border)' }}
        >
          {track.thumbnailUrl ? (
            <img
              src={track.thumbnailUrl}
              alt={track.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[var(--lin-queue-item-bg)]">
              <LinIcon name="Album" size={48} color="var(--lin-text-secondary)" />
            </div>
          )}
        </div>

        <div className="space-y-1 mb-4">
          <div className="text-base font-medium leading-tight">{track.title}</div>
          <div className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
            {track.artists.map((a) => a.name).join(', ')}
            {track.album?.title ? ` · ${track.album.title}` : ''}
          </div>
          <div className="text-[11px] tabular-nums" style={{ color: 'var(--lin-text-secondary)' }}>
            {formatDurationMs(track.durationMs)}
            {track.isLocalFile ? ' · local audio' : ''}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <LinInvertedButton
            compact
            capitalizeLabels={capitalizeLabels}
            onClick={() => {
              onPlay(track);
              onClose();
            }}
          >
            <LinIcon name="Play" size={13} />
            play
          </LinInvertedButton>
          <LinOutlinedButton
            compact
            capitalizeLabels={capitalizeLabels}
            onClick={() => {
              onPlayNext(track);
              onClose();
            }}
          >
            <LinIcon name="PlayNext" size={13} />
            next
          </LinOutlinedButton>
          <LinOutlinedButton
            compact
            capitalizeLabels={capitalizeLabels}
            onClick={() => {
              onAddToQueue(track);
              onClose();
            }}
          >
            <LinIcon name="AddToQueue" size={13} />
            queue
          </LinOutlinedButton>
        </div>
      </div>
    </div>
  );
};

export interface SwipeableTrackRowProps {
  track: Track;
  index?: number;
  showIndexNumber?: boolean;
  showThumbnail: boolean;
  isCurrentTrack: boolean;
  isPlaying: boolean;
  isDownloaded?: boolean;
  isSelected?: boolean;
  selectionMode?: boolean;
  reorderMode?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  accentColor?: string;
  capitalizeLabels?: boolean;
  onPlay: () => void;
  onMix?: () => void;
  onPlayNext: () => void;
  onAddToQueue: () => void;
  onMoreActions: () => void;
  onPreviewArt?: () => void;
  onToggleSelect?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

export const SwipeableTrackRow: React.FC<SwipeableTrackRowProps> = ({
  track,
  index,
  showIndexNumber = false,
  showThumbnail,
  isCurrentTrack,
  isPlaying,
  isDownloaded = false,
  isSelected = false,
  selectionMode = false,
  reorderMode = false,
  canMoveUp = false,
  canMoveDown = false,
  accentColor = 'var(--lin-accent)',
  capitalizeLabels = false,
  onPlay,
  onMix,
  onPlayNext,
  onAddToQueue,
  onMoreActions,
  onPreviewArt,
  onToggleSelect,
  onMoveUp,
  onMoveDown,
}) => {
  const [dragX, setDragX] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef<number | null>(null);
  const longPressRef = useRef<number | null>(null);

  const handleRowClick = () => {
    if (selectionMode && onToggleSelect) {
      onToggleSelect();
      return;
    }
    if (reorderMode) return;

    if (!onMix) {
      onPlay();
      return;
    }

    // APK parity: single tap or 2x click plays; rapid 3x tap launches radio mix
    clickCountRef.current += 1;
    if (clickTimerRef.current) window.clearTimeout(clickTimerRef.current);
    if (clickCountRef.current >= 3) {
      clickCountRef.current = 0;
      onMix();
      return;
    }
    clickTimerRef.current = window.setTimeout(() => {
      clickCountRef.current = 0;
      onPlay();
    }, 240);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (selectionMode || reorderMode) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    if (onPreviewArt) {
      longPressRef.current = window.setTimeout(() => {
        onPreviewArt();
      }, 480);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
      if (longPressRef.current) {
        window.clearTimeout(longPressRef.current);
        longPressRef.current = null;
      }
    }
    if (Math.abs(dx) > Math.abs(dy) * 1.3) {
      const clamped = Math.max(-110, Math.min(110, dx));
      setDragX(clamped);
    }
  };

  const handleTouchEnd = () => {
    if (longPressRef.current) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
    if (dragX > 64) {
      onPlayNext();
    } else if (dragX < -64) {
      onAddToQueue();
    }
    setDragX(0);
    touchStartX.current = null;
    touchStartY.current = null;
  };

  return (
    <div
      className="relative overflow-hidden select-none group"
      style={{ borderBottom: '1px solid var(--lin-glass-border)' }}
    >
      {/* Swipe reveal layer */}
      {dragX !== 0 && (
        <div
          className="absolute inset-0 flex items-center justify-between px-4 text-xs font-medium"
          style={{
            backgroundColor: dragX > 0 ? `${accentColor}22` : `${LIN_BRAND_ORANGE}22`,
            color: dragX > 0 ? accentColor : LIN_BRAND_ORANGE,
          }}
        >
          <span className="inline-flex items-center gap-1.5">
            <LinIcon name="PlayNext" size={14} />
            {formatLinLabel('play next', capitalizeLabels)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            {formatLinLabel('add to queue', capitalizeLabels)}
            <LinIcon name="AddToQueue" size={14} />
          </span>
        </div>
      )}

      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleRowClick}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (!selectionMode && !reorderMode) onPlay();
        }}
        className={`relative flex items-center gap-3 px-3 py-2.5 transition-colors cursor-pointer ${
          isCurrentTrack
            ? 'bg-[var(--lin-queue-item-hover)]'
            : 'hover:bg-[var(--lin-queue-item-bg)]'
        }`}
        style={{
          transform: dragX ? `translateX(${dragX}px)` : undefined,
          transition: dragX === 0 ? 'transform 160ms ease' : undefined,
          borderLeft: isCurrentTrack ? `2px solid ${accentColor}` : '2px solid transparent',
        }}
      >
        {selectionMode && (
          <div
            className="h-4 w-4 shrink-0 flex items-center justify-center"
            style={{
              border: `1px solid ${isSelected ? accentColor : 'var(--lin-glass-border)'}`,
              backgroundColor: isSelected ? accentColor : 'transparent',
              color: '#000',
            }}
          >
            {isSelected && <LinIcon name="Check" size={12} />}
          </div>
        )}

        {showIndexNumber && typeof index === 'number' && (
          <span
            className="w-6 shrink-0 text-xs tabular-nums text-right"
            style={{
              color: isCurrentTrack ? accentColor : 'var(--lin-text-secondary)',
            }}
          >
            {isCurrentTrack && isPlaying ? '▶' : index + 1}
          </span>
        )}

        {showThumbnail && (
          <button
            type="button"
            onClick={(e) => {
              if (onPreviewArt) {
                e.stopPropagation();
                onPreviewArt();
              }
            }}
            aria-label={`Artwork for ${track.title}`}
            className="relative h-10 w-10 shrink-0 overflow-hidden bg-[var(--lin-queue-item-bg)] cursor-pointer"
            style={{ border: '1px solid var(--lin-glass-border)' }}
          >
            {track.thumbnailUrl ? (
              <img
                src={track.thumbnailUrl}
                alt={track.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <LinIcon name="Play" size={14} color="var(--lin-text-secondary)" />
              </div>
            )}
          </button>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {isCurrentTrack && !showIndexNumber && (
              <span
                className="inline-block h-1.5 w-1.5 shrink-0"
                style={{ backgroundColor: accentColor }}
              />
            )}
            <span
              className="truncate text-sm font-normal"
              style={{
                color: isCurrentTrack ? accentColor : 'var(--lin-text-primary)',
              }}
            >
              {track.title}
            </span>
            {track.isExplicit && (
              <span
                className="shrink-0 px-1 text-[9px] font-bold leading-tight"
                style={{
                  border: '1px solid var(--lin-text-secondary)',
                  color: 'var(--lin-text-secondary)',
                }}
              >
                E
              </span>
            )}
            {isDownloaded && (
              <span
                title="Downloaded offline"
                className="shrink-0"
                style={{ color: accentColor }}
              >
                <LinIcon name="Offline" size={11} />
              </span>
            )}
          </div>

          <div
            className="mt-0.5 flex items-center gap-1.5 truncate text-xs"
            style={{ color: 'var(--lin-text-secondary)' }}
          >
            <span className="truncate">
              {track.artists.map((a) => a.name).join(', ')}
              {track.album?.title ? ` · ${track.album.title}` : ''}
            </span>
            {track.tags.slice(0, 2).map((tg) => (
              <span
                key={tg}
                className="shrink-0 px-1 text-[10px]"
                style={{
                  border: '1px solid var(--lin-glass-border)',
                  color: 'var(--lin-text-secondary)',
                }}
              >
                {tg}
              </span>
            ))}
          </div>
        </div>

        {/* Desktop quick-actions + duration + overflow */}
        <div className="flex items-center gap-1 shrink-0">
          {!reorderMode && !selectionMode && (
            <div className="hidden md:flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              {onPreviewArt && (
                <button
                  type="button"
                  title="Preview artwork"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPreviewArt();
                  }}
                  className="p-1.5 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                  style={{ color: 'var(--lin-text-secondary)' }}
                >
                  <LinIcon name="Album" size={13} />
                </button>
              )}
              <button
                type="button"
                title={formatLinLabel('play next', capitalizeLabels)}
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayNext();
                }}
                className="p-1.5 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                style={{ color: 'var(--lin-text-secondary)' }}
              >
                <LinIcon name="PlayNext" size={14} />
              </button>
              <button
                type="button"
                title={formatLinLabel('add to queue', capitalizeLabels)}
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToQueue();
                }}
                className="p-1.5 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                style={{ color: 'var(--lin-text-secondary)' }}
              >
                <LinIcon name="AddToQueue" size={14} />
              </button>
            </div>
          )}

          {reorderMode ? (
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                disabled={!canMoveUp}
                onClick={onMoveUp}
                aria-label="Move up"
                className="px-2 py-1 text-xs disabled:opacity-30 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                style={{ border: '1px solid var(--lin-glass-border)' }}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={!canMoveDown}
                onClick={onMoveDown}
                aria-label="Move down"
                className="px-2 py-1 text-xs disabled:opacity-30 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                style={{ border: '1px solid var(--lin-glass-border)' }}
              >
                ↓
              </button>
            </div>
          ) : (
            <>
              <span
                className="text-[11px] tabular-nums mr-1"
                style={{ color: 'var(--lin-text-secondary)' }}
              >
                {track.durationMs > 0 ? formatDurationMs(track.durationMs) : '—'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoreActions();
                }}
                aria-label={`Actions for ${track.title}`}
                className="p-1.5 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                style={{ color: 'var(--lin-text-secondary)' }}
              >
                <LinIcon name="MoreVertical" size={16} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const HomeSquareCard: React.FC<{
  item: HomeItem;
  isPinned?: boolean;
  onOpen: () => void;
  onTogglePin?: () => void;
  accentColor?: string;
}> = ({ item, isPinned = false, onOpen, onTogglePin, accentColor = 'var(--lin-accent)' }) => {
  let title = '';
  let subtitle = '';
  let thumbnailUrl: string | null | undefined = null;
  let badge = '';

  if (item.kind === 'song') {
    title = item.track.title;
    subtitle = item.track.artists.map((a) => a.name).join(', ');
    thumbnailUrl = item.track.thumbnailUrl;
    badge = 'SONG';
  } else if (item.kind === 'album') {
    title = item.album.title;
    subtitle = `${item.album.artists.map((a) => a.name).join(', ')}${
      item.album.year ? ` · ${item.album.year}` : ''
    }`;
    thumbnailUrl = item.album.thumbnailUrl;
    badge = item.album.isEpOrSingle ? 'EP' : 'ALBUM';
  } else if (item.kind === 'playlist') {
    title = item.playlist.title;
    subtitle = item.playlist.subtitle || `${item.playlist.trackCount ?? 0} tracks`;
    thumbnailUrl = item.playlist.thumbnailUrl;
    badge = 'PLAYLIST';
  } else {
    title = item.artist.name;
    subtitle = item.artist.subscriberCount || 'artist';
    thumbnailUrl = item.artist.thumbnailUrl;
    badge = 'ARTIST';
  }

  return (
    <div
      className="group relative flex flex-col cursor-pointer transition-colors hover:bg-[var(--lin-queue-item-bg)]"
      style={{ border: '1px solid var(--lin-glass-border)' }}
      onClick={onOpen}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-[var(--lin-queue-item-bg)]">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center">
            <LinIcon name="Album" size={32} color="var(--lin-text-secondary)" />
          </div>
        )}

        <div
          className="absolute left-1.5 top-1.5 px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.1em]"
          style={{
            backgroundColor: 'rgba(0,0,0,0.72)',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.16)',
          }}
        >
          {badge}
        </div>

        {onTogglePin && (
          <button
            type="button"
            title={isPinned ? 'Unpin from speed dial' : 'Pin to speed dial'}
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin();
            }}
            className="absolute right-1.5 top-1.5 p-1 transition-opacity cursor-pointer"
            style={{
              backgroundColor: 'rgba(0,0,0,0.72)',
              color: isPinned ? accentColor : '#ccc',
              border: '1px solid rgba(255,255,255,0.16)',
            }}
          >
            <LinIcon name="Pin" size={12} />
          </button>
        )}

        <div
          className="absolute bottom-1.5 right-1.5 p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
          style={{
            backgroundColor: 'var(--lin-btn-invert-bg)',
            color: 'var(--lin-btn-invert-text)',
          }}
        >
          <LinIcon name="Play" size={12} />
        </div>
      </div>

      <div className="p-2 min-w-0">
        <div className="truncate text-xs font-medium">{title}</div>
        <div className="truncate text-[11px] mt-0.5" style={{ color: 'var(--lin-text-secondary)' }}>
          {subtitle}
        </div>
      </div>
    </div>
  );
};
