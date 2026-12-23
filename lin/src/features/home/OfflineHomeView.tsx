import React, { useState } from 'react';
import {
  HomeSquareCard,
  LinInvertedButton,
  LinOutlinedButton,
  SwipeableTrackRow,
  TrackArtPreviewOverlay,
} from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import { formatStorageBytes } from '../../core/model/libraryUtils';
import {
  DOWNLOAD_SOURCE_RECENTLY_PLAYED,
  DOWNLOAD_SOURCE_SMART,
  type Track,
} from '../../core/model/types';
import { useLinStore } from '../../store/useLinStore';

export const OfflineHomeView: React.FC = () => {
  const {
    tracks,
    albums,
    playlists,
    playlistTrackIds,
    downloads,
    preferences,
    queueSnapshot,
    isPlaying,
    artworkPalette,
    playContext,
    shuffleContext,
    playNext,
    addToQueue,
    openDetail,
    openTrackActions,
    toggleOfflineMode,
  } = useLinStore();

  const [previewTrack, setPreviewTrack] = useState<Track | null>(null);
  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const currentTrackId = queueSnapshot.items[queueSnapshot.currentIndex]?.videoId;

  const downloadedTracks = tracks.filter((t) => downloads[t.videoId]?.state === 2);
  const totalBytes = Object.values(downloads)
    .filter((d) => d.state === 2)
    .reduce((sum, d) => sum + d.bytesDownloaded, 0);

  const smartCount = downloadedTracks.filter(
    (t) => ((downloads[t.videoId]?.sourceFlags ?? 0) & DOWNLOAD_SOURCE_SMART) !== 0
  ).length;
  const recentCount = downloadedTracks.filter(
    (t) => ((downloads[t.videoId]?.sourceFlags ?? 0) & DOWNLOAD_SOURCE_RECENTLY_PLAYED) !== 0
  ).length;

  const offlinePlaylists = playlists.filter((pl) => {
    const ids = playlistTrackIds[pl.id] ?? [];
    return ids.length > 0 && ids.some((id) => downloads[id]?.state === 2);
  });

  const offlineAlbums = albums.filter((al) =>
    downloadedTracks.some((t) => t.album?.id === al.browseId)
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Offline Hero */}
      <div
        className="p-5 space-y-4"
        style={{
          backgroundColor: 'var(--lin-queue-item-bg)',
          border: `1px solid ${LIN_BRAND_ORANGE}`,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em]" style={{ color: LIN_BRAND_ORANGE }}>
              <LinIcon name="Offline" size={16} />
              <span>{formatLinLabel('offline mode active', cap)}</span>
            </div>
            <p className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
              {downloadedTracks.length} {formatLinLabel('cached tracks ready', cap)} ·{' '}
              {formatStorageBytes(totalBytes)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {downloadedTracks.length > 0 && (
              <LinInvertedButton
                compact
                capitalizeLabels={cap}
                onClick={() => void shuffleContext(downloadedTracks, 'offline downloads')}
              >
                <LinIcon name="Shuffle" size={13} />
                shuffle offline
              </LinInvertedButton>
            )}
            <LinOutlinedButton compact capitalizeLabels={cap} onClick={toggleOfflineMode}>
              go online
            </LinOutlinedButton>
          </div>
        </div>
      </div>

      {/* Auto collections */}
      <section className="space-y-2">
        <h2 className="text-xs font-semibold tracking-[0.14em]">
          {formatLinLabel('auto-downloaded collections', cap)}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => openDetail({ type: 'LocalPlaylist', kind: 'SMART_DOWNLOADS' })}
            className="p-4 text-left hover:bg-[var(--lin-queue-item-hover)] cursor-pointer transition-colors"
            style={{ border: '1px solid var(--lin-glass-border)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{formatLinLabel('smart downloads', cap)}</span>
              <span className="text-xs tabular-nums" style={{ color: accent }}>
                {smartCount} {formatLinLabel('tracks', cap)}
              </span>
            </div>
            <div className="text-[11px] mt-1" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('automatically synced from liked & library favorites', cap)}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              openDetail({ type: 'LocalPlaylist', kind: 'RECENTLY_PLAYED_DOWNLOADS' })
            }
            className="p-4 text-left hover:bg-[var(--lin-queue-item-hover)] cursor-pointer transition-colors"
            style={{ border: '1px solid var(--lin-glass-border)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">
                {formatLinLabel('recently played cache', cap)}
              </span>
              <span className="text-xs tabular-nums" style={{ color: accent }}>
                {recentCount} {formatLinLabel('tracks', cap)}
              </span>
            </div>
            <div className="text-[11px] mt-1" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('rolling cache of your latest playback sessions', cap)}
            </div>
          </button>
        </div>
      </section>

      {offlinePlaylists.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-[0.14em]">
            {formatLinLabel('downloaded playlists', cap)}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {offlinePlaylists.map((pl) => (
              <HomeSquareCard
                key={pl.id}
                item={{ kind: 'playlist', playlist: pl }}
                accentColor={accent}
                onOpen={() => openDetail({ type: 'Playlist', browseId: pl.browseId })}
              />
            ))}
          </div>
        </section>
      )}

      {offlineAlbums.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-[0.14em]">
            {formatLinLabel('downloaded albums', cap)}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {offlineAlbums.map((al) => (
              <HomeSquareCard
                key={al.browseId}
                item={{ kind: 'album', album: al }}
                accentColor={accent}
                onOpen={() => openDetail({ type: 'Album', browseId: al.browseId })}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-xs font-semibold tracking-[0.14em]">
          {formatLinLabel('downloaded songs', cap)}
        </h2>
        {downloadedTracks.length === 0 ? (
          <div
            className="p-6 text-center text-xs space-y-2"
            style={{
              border: '1px solid var(--lin-glass-border)',
              color: 'var(--lin-text-secondary)',
            }}
          >
            <div>{formatLinLabel('no tracks downloaded for offline playback yet.', cap)}</div>
            <div>{formatLinLabel('download songs from library or album pages first.', cap)}</div>
          </div>
        ) : (
          <div style={{ border: '1px solid var(--lin-glass-border)' }}>
            {downloadedTracks.map((tr, i) => (
              <SwipeableTrackRow
                key={tr.videoId}
                track={tr}
                showThumbnail={preferences.showTrackThumbnails}
                isCurrentTrack={currentTrackId === tr.videoId}
                isPlaying={isPlaying}
                isDownloaded
                accentColor={accent}
                capitalizeLabels={cap}
                onPlay={() => void playContext(downloadedTracks, i, 'offline downloads')}
                onPlayNext={() => playNext(tr)}
                onAddToQueue={() => addToQueue(tr)}
                onMoreActions={() => openTrackActions(tr)}
                onPreviewArt={() => setPreviewTrack(tr)}
              />
            ))}
          </div>
        )}
      </section>

      <TrackArtPreviewOverlay
        track={previewTrack}
        onClose={() => setPreviewTrack(null)}
        onPlay={(tr) => void playContext([tr], 0, tr.title)}
        onPlayNext={(tr) => playNext(tr)}
        onAddToQueue={(tr) => addToQueue(tr)}
        capitalizeLabels={cap}
      />
    </div>
  );
};
