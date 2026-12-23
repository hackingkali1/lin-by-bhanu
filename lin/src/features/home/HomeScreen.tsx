import React, { useMemo, useState } from 'react';
import {
  HomeSquareCard,
  LinInvertedButton,
  LinOutlinedButton,
  SwipeableTrackRow,
  TrackArtPreviewOverlay,
} from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import type { HomeItem, Track } from '../../core/model/types';
import { getHomeSections, useLinStore } from '../../store/useLinStore';
import { OfflineHomeView } from './OfflineHomeView';

export const HomeScreen: React.FC = () => {
  const state = useLinStore();
  const {
    preferences,
    downloads,
    queueSnapshot,
    isPlaying,
    artworkPalette,
    playContext,
    shuffleContext,
    playNext,
    addToQueue,
    startMixForTrack,
    startMixForPlaylist,
    openDetail,
    openTrackActions,
    toggleSpeedDialPin,
    loadMoreHome,
    refreshHome,
  } = state;

  const [speedDialPage, setSpeedDialPage] = useState(0);
  const [previewTrack, setPreviewTrack] = useState<Track | null>(null);

  const sections = useMemo(() => getHomeSections(state), [
    state.tracks,
    state.albums,
    state.playlists,
    state.artists,
    state.speedDialPins,
    state.communityExtraLoadCount,
    state.liveHomeSections,
    state.liveQuickPicks,
  ]);

  if (preferences.offlineMode) {
    return <OfflineHomeView />;
  }

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const currentTrackId = queueSnapshot.items[queueSnapshot.currentIndex]?.videoId;

  const pageSize = 9;
  const totalSpeedDialPages = Math.max(1, Math.ceil(sections.speedDial.length / pageSize));
  const clampedPage = Math.min(speedDialPage, totalSpeedDialPages - 1);
  const visibleSpeedDial = sections.speedDial.slice(
    clampedPage * pageSize,
    (clampedPage + 1) * pageSize
  );

  const openHomeItem = (item: HomeItem) => {
    if (item.kind === 'song') {
      const idx = state.tracks.findIndex((t) => t.videoId === item.track.videoId);
      void playContext(state.tracks, idx >= 0 ? idx : 0, 'home');
    } else if (item.kind === 'album') {
      openDetail({ type: 'Album', browseId: item.album.browseId });
    } else if (item.kind === 'playlist') {
      if (item.playlist.id.startsWith('RDAM')) {
        startMixForPlaylist(item.playlist.id, item.playlist.title);
      } else {
        openDetail({ type: 'Playlist', browseId: item.playlist.browseId });
      }
    } else {
      openDetail({ type: 'Artist', browseId: item.artist.browseId });
    }
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="text-[11px] font-semibold tracking-[0.14em]"
              style={{ color: LIN_BRAND_ORANGE }}
            >
              {formatLinLabel('speed dial', cap)}
            </span>
            {state.isLoadingHome && (
              <span className="text-[10px]" style={{ color: accent }}>
                · {formatLinLabel('syncing live catalog...', cap)}
              </span>
            )}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--lin-text-secondary)' }}>
            {formatLinLabel(
              state.liveHomeSections.length > 0
                ? 'live youtube music discovery + pinned favorites'
                : 'pin favorites for instant 1-tap launch',
              cap
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            onClick={() => state.setSearchOpen(true)}
          >
            <LinIcon name="Search" size={12} />
            search any song
          </LinOutlinedButton>
          {!state.session?.verified && (
            <LinOutlinedButton
              compact
              capitalizeLabels={cap}
              onClick={state.openLoginScreen}
            >
              sign in with google
            </LinOutlinedButton>
          )}
          {totalSpeedDialPages > 1 && (
            <>
              <LinOutlinedButton
                compact
                aria-label="Previous speed dial page"
                disabled={clampedPage === 0}
                onClick={() => setSpeedDialPage((p) => Math.max(0, p - 1))}
              >
                ←
              </LinOutlinedButton>
              <span className="px-2 text-[11px] tabular-nums" style={{ color: 'var(--lin-text-secondary)' }}>
                {clampedPage + 1}/{totalSpeedDialPages}
              </span>
              <LinOutlinedButton
                compact
                aria-label="Next speed dial page"
                disabled={clampedPage >= totalSpeedDialPages - 1}
                onClick={() => setSpeedDialPage((p) => Math.min(totalSpeedDialPages - 1, p + 1))}
              >
                →
              </LinOutlinedButton>
            </>
          )}
          <LinOutlinedButton compact capitalizeLabels={cap} onClick={refreshHome}>
            refresh
          </LinOutlinedButton>
        </div>
      </div>

      {/* Speed Dial 3x3 mobile / responsive grid */}
      <section>
        <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
          {visibleSpeedDial.map((entry) => (
            <HomeSquareCard
              key={entry.key}
              item={entry.item}
              isPinned={entry.isPinned}
              accentColor={accent}
              onOpen={() => openHomeItem(entry.item)}
              onTogglePin={() => toggleSpeedDialPin(entry.item)}
            />
          ))}
        </div>
      </section>

      {/* Quick Picks */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold tracking-[0.14em]" style={{ color: accent }}>
              {formatLinLabel('quick picks', cap)}
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('swipe right play next · left queue · 3× tap mix', cap)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <LinOutlinedButton
              compact
              capitalizeLabels={cap}
              onClick={() => void shuffleContext(sections.quickPicks, 'quick picks')}
            >
              <LinIcon name="Shuffle" size={13} />
              shuffle
            </LinOutlinedButton>
            <LinInvertedButton
              compact
              capitalizeLabels={cap}
              onClick={() => void playContext(sections.quickPicks, 0, 'quick picks')}
            >
              <LinIcon name="Play" size={13} />
              play all
            </LinInvertedButton>
          </div>
        </div>

        <div
          className="grid grid-cols-1 lg:grid-cols-2"
          style={{ border: '1px solid var(--lin-glass-border)' }}
        >
          {sections.quickPicks.map((track) => (
            <SwipeableTrackRow
              key={track.videoId}
              track={track}
              showThumbnail={preferences.showTrackThumbnails}
              isCurrentTrack={currentTrackId === track.videoId}
              isPlaying={isPlaying}
              isDownloaded={downloads[track.videoId]?.state === 2}
              accentColor={accent}
              capitalizeLabels={cap}
              onPlay={() =>
                void playContext(
                  sections.quickPicks,
                  sections.quickPicks.findIndex((t) => t.videoId === track.videoId),
                  'quick picks'
                )
              }
              onMix={() => startMixForTrack(track)}
              onPlayNext={() => playNext(track)}
              onAddToQueue={() => addToQueue(track)}
              onMoreActions={() => openTrackActions(track)}
              onPreviewArt={() => setPreviewTrack(track)}
            />
          ))}
        </div>
      </section>

      {/* Your Playlists */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-[0.14em]">
            {formatLinLabel('your playlists', cap)}
          </h2>
          <span className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
            {sections.userPlaylists.length} {formatLinLabel('playlists', cap)}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {sections.userPlaylists.map((pl) => (
            <HomeSquareCard
              key={pl.id}
              item={{ kind: 'playlist', playlist: pl }}
              accentColor={accent}
              onOpen={() => openDetail({ type: 'Playlist', browseId: pl.browseId })}
            />
          ))}
        </div>
      </section>

      {/* Mixed for You */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-[0.14em]">
            {formatLinLabel('mixed for you', cap)}
          </h2>
          <span className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
            {formatLinLabel('generated radio mixes', cap)}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {sections.youtubeMixes.map((mix) => (
            <HomeSquareCard
              key={mix.id}
              item={{ kind: 'playlist', playlist: mix }}
              accentColor={accent}
              onOpen={() => openDetail({ type: 'Playlist', browseId: mix.browseId })}
            />
          ))}
        </div>
      </section>

      {/* Community Sections */}
      {sections.communitySections.map((sec) => (
        <section key={sec.title} className="space-y-3">
          <h2 className="text-xs font-semibold tracking-[0.14em]">
            {formatLinLabel(sec.title, cap)}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {sec.items.map((item, idx) => (
              <HomeSquareCard
                key={`${sec.title}-${idx}`}
                item={item}
                accentColor={accent}
                onOpen={() => openHomeItem(item)}
              />
            ))}
          </div>
        </section>
      ))}

      <div className="flex justify-center pt-2">
        <LinOutlinedButton capitalizeLabels={cap} onClick={loadMoreHome}>
          load more sections
        </LinOutlinedButton>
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
