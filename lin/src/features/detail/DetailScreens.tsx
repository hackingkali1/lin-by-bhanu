import React, { useMemo, useState } from 'react';
import {
  HomeSquareCard,
  LinInvertedButton,
  LinOutlinedButton,
  LinSquareToggle,
  LinTagPill,
  SwipeableTrackRow,
  TrackArtPreviewOverlay,
} from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { DuplicateCleanupDialog, PlaylistEditorDialog } from '../../core/designsystem/LinSheets';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import {
  findDuplicateTracks,
  formatDurationMs,
  formatStorageBytes,
} from '../../core/model/libraryUtils';
import {
  DOWNLOAD_SOURCE_RECENTLY_PLAYED,
  DOWNLOAD_SOURCE_SMART,
  type LocalDownloadPlaylistKind,
  type Track,
} from '../../core/model/types';
import { getTrackDetailHelpers, useLinStore } from '../../store/useLinStore';
import {
  albumCardMeta,
  artistCardMeta,
  playlistCardMeta,
  renderMediaCardBlob,
  shareOrDownloadBlob,
} from '../../util/shareHelper';

export const AlbumDetailScreen: React.FC<{ browseId: string }> = ({ browseId }) => {
  const state = useLinStore();
  const {
    preferences,
    downloads,
    queueSnapshot,
    isPlaying,
    artworkPalette,
    popDetail,
    openDetail,
    playContext,
    shuffleContext,
    playNext,
    addToQueue,
    toggleAlbumLibrary,
    downloadAlbum,
    openTrackActions,
    openTagEditor,
    showToast,
  } = state;

  const [previewTrack, setPreviewTrack] = useState<Track | null>(null);
  const detail = getTrackDetailHelpers(state, { type: 'Album', browseId });
  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;

  if (!detail || !('tracks' in detail && 'isEpOrSingle' in detail)) {
    return (
      <div className="p-6 space-y-3">
        <LinOutlinedButton compact onClick={popDetail}>
          <LinIcon name="ArrowLeft" size={14} /> back
        </LinOutlinedButton>
        <div className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
          {state.isLoadingDetail
            ? formatLinLabel('loading album from youtube music...', cap)
            : formatLinLabel('album not found.', cap)}
        </div>
      </div>
    );
  }

  const currentTrackId = queueSnapshot.items[queueSnapshot.currentIndex]?.videoId;
  const totalMs = detail.tracks.reduce((acc, t) => acc + t.durationMs, 0);

  const handleShare = async () => {
    try {
      const blob = await renderMediaCardBlob({
        eyebrow: detail.isEpOrSingle ? 'LIN · EP / Single' : 'LIN · Album',
        title: detail.title,
        subtitle: detail.artists.map((a) => a.name).join(', '),
        meta: albumCardMeta(detail),
        thumbnailUrl: detail.thumbnailUrl,
        accentColor: accent,
      });
      const res = await shareOrDownloadBlob(
        blob,
        `lin-album-${detail.browseId}.png`,
        detail.title,
        detail.title
      );
      showToast(res === 'shared' ? 'shared album card' : 'downloaded album card png');
    } catch {
      showToast('unable to generate share card');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between">
        <LinOutlinedButton compact capitalizeLabels={cap} onClick={popDetail}>
          <LinIcon name="ArrowLeft" size={14} />
          back
        </LinOutlinedButton>
        <LinOutlinedButton
          compact
          capitalizeLabels={cap}
          onClick={() => openTagEditor({ itemId: detail.browseId, itemType: 'album', title: detail.title })}
        >
          <LinIcon name="Tag" size={13} />
          tags
        </LinOutlinedButton>
      </div>

      <div className="flex flex-col sm:flex-row gap-5 items-start">
        <div
          className="w-44 h-44 sm:w-52 sm:h-52 shrink-0 overflow-hidden bg-[var(--lin-queue-item-bg)]"
          style={{ border: '1px solid var(--lin-glass-border)' }}
        >
          {detail.thumbnailUrl ? (
            <img src={detail.thumbnailUrl} alt={detail.title} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <LinIcon name="Album" size={44} color="var(--lin-text-secondary)" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="text-[11px] font-semibold tracking-[0.14em]" style={{ color: LIN_BRAND_ORANGE }}>
            {detail.isEpOrSingle ? 'EP / SINGLE' : 'ALBUM'}
            {detail.year ? ` · ${detail.year}` : ''}
          </div>
          <h1 className="text-2xl font-light tracking-tight">{detail.title}</h1>
          <div className="flex flex-wrap gap-2 text-xs">
            {detail.artists.map((ar) => (
              <button
                key={ar.id}
                type="button"
                onClick={() => openDetail({ type: 'Artist', browseId: ar.id })}
                className="underline hover:opacity-80 cursor-pointer"
                style={{ color: accent }}
              >
                {ar.name}
              </button>
            ))}
          </div>
          <div className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
            {detail.tracks.length} {formatLinLabel('tracks', cap)} · {formatDurationMs(totalMs)}
          </div>
          {detail.description && (
            <p className="text-xs max-w-2xl leading-relaxed" style={{ color: 'var(--lin-text-secondary)' }}>
              {detail.description}
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <LinInvertedButton
              compact
              capitalizeLabels={cap}
              onClick={() => void playContext(detail.tracks, 0, detail.title)}
            >
              <LinIcon name="Play" size={13} />
              play
            </LinInvertedButton>
            <LinOutlinedButton
              compact
              capitalizeLabels={cap}
              onClick={() => void shuffleContext(detail.tracks, detail.title)}
            >
              <LinIcon name="Shuffle" size={13} />
              shuffle
            </LinOutlinedButton>
            <LinOutlinedButton
              compact
              active={detail.inLibrary}
              accentColor={accent}
              capitalizeLabels={cap}
              onClick={() => toggleAlbumLibrary(detail.browseId)}
            >
              <LinIcon name={detail.inLibrary ? 'Check' : 'Plus'} size={13} />
              {detail.inLibrary ? 'in library' : 'save album'}
            </LinOutlinedButton>
            <LinOutlinedButton
              compact
              capitalizeLabels={cap}
              onClick={() => void downloadAlbum(detail)}
            >
              <LinIcon name="Download" size={13} />
              download
            </LinOutlinedButton>
            <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => void handleShare()}>
              <LinIcon name="Share" size={13} />
              share
            </LinOutlinedButton>
          </div>
        </div>
      </div>

      <div style={{ border: '1px solid var(--lin-glass-border)' }}>
        {detail.tracks.map((tr, i) => (
          <SwipeableTrackRow
            key={tr.videoId}
            track={tr}
            index={i}
            showIndexNumber
            showThumbnail={preferences.showTrackThumbnails}
            isCurrentTrack={currentTrackId === tr.videoId}
            isPlaying={isPlaying}
            isDownloaded={downloads[tr.videoId]?.state === 2}
            accentColor={accent}
            capitalizeLabels={cap}
            onPlay={() => void playContext(detail.tracks, i, detail.title)}
            onPlayNext={() => playNext(tr)}
            onAddToQueue={() => addToQueue(tr)}
            onMoreActions={() => openTrackActions(tr)}
            onPreviewArt={() => setPreviewTrack(tr)}
          />
        ))}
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

export const ArtistDetailScreen: React.FC<{ browseId: string }> = ({ browseId }) => {
  const state = useLinStore();
  const {
    preferences,
    downloads,
    queueSnapshot,
    isPlaying,
    artworkPalette,
    popDetail,
    openDetail,
    playContext,
    shuffleContext,
    playNext,
    addToQueue,
    startMixForPlaylist,
    toggleArtistSubscribe,
    openTrackActions,
    showToast,
  } = state;

  const [previewTrack, setPreviewTrack] = useState<Track | null>(null);
  const detail = getTrackDetailHelpers(state, { type: 'Artist', browseId });
  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;

  if (!detail || !('topSongs' in detail)) {
    return (
      <div className="p-6 space-y-3">
        <LinOutlinedButton compact onClick={popDetail}>
          <LinIcon name="ArrowLeft" size={14} /> back
        </LinOutlinedButton>
        <div className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
          {state.isLoadingDetail
            ? formatLinLabel('loading artist discography from youtube music...', cap)
            : formatLinLabel('artist not found.', cap)}
        </div>
      </div>
    );
  }

  const currentTrackId = queueSnapshot.items[queueSnapshot.currentIndex]?.videoId;

  const handleShare = async () => {
    try {
      const blob = await renderMediaCardBlob({
        eyebrow: 'LIN · Artist',
        title: detail.name,
        subtitle: detail.subscriberCount || 'Featured Artist',
        meta: artistCardMeta(detail),
        thumbnailUrl: detail.thumbnailUrl,
        accentColor: accent,
      });
      const res = await shareOrDownloadBlob(
        blob,
        `lin-artist-${detail.browseId}.png`,
        detail.name,
        detail.name
      );
      showToast(res === 'shared' ? 'shared artist card' : 'downloaded artist card png');
    } catch {
      showToast('unable to share artist card');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <LinOutlinedButton compact capitalizeLabels={cap} onClick={popDetail}>
          <LinIcon name="ArrowLeft" size={14} />
          back
        </LinOutlinedButton>
      </div>

      <div className="flex flex-col sm:flex-row gap-5 items-start">
        <div
          className="w-40 h-40 shrink-0 overflow-hidden bg-[var(--lin-queue-item-bg)]"
          style={{ border: '1px solid var(--lin-glass-border)' }}
        >
          {detail.thumbnailUrl ? (
            <img src={detail.thumbnailUrl} alt={detail.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <LinIcon name="Artist" size={44} color="var(--lin-text-secondary)" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="text-[11px] font-semibold tracking-[0.14em]" style={{ color: LIN_BRAND_ORANGE }}>
            ARTIST
            {detail.subscriberCount ? ` · ${detail.subscriberCount}` : ''}
          </div>
          <h1 className="text-2xl font-light tracking-tight">{detail.name}</h1>
          {detail.description && (
            <p className="text-xs max-w-2xl leading-relaxed" style={{ color: 'var(--lin-text-secondary)' }}>
              {detail.description}
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            {detail.topSongs.length > 0 && (
              <>
                <LinInvertedButton
                  compact
                  capitalizeLabels={cap}
                  onClick={() => void playContext(detail.topSongs, 0, `${detail.name} top songs`)}
                >
                  <LinIcon name="Play" size={13} />
                  play top
                </LinInvertedButton>
                <LinOutlinedButton
                  compact
                  capitalizeLabels={cap}
                  onClick={() => void shuffleContext(detail.topSongs, detail.name)}
                >
                  <LinIcon name="Shuffle" size={13} />
                  shuffle
                </LinOutlinedButton>
              </>
            )}
            <LinOutlinedButton
              compact
              capitalizeLabels={cap}
              onClick={() =>
                startMixForPlaylist(
                  detail.radioPlaylistId || `RDEM_${detail.browseId}`,
                  `${detail.name} radio`
                )
              }
            >
              <LinIcon name="RadioMix" size={13} />
              radio mix
            </LinOutlinedButton>
            <LinOutlinedButton
              compact
              active={detail.isSubscribed}
              accentColor={accent}
              capitalizeLabels={cap}
              onClick={() => toggleArtistSubscribe(detail.browseId)}
            >
              <LinIcon name={detail.isSubscribed ? 'Check' : 'Plus'} size={13} />
              {detail.isSubscribed ? 'subscribed' : 'subscribe'}
            </LinOutlinedButton>
            <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => void handleShare()}>
              <LinIcon name="Share" size={13} />
              share
            </LinOutlinedButton>
          </div>
        </div>
      </div>

      {detail.topSongs.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold tracking-[0.14em]">
            {formatLinLabel('top songs', cap)}
          </h2>
          <div style={{ border: '1px solid var(--lin-glass-border)' }}>
            {detail.topSongs.map((tr, i) => (
              <SwipeableTrackRow
                key={tr.videoId}
                track={tr}
                index={i}
                showIndexNumber
                showThumbnail={preferences.showTrackThumbnails}
                isCurrentTrack={currentTrackId === tr.videoId}
                isPlaying={isPlaying}
                isDownloaded={downloads[tr.videoId]?.state === 2}
                accentColor={accent}
                capitalizeLabels={cap}
                onPlay={() => void playContext(detail.topSongs, i, `${detail.name} top songs`)}
                onPlayNext={() => playNext(tr)}
                onAddToQueue={() => addToQueue(tr)}
                onMoreActions={() => openTrackActions(tr)}
                onPreviewArt={() => setPreviewTrack(tr)}
              />
            ))}
          </div>
        </section>
      )}

      {detail.albums.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-[0.14em]">
            {formatLinLabel('albums', cap)}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {detail.albums.map((al) => (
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

      {detail.singlesAndEps.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-[0.14em]">
            {formatLinLabel('singles & eps', cap)}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {detail.singlesAndEps.map((al) => (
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

      {detail.relatedArtists.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-[0.14em]">
            {formatLinLabel('fans also like', cap)}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            {detail.relatedArtists.map((ar) => (
              <HomeSquareCard
                key={ar.browseId}
                item={{ kind: 'artist', artist: ar }}
                accentColor={accent}
                onOpen={() => openDetail({ type: 'Artist', browseId: ar.browseId })}
              />
            ))}
          </div>
        </section>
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

export const PlaylistDetailScreen: React.FC<{ browseId: string }> = ({ browseId }) => {
  const state = useLinStore();
  const {
    tracks: allLibraryTracks,
    preferences,
    downloads,
    queueSnapshot,
    isPlaying,
    artworkPalette,
    popDetail,
    openDetail,
    playContext,
    shuffleContext,
    playNext,
    addToQueue,
    batchPlayNext,
    batchAddToQueue,
    batchDownload,
    startMixForPlaylist,
    downloadPlaylist,
    togglePlaylistAutoDownload,
    updatePlaylistMeta,
    deletePlaylist,
    clonePlaylistToOwned,
    addTrackToPlaylistId,
    moveTrackInPlaylist,
    removePlaylistDuplicates,
    openTrackActions,
    openTagEditor,
    showToast,
  } = state;

  const [reorderMode, setReorderMode] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showAddSongsDrawer, setShowAddSongsDrawer] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDedupDialog, setShowDedupDialog] = useState(false);
  const [previewTrack, setPreviewTrack] = useState<Track | null>(null);

  const detail = getTrackDetailHelpers(state, { type: 'Playlist', browseId });
  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;

  const dupGroups = useMemo(
    () => (detail && 'author' in detail ? findDuplicateTracks(detail.tracks) : []),
    [detail]
  );

  if (!detail || !('author' in detail)) {
    return (
      <div className="p-6 space-y-3">
        <LinOutlinedButton compact onClick={popDetail}>
          <LinIcon name="ArrowLeft" size={14} /> back
        </LinOutlinedButton>
        <div className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
          {state.isLoadingDetail
            ? formatLinLabel('loading playlist tracks from youtube music...', cap)
            : formatLinLabel('playlist not found.', cap)}
        </div>
      </div>
    );
  }

  const currentTrackId = queueSnapshot.items[queueSnapshot.currentIndex]?.videoId;
  const existingVideoIds = new Set(detail.tracks.map((t) => t.videoId));
  const candidateAddTracks = allLibraryTracks.filter((t) => {
    const q = addSearch.trim().toLowerCase();
    if (!q) return !existingVideoIds.has(t.videoId);
    return (
      t.title.toLowerCase().includes(q) ||
      t.artists.some((a) => a.name.toLowerCase().includes(q))
    );
  });

  const selectedTrackObjects = detail.tracks.filter((t) => selectedIds.includes(t.videoId));

  const handleShare = async () => {
    try {
      const blob = await renderMediaCardBlob({
        eyebrow: 'LIN · Playlist',
        title: detail.title,
        subtitle: detail.description || `${detail.tracks.length} tracks`,
        meta: playlistCardMeta(detail),
        thumbnailUrl: detail.thumbnailUrl,
        accentColor: accent,
      });
      const res = await shareOrDownloadBlob(
        blob,
        `lin-playlist-${detail.id}.png`,
        detail.title,
        detail.title
      );
      showToast(res === 'shared' ? 'shared playlist card' : 'downloaded playlist card png');
    } catch {
      showToast('unable to share playlist card');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <LinOutlinedButton compact capitalizeLabels={cap} onClick={popDetail}>
          <LinIcon name="ArrowLeft" size={14} />
          back
        </LinOutlinedButton>
        <div className="flex items-center gap-2">
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            onClick={() => openTagEditor({ itemId: detail.id, itemType: 'playlist', title: detail.title })}
          >
            <LinIcon name="Tag" size={13} />
            tags
          </LinOutlinedButton>
          {detail.isEditable && (
            <LinOutlinedButton
              compact
              capitalizeLabels={cap}
              style={{ color: 'var(--lin-danger)' }}
              onClick={() => {
                deletePlaylist(detail.browseId);
                popDetail();
              }}
            >
              <LinIcon name="Trash" size={13} />
              delete
            </LinOutlinedButton>
          )}
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-5 items-start">
        <div
          className="w-44 h-44 shrink-0 overflow-hidden bg-[var(--lin-queue-item-bg)]"
          style={{ border: '1px solid var(--lin-glass-border)' }}
        >
          {detail.thumbnailUrl ? (
            <img src={detail.thumbnailUrl} alt={detail.title} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <LinIcon name="PlaylistAdd" size={44} color="var(--lin-text-secondary)" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-[0.14em]" style={{ color: LIN_BRAND_ORANGE }}>
            <span>PLAYLIST</span>
            {detail.privacyStatus && <span>· {detail.privacyStatus}</span>}
            {detail.tags.map((tg) => (
              <LinTagPill key={tg} label={`#${tg}`} />
            ))}
          </div>
          <h1 className="text-2xl font-light tracking-tight">{detail.title}</h1>
          {detail.description && (
            <p className="text-xs max-w-2xl" style={{ color: 'var(--lin-text-secondary)' }}>
              {detail.description}
            </p>
          )}
          <div className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
            {detail.author || 'You'} · {detail.tracks.length} {formatLinLabel('tracks', cap)}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <LinInvertedButton
              compact
              capitalizeLabels={cap}
              disabled={detail.tracks.length === 0}
              onClick={() => void playContext(detail.tracks, 0, detail.title)}
            >
              <LinIcon name="Play" size={13} />
              play
            </LinInvertedButton>
            <LinOutlinedButton
              compact
              capitalizeLabels={cap}
              disabled={detail.tracks.length === 0}
              onClick={() => void shuffleContext(detail.tracks, detail.title)}
            >
              <LinIcon name="Shuffle" size={13} />
              shuffle
            </LinOutlinedButton>
            <LinOutlinedButton
              compact
              capitalizeLabels={cap}
              onClick={() => void downloadPlaylist(detail)}
            >
              <LinIcon name="Download" size={13} />
              download
            </LinOutlinedButton>
            <LinOutlinedButton
              compact
              capitalizeLabels={cap}
              onClick={() => startMixForPlaylist(detail.id, detail.title)}
            >
              <LinIcon name="RadioMix" size={13} />
              mix
            </LinOutlinedButton>
            <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => void handleShare()}>
              <LinIcon name="Share" size={13} />
              share
            </LinOutlinedButton>
          </div>

          {/* Playlist management bar */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <div
              className="inline-flex items-center gap-2 px-2.5 py-1 text-xs"
              style={{ border: '1px solid var(--lin-glass-border)' }}
            >
              <span>{formatLinLabel('keep offline', cap)}</span>
              <LinSquareToggle
                checked={detail.autoDownload}
                onChange={(next) => togglePlaylistAutoDownload(detail.id, next)}
                ariaLabel="Keep playlist downloaded offline"
                accentColor={accent}
              />
            </div>

            {detail.isEditable ? (
              <>
                <LinOutlinedButton
                  compact
                  capitalizeLabels={cap}
                  onClick={() => setShowEditDialog(true)}
                >
                  <LinIcon name="Edit" size={13} />
                  edit
                </LinOutlinedButton>
                <LinOutlinedButton
                  compact
                  active={showAddSongsDrawer}
                  accentColor={accent}
                  capitalizeLabels={cap}
                  onClick={() => setShowAddSongsDrawer((s) => !s)}
                >
                  <LinIcon name="Plus" size={13} />
                  add songs
                </LinOutlinedButton>
                <LinOutlinedButton
                  compact
                  active={reorderMode}
                  accentColor={accent}
                  capitalizeLabels={cap}
                  onClick={() => {
                    setReorderMode((r) => !r);
                    setSelectionMode(false);
                  }}
                >
                  <LinIcon name="GripHorizontal" size={13} />
                  {reorderMode ? 'done order' : 'reorder'}
                </LinOutlinedButton>
                <LinOutlinedButton
                  compact
                  capitalizeLabels={cap}
                  onClick={() => setShowDedupDialog(true)}
                >
                  dedup{dupGroups.length > 0 ? ` (${dupGroups.length})` : ''}
                </LinOutlinedButton>
              </>
            ) : (
              <LinOutlinedButton
                compact
                capitalizeLabels={cap}
                onClick={() => {
                  const newId = clonePlaylistToOwned(detail);
                  openDetail({ type: 'Playlist', browseId: newId });
                }}
              >
                copy to edit
              </LinOutlinedButton>
            )}

            <LinOutlinedButton
              compact
              active={selectionMode}
              accentColor={accent}
              capitalizeLabels={cap}
              onClick={() => {
                setSelectionMode((s) => !s);
                setReorderMode(false);
                setSelectedIds([]);
              }}
            >
              {selectionMode ? 'done select' : 'select'}
            </LinOutlinedButton>
          </div>
        </div>
      </div>

      {/* Add songs inline drawer */}
      {showAddSongsDrawer && detail.isEditable && (
        <div
          className="p-4 space-y-3"
          style={{
            backgroundColor: 'var(--lin-queue-item-bg)',
            border: `1px solid ${accent}`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-[0.1em]">
              {formatLinLabel('add songs from catalog', cap)}
            </span>
            <input
              type="text"
              value={addSearch}
              onChange={(e) => setAddSearch(e.target.value)}
              placeholder={formatLinLabel('filter songs...', cap)}
              className="px-3 py-1.5 text-xs outline-none w-56"
              style={{
                backgroundColor: 'var(--lin-bg)',
                border: '1px solid var(--lin-glass-border)',
                color: 'var(--lin-text-primary)',
              }}
            />
          </div>
          <div className="max-h-52 overflow-y-auto divide-y divide-[var(--lin-glass-border)]">
            {candidateAddTracks.slice(0, 12).map((tr) => {
              const alreadyIn = existingVideoIds.has(tr.videoId);
              return (
                <div key={tr.videoId} className="flex items-center justify-between py-2 gap-2">
                  <div className="min-w-0">
                    <div className="text-xs truncate">{tr.title}</div>
                    <div className="text-[11px] truncate" style={{ color: 'var(--lin-text-secondary)' }}>
                      {tr.artists.map((a) => a.name).join(', ')}
                    </div>
                  </div>
                  <LinOutlinedButton
                    compact
                    capitalizeLabels={cap}
                    onClick={() => addTrackToPlaylistId(detail.browseId, tr)}
                  >
                    <LinIcon name="Plus" size={12} />
                    {alreadyIn ? 'add again' : 'add'}
                  </LinOutlinedButton>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
          <div className="flex gap-1.5">
            <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => batchPlayNext(selectedTrackObjects)}>
              play next
            </LinOutlinedButton>
            <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => batchAddToQueue(selectedTrackObjects)}>
              + queue
            </LinOutlinedButton>
            <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => void batchDownload(selectedTrackObjects)}>
              download
            </LinOutlinedButton>
          </div>
        </div>
      )}

      {/* Tracklist */}
      <div style={{ border: '1px solid var(--lin-glass-border)' }}>
        {detail.tracks.length === 0 ? (
          <div className="p-6 text-center text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
            {formatLinLabel('this playlist has no tracks yet.', cap)}
          </div>
        ) : (
          detail.tracks.map((tr, idx) => (
            <SwipeableTrackRow
              key={`${tr.videoId}-${idx}`}
              track={tr}
              index={idx}
              showIndexNumber
              showThumbnail={preferences.showTrackThumbnails}
              isCurrentTrack={currentTrackId === tr.videoId}
              isPlaying={isPlaying}
              isDownloaded={downloads[tr.videoId]?.state === 2}
              reorderMode={reorderMode}
              canMoveUp={idx > 0}
              canMoveDown={idx < detail.tracks.length - 1}
              selectionMode={selectionMode}
              isSelected={selectedIds.includes(tr.videoId)}
              accentColor={accent}
              capitalizeLabels={cap}
              onMoveUp={() => moveTrackInPlaylist(detail.browseId, idx, idx - 1)}
              onMoveDown={() => moveTrackInPlaylist(detail.browseId, idx, idx + 1)}
              onToggleSelect={() =>
                setSelectedIds((prev) =>
                  prev.includes(tr.videoId)
                    ? prev.filter((x) => x !== tr.videoId)
                    : [...prev, tr.videoId]
                )
              }
              onPlay={() => void playContext(detail.tracks, idx, detail.title)}
              onPlayNext={() => playNext(tr)}
              onAddToQueue={() => addToQueue(tr)}
              onMoreActions={() =>
                openTrackActions(
                  tr,
                  detail.isEditable
                    ? { playlistId: detail.id, playlistTitle: detail.title }
                    : null
                )
              }
              onPreviewArt={() => setPreviewTrack(tr)}
            />
          ))
        )}
      </div>

      <PlaylistEditorDialog
        open={showEditDialog}
        mode="edit"
        initialTitle={detail.title}
        initialDescription={detail.description || ''}
        onClose={() => setShowEditDialog(false)}
        onSubmit={(title, desc) => updatePlaylistMeta(detail.browseId, title, desc)}
        capitalizeLabels={cap}
      />

      <DuplicateCleanupDialog
        open={showDedupDialog}
        groups={dupGroups}
        onClose={() => setShowDedupDialog(false)}
        onRemoveIndices={(indices) => removePlaylistDuplicates(detail.browseId, indices)}
        capitalizeLabels={cap}
      />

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

export const LocalPlaylistDetailScreen: React.FC<{ kind: LocalDownloadPlaylistKind }> = ({
  kind,
}) => {
  const {
    tracks,
    downloads,
    preferences,
    queueSnapshot,
    isPlaying,
    artworkPalette,
    popDetail,
    playContext,
    shuffleContext,
    playNext,
    addToQueue,
    openTrackActions,
    syncSmartDownloadsNow,
    syncRecentlyPlayedDownloadsNow,
  } = useLinStore();

  const [previewTrack, setPreviewTrack] = useState<Track | null>(null);
  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const flag =
    kind === 'SMART_DOWNLOADS' ? DOWNLOAD_SOURCE_SMART : DOWNLOAD_SOURCE_RECENTLY_PLAYED;
  const title =
    kind === 'SMART_DOWNLOADS' ? 'Smart Downloads' : 'Recently Played Cache';

  const list = tracks.filter(
    (t) => downloads[t.videoId]?.state === 2 && ((downloads[t.videoId]?.sourceFlags ?? 0) & flag) !== 0
  );
  const totalBytes = list.reduce(
    (sum, t) => sum + (downloads[t.videoId]?.bytesDownloaded ?? 0),
    0
  );
  const currentTrackId = queueSnapshot.items[queueSnapshot.currentIndex]?.videoId;

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-center justify-between">
        <LinOutlinedButton compact capitalizeLabels={cap} onClick={popDetail}>
          <LinIcon name="ArrowLeft" size={14} />
          back
        </LinOutlinedButton>
        <LinOutlinedButton
          compact
          capitalizeLabels={cap}
          onClick={() =>
            void (kind === 'SMART_DOWNLOADS'
              ? syncSmartDownloadsNow()
              : syncRecentlyPlayedDownloadsNow())
          }
        >
          sync now
        </LinOutlinedButton>
      </div>

      <div className="space-y-2">
        <div className="text-[11px] font-semibold tracking-[0.14em]" style={{ color: LIN_BRAND_ORANGE }}>
          {formatLinLabel('auto-managed offline playlist', cap)}
        </div>
        <h1 className="text-2xl font-light">{title}</h1>
        <div className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
          {list.length} {formatLinLabel('tracks', cap)} · {formatStorageBytes(totalBytes)}
        </div>
        <div className="flex gap-2 pt-1">
          <LinInvertedButton
            compact
            capitalizeLabels={cap}
            disabled={list.length === 0}
            onClick={() => void playContext(list, 0, title)}
          >
            <LinIcon name="Play" size={13} />
            play
          </LinInvertedButton>
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            disabled={list.length === 0}
            onClick={() => void shuffleContext(list, title)}
          >
            <LinIcon name="Shuffle" size={13} />
            shuffle
          </LinOutlinedButton>
        </div>
      </div>

      <div style={{ border: '1px solid var(--lin-glass-border)' }}>
        {list.length === 0 ? (
          <div className="p-6 text-center text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
            {formatLinLabel('no tracks in this offline collection yet. tap sync now.', cap)}
          </div>
        ) : (
          list.map((tr, i) => (
            <SwipeableTrackRow
              key={tr.videoId}
              track={tr}
              index={i}
              showIndexNumber
              showThumbnail={preferences.showTrackThumbnails}
              isCurrentTrack={currentTrackId === tr.videoId}
              isPlaying={isPlaying}
              isDownloaded
              accentColor={accent}
              capitalizeLabels={cap}
              onPlay={() => void playContext(list, i, title)}
              onPlayNext={() => playNext(tr)}
              onAddToQueue={() => addToQueue(tr)}
              onMoreActions={() => openTrackActions(tr)}
              onPreviewArt={() => setPreviewTrack(tr)}
            />
          ))
        )}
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
