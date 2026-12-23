import React, { useState } from 'react';
import {
  HomeSquareCard,
  LinOutlinedButton,
  LinTagPill,
  SwipeableTrackRow,
  TrackArtPreviewOverlay,
} from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import type { SearchFilter, Track } from '../../core/model/types';
import { useLinStore } from '../../store/useLinStore';

const FILTER_OPTIONS: Array<{ id: SearchFilter; label: string }> = [
  { id: 'ALL', label: 'all' },
  { id: 'SONGS', label: 'songs' },
  { id: 'ALBUMS', label: 'albums' },
  { id: 'EPS', label: 'eps' },
  { id: 'ARTISTS', label: 'artists' },
  { id: 'PLAYLISTS', label: 'playlists' },
  { id: 'LIBRARY', label: 'library' },
];

export const SearchOverlay: React.FC = () => {
  const {
    isSearchOpen,
    setSearchOpen,
    searchQuery,
    searchFilter,
    searchResults,
    isSearchingLive,
    searchHistory,
    downloads,
    queueSnapshot,
    isPlaying,
    artworkPalette,
    preferences,
    onSearchQueryChanged,
    selectSearchFilter,
    submitSearch,
    removeSearchHistoryQuery,
    playContext,
    playNext,
    addToQueue,
    openDetail,
    openTrackActions,
  } = useLinStore();

  const [previewTrack, setPreviewTrack] = useState<Track | null>(null);

  if (!isSearchOpen) return null;

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const currentTrackId = queueSnapshot.items[queueSnapshot.currentIndex]?.videoId;

  const hasAny =
    searchResults.tracks.length > 0 ||
    searchResults.albums.length > 0 ||
    searchResults.artists.length > 0 ||
    searchResults.playlists.length > 0;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col backdrop-blur-md"
      style={{ backgroundColor: 'var(--lin-search-overlay-bg)' }}
    >
      {/* Top Search Bar */}
      <div
        className="flex items-center gap-3 px-4 py-3"
        style={{ borderBottom: '1px solid var(--lin-glass-border)' }}
      >
        <LinIcon name="Search" size={18} color={LIN_BRAND_ORANGE} />
        <form
          className="flex-1 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submitSearch(searchQuery);
          }}
        >
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => onSearchQueryChanged(e.target.value)}
            placeholder={formatLinLabel('search songs, albums, artists, playlists, #tags...', cap)}
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--lin-text-primary)' }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchQueryChanged('')}
              aria-label="Clear search query"
              className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <LinIcon name="Close" size={14} />
            </button>
          )}
        </form>
        <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => setSearchOpen(false)}>
          close
        </LinOutlinedButton>
      </div>

      {/* Filters */}
      <div
        className="flex flex-wrap gap-1.5 px-4 py-2.5"
        style={{ borderBottom: '1px solid var(--lin-glass-border)' }}
      >
        {FILTER_OPTIONS.map((f) => (
          <LinTagPill
            key={f.id}
            label={f.label}
            active={searchFilter === f.id}
            accentColor={accent}
            capitalizeLabels={cap}
            onClick={() => selectSearchFilter(f.id)}
          />
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto max-w-4xl space-y-6">
          {isSearchingLive && (
            <div
              className="px-3 py-2 text-xs font-medium tracking-[0.08em]"
              style={{
                border: `1px solid ${LIN_BRAND_ORANGE}`,
                color: LIN_BRAND_ORANGE,
              }}
            >
              {formatLinLabel('searching live youtube music catalog...', cap)}
            </div>
          )}

          {searchHistory.length > 0 && !searchQuery.trim() && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold tracking-[0.12em]" style={{ color: 'var(--lin-text-secondary)' }}>
                {formatLinLabel('recent searches', cap)}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {searchHistory.map((q) => (
                  <LinTagPill
                    key={q}
                    label={q}
                    onClick={() => onSearchQueryChanged(q)}
                    onRemove={() => removeSearchHistoryQuery(q)}
                  />
                ))}
              </div>
            </div>
          )}

          {!hasAny && (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('no results matched your query.', cap)}
            </div>
          )}

          {searchResults.tracks.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold tracking-[0.14em]" style={{ color: accent }}>
                {formatLinLabel('songs', cap)} ({searchResults.tracks.length})
              </h2>
              <div style={{ border: '1px solid var(--lin-glass-border)' }}>
                {searchResults.tracks.map((tr, i) => (
                  <SwipeableTrackRow
                    key={tr.videoId}
                    track={tr}
                    showThumbnail={preferences.showTrackThumbnails}
                    isCurrentTrack={currentTrackId === tr.videoId}
                    isPlaying={isPlaying}
                    isDownloaded={downloads[tr.videoId]?.state === 2}
                    accentColor={accent}
                    capitalizeLabels={cap}
                    onPlay={() => {
                      submitSearch(searchQuery || tr.title);
                      void playContext(searchResults.tracks, i, 'search');
                    }}
                    onPlayNext={() => playNext(tr)}
                    onAddToQueue={() => addToQueue(tr)}
                    onMoreActions={() => openTrackActions(tr)}
                    onPreviewArt={() => setPreviewTrack(tr)}
                  />
                ))}
              </div>
            </section>
          )}

          {searchResults.albums.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold tracking-[0.14em]">
                {formatLinLabel('albums & eps', cap)}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {searchResults.albums.map((al) => (
                  <HomeSquareCard
                    key={al.browseId}
                    item={{ kind: 'album', album: al }}
                    accentColor={accent}
                    onOpen={() => {
                      setSearchOpen(false);
                      openDetail({ type: 'Album', browseId: al.browseId });
                    }}
                  />
                ))}
              </div>
            </section>
          )}

          {searchResults.artists.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold tracking-[0.14em]">
                {formatLinLabel('artists', cap)}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {searchResults.artists.map((ar) => (
                  <HomeSquareCard
                    key={ar.browseId}
                    item={{ kind: 'artist', artist: ar }}
                    accentColor={accent}
                    onOpen={() => {
                      setSearchOpen(false);
                      openDetail({ type: 'Artist', browseId: ar.browseId });
                    }}
                  />
                ))}
              </div>
            </section>
          )}

          {searchResults.playlists.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold tracking-[0.14em]">
                {formatLinLabel('playlists', cap)}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {searchResults.playlists.map((pl) => (
                  <HomeSquareCard
                    key={pl.id}
                    item={{ kind: 'playlist', playlist: pl }}
                    accentColor={accent}
                    onOpen={() => {
                      setSearchOpen(false);
                      openDetail({ type: 'Playlist', browseId: pl.browseId });
                    }}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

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
