import React, { useMemo, useRef, useState } from 'react';
import {
  HomeSquareCard,
  LinInvertedButton,
  LinOutlinedButton,
  LinTagPill,
  SwipeableTrackRow,
  TrackArtPreviewOverlay,
} from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import {
  ALBUM_SORT_LABELS,
  ARTIST_SORT_LABELS,
  SONG_SORT_LABELS,
} from '../../core/model/constants';
import {
  formatStorageBytes,
  sortAlbums,
  sortArtists,
  sortTracks,
} from '../../core/model/libraryUtils';
import {
  DOWNLOAD_SOURCE_RECENTLY_PLAYED,
  DOWNLOAD_SOURCE_SMART,
  type AlbumSortOrder,
  type AlbumSubFilter,
  type ArtistSortOrder,
  type LibrarySubTab,
  type SongSortOrder,
  type SongsSubFilter,
  type Track,
} from '../../core/model/types';
import { useLinStore } from '../../store/useLinStore';

export const LibraryScreen: React.FC = () => {
  const {
    librarySubTab,
    setLibrarySubTab,
    songsSubFilter,
    setSongsSubFilter,
    tracks,
    albums,
    artists,
    playlists,
    downloads,
    playSessions,
    preferences,
    activeTagFilter,
    setActiveTagFilter,
    queueSnapshot,
    isPlaying,
    artworkPalette,
    playContext,
    shuffleContext,
    playNext,
    addToQueue,
    batchPlayNext,
    batchAddToQueue,
    batchDownload,
    batchDeleteDownloads,
    batchAddToPlaylist,
    openDetail,
    openTrackActions,
    syncSmartDownloadsNow,
    syncRecentlyPlayedDownloadsNow,
    deleteAllDownloads,
    importLocalAudioFiles,
    updatePref,
  } = useLinStore();

  const [albumSubFilter, setAlbumSubFilter] = useState<AlbumSubFilter>('ALL');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBatchPlaylistPicker, setShowBatchPlaylistPicker] = useState(false);
  const [previewTrack, setPreviewTrack] = useState<Track | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const currentTrackId = queueSnapshot.items[queueSnapshot.currentIndex]?.videoId;

  const playCounts = useMemo(() => {
    const map: Record<string, number> = {};
    playSessions.forEach((s) => {
      map[s.videoId] = (map[s.videoId] ?? 0) + 1;
    });
    tracks.forEach((t) => {
      if (t.playCount) map[t.videoId] = (map[t.videoId] ?? 0) + t.playCount;
    });
    return map;
  }, [playSessions, tracks]);

  const allTrackTags = useMemo(() => {
    const s = new Set<string>();
    tracks.forEach((t) => t.tags.forEach((tg) => s.add(tg)));
    return Array.from(s).sort();
  }, [tracks]);

  const filteredSongs = useMemo(() => {
    let base = tracks;
    if (preferences.offlineMode) {
      base = base.filter((t) => downloads[t.videoId]?.state === 2);
    } else if (songsSubFilter === 'LIBRARY') {
      base = base.filter((t) => t.inLibrary || t.isLocalFile);
    } else if (songsSubFilter === 'LIKED') {
      base = base.filter((t) => t.isLiked);
    } else {
      base = base
        .filter((t) => t.inHistory)
        .sort((a, b) => (b.historyTimestampMs ?? 0) - (a.historyTimestampMs ?? 0));
    }

    if (activeTagFilter) {
      base = base.filter((t) => t.tags.includes(activeTagFilter));
    }

    if (songsSubFilter === 'HISTORY') return base;
    return sortTracks(base, preferences.songsSortOrder, preferences.shuffleMode, playCounts);
  }, [
    tracks,
    downloads,
    preferences.offlineMode,
    preferences.songsSortOrder,
    preferences.shuffleMode,
    songsSubFilter,
    activeTagFilter,
    playCounts,
  ]);

  const filteredArtists = useMemo(() => {
    const base = artists.filter((a) => a.isSubscribed);
    return sortArtists(base.length > 0 ? base : artists, preferences.artistsSortOrder);
  }, [artists, preferences.artistsSortOrder]);

  const filteredAlbums = useMemo(() => {
    let base = albums.filter((a) => a.inLibrary);
    if (albumSubFilter === 'EPS_SINGLES') {
      base = base.filter((a) => a.isEpOrSingle);
    }
    return sortAlbums(base, preferences.albumsSortOrder);
  }, [albums, albumSubFilter, preferences.albumsSortOrder]);

  const downloadedTracks = useMemo(
    () => tracks.filter((t) => downloads[t.videoId]?.state === 2),
    [tracks, downloads]
  );

  const totalDownloadedBytes = useMemo(
    () =>
      Object.values(downloads)
        .filter((d) => d.state === 2)
        .reduce((acc, d) => acc + d.bytesDownloaded, 0),
    [downloads]
  );

  const smartCount = downloadedTracks.filter(
    (t) => ((downloads[t.videoId]?.sourceFlags ?? 0) & DOWNLOAD_SOURCE_SMART) !== 0
  ).length;
  const recentCount = downloadedTracks.filter(
    (t) => ((downloads[t.videoId]?.sourceFlags ?? 0) & DOWNLOAD_SOURCE_RECENTLY_PLAYED) !== 0
  ).length;

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedTrackObjects = tracks.filter((t) => selectedIds.includes(t.videoId));

  const subTabs: Array<{ id: LibrarySubTab; label: string }> = [
    { id: 'SONGS', label: 'songs' },
    { id: 'ARTISTS', label: 'artists' },
    { id: 'ALBUMS', label: 'albums' },
    { id: 'DOWNLOADS', label: 'downloads' },
  ];

  return (
    <div className="space-y-5 pb-8">
      {/* Sub-tabs + import local audio */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style={{ borderBottom: '1px solid var(--lin-glass-border)' }}>
        <div className="flex flex-wrap gap-1.5">
          {subTabs.map((tab) => (
            <LinOutlinedButton
              key={tab.id}
              compact
              active={librarySubTab === tab.id}
              accentColor={accent}
              capitalizeLabels={cap}
              onClick={() => {
                setLibrarySubTab(tab.id);
                setSelectionMode(false);
                setSelectedIds([]);
              }}
            >
              {tab.label}
            </LinOutlinedButton>
          ))}
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void importLocalAudioFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            onClick={() => fileInputRef.current?.click()}
          >
            <LinIcon name="Plus" size={13} />
            import local audio
          </LinOutlinedButton>
        </div>
      </div>

      {/* SONGS SUBTAB */}
      {librarySubTab === 'SONGS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['LIBRARY', 'LIKED', 'HISTORY'] as SongsSubFilter[]).map((f) => (
                <LinTagPill
                  key={f}
                  label={f.toLowerCase()}
                  active={songsSubFilter === f}
                  accentColor={accent}
                  capitalizeLabels={cap}
                  onClick={() => setSongsSubFilter(f)}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {songsSubFilter !== 'HISTORY' && (
                <select
                  aria-label="Sort songs"
                  value={preferences.songsSortOrder}
                  onChange={(e) => updatePref('songsSortOrder', e.target.value as SongSortOrder)}
                  className="px-2.5 py-1.5 text-xs outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--lin-bg)',
                    border: '1px solid var(--lin-glass-border)',
                    color: 'var(--lin-text-primary)',
                  }}
                >
                  {(Object.keys(SONG_SORT_LABELS) as SongSortOrder[]).map((k) => (
                    <option key={k} value={k}>
                      {formatLinLabel(SONG_SORT_LABELS[k], cap)}
                    </option>
                  ))}
                </select>
              )}

              <LinOutlinedButton
                compact
                active={selectionMode}
                accentColor={accent}
                capitalizeLabels={cap}
                onClick={() => {
                  setSelectionMode((s) => !s);
                  setSelectedIds([]);
                }}
              >
                {selectionMode ? 'done select' : 'select'}
              </LinOutlinedButton>

              <LinOutlinedButton
                compact
                capitalizeLabels={cap}
                onClick={() => void shuffleContext(filteredSongs, songsSubFilter.toLowerCase())}
                disabled={filteredSongs.length === 0}
              >
                <LinIcon name="Shuffle" size={13} />
                shuffle
              </LinOutlinedButton>
              <LinInvertedButton
                compact
                capitalizeLabels={cap}
                onClick={() => void playContext(filteredSongs, 0, songsSubFilter.toLowerCase())}
                disabled={filteredSongs.length === 0}
              >
                <LinIcon name="Play" size={13} />
                play all
              </LinInvertedButton>
            </div>
          </div>

          {/* Tag filter strip */}
          {allTrackTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] mr-1" style={{ color: 'var(--lin-text-secondary)' }}>
                {formatLinLabel('tags:', cap)}
              </span>
              <LinTagPill
                label="all"
                active={!activeTagFilter}
                accentColor={accent}
                onClick={() => setActiveTagFilter(null)}
              />
              {allTrackTags.map((tg) => (
                <LinTagPill
                  key={tg}
                  label={`#${tg}`}
                  active={activeTagFilter === tg}
                  accentColor={accent}
                  onClick={() => setActiveTagFilter(activeTagFilter === tg ? null : tg)}
                />
              ))}
            </div>
          )}

          {/* Selection action bar */}
          {selectionMode && selectedTrackObjects.length > 0 && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 p-3"
              style={{
                backgroundColor: 'var(--lin-queue-item-bg)',
                border: `1px solid ${accent}`,
              }}
            >
              <span className="text-xs font-medium">
                {selectedTrackObjects.length} {formatLinLabel('selected', cap)}
              </span>
              <div className="flex flex-wrap gap-1.5">
                <LinOutlinedButton
                  compact
                  capitalizeLabels={cap}
                  onClick={() => batchPlayNext(selectedTrackObjects)}
                >
                  play next
                </LinOutlinedButton>
                <LinOutlinedButton
                  compact
                  capitalizeLabels={cap}
                  onClick={() => batchAddToQueue(selectedTrackObjects)}
                >
                  + queue
                </LinOutlinedButton>
                <LinOutlinedButton
                  compact
                  capitalizeLabels={cap}
                  onClick={() => setShowBatchPlaylistPicker((s) => !s)}
                >
                  + playlist
                </LinOutlinedButton>
                <LinOutlinedButton
                  compact
                  capitalizeLabels={cap}
                  onClick={() => void batchDownload(selectedTrackObjects)}
                >
                  download
                </LinOutlinedButton>
              </div>
            </div>
          )}

          {showBatchPlaylistPicker && selectionMode && selectedTrackObjects.length > 0 && (
            <div
              className="p-3 space-y-2"
              style={{
                backgroundColor: 'var(--lin-queue-item-bg)',
                border: '1px solid var(--lin-glass-border)',
              }}
            >
              <div className="text-xs font-medium">
                {formatLinLabel('add selected tracks to playlist:', cap)}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {playlists
                  .filter((p) => p.isEditable)
                  .map((pl) => (
                    <LinOutlinedButton
                      key={pl.id}
                      compact
                      onClick={() => {
                        batchAddToPlaylist(pl, selectedTrackObjects);
                        setShowBatchPlaylistPicker(false);
                        setSelectionMode(false);
                        setSelectedIds([]);
                      }}
                    >
                      {pl.title}
                    </LinOutlinedButton>
                  ))}
              </div>
            </div>
          )}

          <div style={{ border: '1px solid var(--lin-glass-border)' }}>
            {filteredSongs.length === 0 ? (
              <div className="p-6 text-center text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
                {formatLinLabel('no songs match current filter.', cap)}
              </div>
            ) : (
              filteredSongs.map((track, idx) => (
                <SwipeableTrackRow
                  key={track.videoId}
                  track={track}
                  index={idx}
                  showThumbnail={preferences.showTrackThumbnails}
                  isCurrentTrack={currentTrackId === track.videoId}
                  isPlaying={isPlaying}
                  isDownloaded={downloads[track.videoId]?.state === 2}
                  selectionMode={selectionMode}
                  isSelected={selectedIds.includes(track.videoId)}
                  accentColor={accent}
                  capitalizeLabels={cap}
                  onToggleSelect={() => toggleSelectId(track.videoId)}
                  onPlay={() => void playContext(filteredSongs, idx, songsSubFilter.toLowerCase())}
                  onPlayNext={() => playNext(track)}
                  onAddToQueue={() => addToQueue(track)}
                  onMoreActions={() => openTrackActions(track)}
                  onPreviewArt={() => setPreviewTrack(track)}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* ARTISTS SUBTAB */}
      {librarySubTab === 'ARTISTS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
              {filteredArtists.length} {formatLinLabel('artists', cap)}
            </span>
            <select
              aria-label="Sort artists"
              value={preferences.artistsSortOrder}
              onChange={(e) => updatePref('artistsSortOrder', e.target.value as ArtistSortOrder)}
              className="px-2.5 py-1.5 text-xs outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--lin-bg)',
                border: '1px solid var(--lin-glass-border)',
                color: 'var(--lin-text-primary)',
              }}
            >
              {(Object.keys(ARTIST_SORT_LABELS) as ArtistSortOrder[]).map((k) => (
                <option key={k} value={k}>
                  {formatLinLabel(ARTIST_SORT_LABELS[k], cap)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {filteredArtists.map((ar) => (
              <HomeSquareCard
                key={ar.browseId}
                item={{ kind: 'artist', artist: ar }}
                accentColor={accent}
                onOpen={() => openDetail({ type: 'Artist', browseId: ar.browseId })}
              />
            ))}
          </div>
        </div>
      )}

      {/* ALBUMS SUBTAB */}
      {librarySubTab === 'ALBUMS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <LinTagPill
                label="all albums"
                active={albumSubFilter === 'ALL'}
                accentColor={accent}
                capitalizeLabels={cap}
                onClick={() => setAlbumSubFilter('ALL')}
              />
              <LinTagPill
                label="eps & singles"
                active={albumSubFilter === 'EPS_SINGLES'}
                accentColor={accent}
                capitalizeLabels={cap}
                onClick={() => setAlbumSubFilter('EPS_SINGLES')}
              />
            </div>

            <select
              aria-label="Sort albums"
              value={preferences.albumsSortOrder}
              onChange={(e) => updatePref('albumsSortOrder', e.target.value as AlbumSortOrder)}
              className="px-2.5 py-1.5 text-xs outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--lin-bg)',
                border: '1px solid var(--lin-glass-border)',
                color: 'var(--lin-text-primary)',
              }}
            >
              {(Object.keys(ALBUM_SORT_LABELS) as AlbumSortOrder[]).map((k) => (
                <option key={k} value={k}>
                  {formatLinLabel(ALBUM_SORT_LABELS[k], cap)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {filteredAlbums.map((al) => (
              <HomeSquareCard
                key={al.browseId}
                item={{ kind: 'album', album: al }}
                accentColor={accent}
                onOpen={() => openDetail({ type: 'Album', browseId: al.browseId })}
              />
            ))}
          </div>
        </div>
      )}

      {/* DOWNLOADS SUBTAB */}
      {librarySubTab === 'DOWNLOADS' && (
        <div className="space-y-5">
          <div
            className="p-4 flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--lin-queue-item-bg)',
              border: '1px solid var(--lin-glass-border)',
            }}
          >
            <div>
              <div className="text-xs font-semibold tracking-[0.1em]" style={{ color: LIN_BRAND_ORANGE }}>
                {formatLinLabel('downloads hub', cap)}
              </div>
              <div className="text-xs mt-1" style={{ color: 'var(--lin-text-secondary)' }}>
                {downloadedTracks.length} {formatLinLabel('tracks cached', cap)} ·{' '}
                {formatStorageBytes(totalDownloadedBytes)}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <LinOutlinedButton
                compact
                capitalizeLabels={cap}
                onClick={() => void syncSmartDownloadsNow()}
              >
                sync smart
              </LinOutlinedButton>
              <LinOutlinedButton
                compact
                capitalizeLabels={cap}
                onClick={() => void syncRecentlyPlayedDownloadsNow()}
              >
                sync recent
              </LinOutlinedButton>
              {downloadedTracks.length > 0 && (
                <LinOutlinedButton
                  compact
                  capitalizeLabels={cap}
                  style={{ color: 'var(--lin-danger)' }}
                  onClick={() => void deleteAllDownloads()}
                >
                  clear all
                </LinOutlinedButton>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => openDetail({ type: 'LocalPlaylist', kind: 'SMART_DOWNLOADS' })}
              className="p-3.5 text-left hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
              style={{ border: '1px solid var(--lin-glass-border)' }}
            >
              <div className="flex justify-between text-xs font-medium">
                <span>{formatLinLabel('smart downloads', cap)}</span>
                <span style={{ color: accent }}>{smartCount}</span>
              </div>
              <div className="text-[11px] mt-1" style={{ color: 'var(--lin-text-secondary)' }}>
                {formatLinLabel('limit:', cap)} {preferences.smartDownloadsLimit}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                openDetail({ type: 'LocalPlaylist', kind: 'RECENTLY_PLAYED_DOWNLOADS' })
              }
              className="p-3.5 text-left hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
              style={{ border: '1px solid var(--lin-glass-border)' }}
            >
              <div className="flex justify-between text-xs font-medium">
                <span>{formatLinLabel('recently played cache', cap)}</span>
                <span style={{ color: accent }}>{recentCount}</span>
              </div>
              <div className="text-[11px] mt-1" style={{ color: 'var(--lin-text-secondary)' }}>
                {formatLinLabel('limit:', cap)} {preferences.recentlyPlayedDownloadsLimit}
              </div>
            </button>
          </div>

          {downloadedTracks.length > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-[0.1em]">
                {formatLinLabel('downloaded tracks', cap)}
              </span>
              <div className="flex gap-2">
                <LinOutlinedButton
                  compact
                  active={selectionMode}
                  accentColor={accent}
                  capitalizeLabels={cap}
                  onClick={() => {
                    setSelectionMode((s) => !s);
                    setSelectedIds([]);
                  }}
                >
                  {selectionMode ? 'done' : 'select'}
                </LinOutlinedButton>
                {selectionMode && selectedIds.length > 0 && (
                  <LinOutlinedButton
                    compact
                    capitalizeLabels={cap}
                    style={{ color: 'var(--lin-danger)' }}
                    onClick={() => {
                      void batchDeleteDownloads(selectedIds);
                      setSelectedIds([]);
                      setSelectionMode(false);
                    }}
                  >
                    delete ({selectedIds.length})
                  </LinOutlinedButton>
                )}
              </div>
            </div>
          )}

          <div style={{ border: '1px solid var(--lin-glass-border)' }}>
            {downloadedTracks.length === 0 ? (
              <div className="p-6 text-center text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
                {formatLinLabel('no downloaded tracks yet. tap sync smart or download any song.', cap)}
              </div>
            ) : (
              downloadedTracks.map((tr, i) => (
                <SwipeableTrackRow
                  key={tr.videoId}
                  track={tr}
                  index={i}
                  showThumbnail={preferences.showTrackThumbnails}
                  isCurrentTrack={currentTrackId === tr.videoId}
                  isPlaying={isPlaying}
                  isDownloaded
                  selectionMode={selectionMode}
                  isSelected={selectedIds.includes(tr.videoId)}
                  accentColor={accent}
                  capitalizeLabels={cap}
                  onToggleSelect={() => toggleSelectId(tr.videoId)}
                  onPlay={() => void playContext(downloadedTracks, i, 'downloads')}
                  onPlayNext={() => playNext(tr)}
                  onAddToQueue={() => addToQueue(tr)}
                  onMoreActions={() => openTrackActions(tr)}
                  onPreviewArt={() => setPreviewTrack(tr)}
                />
              ))
            )}
          </div>
        </div>
      )}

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
