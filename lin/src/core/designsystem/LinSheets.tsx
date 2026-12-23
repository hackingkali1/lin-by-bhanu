import React, { useState } from 'react';
import { useLinStore } from '../../store/useLinStore';
import {
  renderMediaCardBlob,
  shareOrDownloadBlob,
  shareTextOrCopy,
  trackCardMeta,
  trackShareUrl,
} from '../../util/shareHelper';
import { formatDurationMs } from '../model/libraryUtils';
import type { DuplicateTrackGroup, PlaylistPrivacy } from '../model/types';
import { LinInvertedButton, LinOutlinedButton, LinSquareToggle, LinTagPill } from './LinComponents';
import { LinIcon } from './LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from './theme';

export const TrackActionSheet: React.FC = () => {
  const {
    actionSheetTrack: track,
    actionSheetPlaylistContext: ctx,
    dismissTrackActions,
    downloads,
    artworkPalette,
    preferences,
    playContext,
    playNext,
    addToQueue,
    startMixForTrack,
    toggleLike,
    toggleLibrary,
    toggleDownload,
    openAddToPlaylist,
    openTagEditor,
    goToAlbum,
    goToArtist,
    openArtistPicker,
    removeTrackFromPlaylist,
    showToast,
  } = useLinStore();

  if (!track) return null;

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const isDownloaded = downloads[track.videoId]?.state === 2;

  const handleShareCard = async () => {
    try {
      const blob = await renderMediaCardBlob({
        eyebrow: 'LIN · Track',
        title: track.title,
        subtitle: track.artists.map((a) => a.name).join(', '),
        meta: trackCardMeta(track),
        thumbnailUrl: track.thumbnailUrl,
        accentColor: accent,
      });
      const res = await shareOrDownloadBlob(
        blob,
        `lin-${track.videoId}.png`,
        track.title,
        `${track.title} — ${track.artists.map((a) => a.name).join(', ')}`
      );
      showToast(res === 'shared' ? 'shared track card' : 'downloaded track card png');
    } catch {
      const res = await shareTextOrCopy(track.title, trackShareUrl(track.videoId));
      showToast(res === 'shared' ? 'shared track' : 'copied link');
    }
    dismissTrackActions();
  };

  const ActionRow: React.FC<{
    icon: React.ComponentProps<typeof LinIcon>['name'];
    label: string;
    danger?: boolean;
    active?: boolean;
    onClick: () => void;
  }> = ({ icon, label, danger = false, active = false, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3 text-left text-xs tracking-[0.06em] hover:bg-[var(--lin-queue-item-hover)] cursor-pointer transition-colors"
      style={{
        color: danger
          ? 'var(--lin-danger)'
          : active
            ? accent
            : 'var(--lin-text-primary)',
        borderBottom: '1px solid var(--lin-glass-border)',
      }}
    >
      <LinIcon name={icon} size={16} />
      <span>{formatLinLabel(label, cap)}</span>
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm p-0 md:p-4"
      onClick={dismissTrackActions}
    >
      <div
        className="w-full md:max-w-md max-h-[85vh] flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--lin-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 p-4"
          style={{ borderBottom: '1px solid var(--lin-glass-border)' }}
        >
          <div
            className="h-12 w-12 shrink-0 overflow-hidden bg-[var(--lin-queue-item-bg)]"
            style={{ border: '1px solid var(--lin-glass-border)' }}
          >
            {track.thumbnailUrl ? (
              <img src={track.thumbnailUrl} alt={track.title} className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <LinIcon name="Album" size={20} color="var(--lin-text-secondary)" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{track.title}</div>
            <div className="truncate text-xs mt-0.5" style={{ color: 'var(--lin-text-secondary)' }}>
              {track.artists.map((a) => a.name).join(', ')} · {formatDurationMs(track.durationMs)}
            </div>
          </div>
          <button
            type="button"
            onClick={dismissTrackActions}
            aria-label="Close actions"
            className="p-1.5 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <LinIcon name="Close" size={16} />
          </button>
        </div>

        <div className="overflow-y-auto">
          <ActionRow
            icon="Play"
            label="play now"
            onClick={() => {
              void playContext([track], 0, track.title);
              dismissTrackActions();
            }}
          />
          <ActionRow
            icon="PlayNext"
            label="play next"
            onClick={() => {
              playNext(track);
              dismissTrackActions();
            }}
          />
          <ActionRow
            icon="AddToQueue"
            label="add to queue"
            onClick={() => {
              addToQueue(track);
              dismissTrackActions();
            }}
          />
          <ActionRow
            icon="RadioMix"
            label="start radio mix"
            onClick={() => {
              startMixForTrack(track);
              dismissTrackActions();
            }}
          />
          <ActionRow
            icon={track.isLiked ? 'HeartFilled' : 'Heart'}
            label={track.isLiked ? 'remove from liked' : 'add to liked'}
            active={track.isLiked}
            onClick={() => {
              toggleLike(track);
              dismissTrackActions();
            }}
          />
          <ActionRow
            icon="Plus"
            label={track.inLibrary ? 'remove from library' : 'save to library'}
            active={track.inLibrary}
            onClick={() => {
              toggleLibrary(track);
              dismissTrackActions();
            }}
          />
          <ActionRow
            icon={isDownloaded ? 'Offline' : 'Download'}
            label={isDownloaded ? 'remove download' : 'download offline'}
            active={isDownloaded}
            onClick={() => {
              void toggleDownload(track);
              dismissTrackActions();
            }}
          />
          <ActionRow
            icon="PlaylistAdd"
            label="add to playlist"
            onClick={() => {
              dismissTrackActions();
              openAddToPlaylist(track);
            }}
          />
          <ActionRow
            icon="Tag"
            label="edit tags"
            onClick={() => {
              dismissTrackActions();
              openTagEditor({ itemId: track.videoId, itemType: 'track', title: track.title });
            }}
          />
          {track.album?.id && (
            <ActionRow
              icon="Album"
              label={`go to album (${track.album.title})`}
              onClick={() => {
                goToAlbum(track);
                dismissTrackActions();
              }}
            />
          )}
          {track.artists.length > 0 && (
            <ActionRow
              icon="Artist"
              label={
                track.artists.length > 1
                  ? 'go to artist...'
                  : `go to artist (${track.artists[0].name})`
              }
              onClick={() => {
                if (track.artists.length > 1) {
                  dismissTrackActions();
                  openArtistPicker(track.artists);
                } else {
                  goToArtist(track);
                  dismissTrackActions();
                }
              }}
            />
          )}
          <ActionRow icon="Share" label="share card png" onClick={() => void handleShareCard()} />
          <ActionRow
            icon="Share"
            label="copy link"
            onClick={() => {
              void shareTextOrCopy(track.title, trackShareUrl(track.videoId)).then((r) =>
                showToast(r === 'shared' ? 'shared' : 'copied link')
              );
              dismissTrackActions();
            }}
          />
          {ctx && (
            <ActionRow
              icon="Trash"
              label={`remove from ${ctx.playlistTitle}`}
              danger
              onClick={() => {
                removeTrackFromPlaylist(ctx.playlistId, track);
                dismissTrackActions();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export const AddToPlaylistSheet: React.FC = () => {
  const {
    addToPlaylistTrack: track,
    playlists,
    playlistTrackIds,
    dismissAddToPlaylist,
    togglePlaylistMember,
    createPlaylist,
    preferences,
    artworkPalette,
  } = useLinStore();

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [privacy, setPrivacy] = useState<PlaylistPrivacy>('PRIVATE');
  const [creating, setCreating] = useState(false);

  if (!track) return null;

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const editable = playlists.filter((p) => p.isEditable);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    createPlaylist(newTitle.trim(), newDesc.trim(), privacy, track);
    setNewTitle('');
    setNewDesc('');
    setCreating(false);
    dismissAddToPlaylist();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm p-0 md:p-4"
      onClick={dismissAddToPlaylist}
    >
      <div
        className="w-full md:max-w-md max-h-[82vh] flex flex-col"
        style={{
          backgroundColor: 'var(--lin-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ borderBottom: '1px solid var(--lin-glass-border)' }}
        >
          <div>
            <div className="text-xs font-semibold tracking-[0.1em]">
              {formatLinLabel('add to playlist', cap)}
            </div>
            <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--lin-text-secondary)' }}>
              {track.title}
            </div>
          </div>
          <button type="button" onClick={dismissAddToPlaylist} className="p-1 cursor-pointer">
            <LinIcon name="Close" size={16} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          {editable.map((pl) => {
            const ids = playlistTrackIds[pl.id] ?? [];
            const inPl = ids.includes(track.videoId);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => togglePlaylistMember(pl, track, !inPl)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                style={{ borderBottom: '1px solid var(--lin-glass-border)' }}
              >
                <div className="min-w-0">
                  <div className="text-sm truncate">{pl.title}</div>
                  <div className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
                    {ids.length} {formatLinLabel('tracks', cap)}
                  </div>
                </div>
                <div
                  className="h-5 w-5 flex items-center justify-center shrink-0"
                  style={{
                    border: `1px solid ${inPl ? accent : 'var(--lin-glass-border)'}`,
                    backgroundColor: inPl ? accent : 'transparent',
                    color: '#000',
                  }}
                >
                  {inPl && <LinIcon name="Check" size={12} />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="p-4" style={{ borderTop: '1px solid var(--lin-glass-border)' }}>
          {!creating ? (
            <LinInvertedButton
              className="w-full"
              capitalizeLabels={cap}
              onClick={() => setCreating(true)}
            >
              <LinIcon name="Plus" size={14} />
              new playlist
            </LinInvertedButton>
          ) : (
            <form onSubmit={handleCreate} className="space-y-2.5">
              <input
                type="text"
                autoFocus
                placeholder={formatLinLabel('playlist name', cap)}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--lin-queue-item-bg)',
                  border: '1px solid var(--lin-glass-border)',
                  color: 'var(--lin-text-primary)',
                }}
              />
              <input
                type="text"
                placeholder={formatLinLabel('description (optional)', cap)}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--lin-queue-item-bg)',
                  border: '1px solid var(--lin-glass-border)',
                  color: 'var(--lin-text-primary)',
                }}
              />
              <div className="flex gap-1.5">
                {(['PRIVATE', 'UNLISTED', 'PUBLIC'] as PlaylistPrivacy[]).map((p) => (
                  <LinOutlinedButton
                    key={p}
                    compact
                    active={privacy === p}
                    accentColor={accent}
                    onClick={() => setPrivacy(p)}
                    className="flex-1"
                  >
                    {p.toLowerCase()}
                  </LinOutlinedButton>
                ))}
              </div>
              <div className="flex gap-2">
                <LinOutlinedButton
                  compact
                  className="flex-1"
                  capitalizeLabels={cap}
                  onClick={() => setCreating(false)}
                >
                  cancel
                </LinOutlinedButton>
                <LinInvertedButton type="submit" compact className="flex-1" capitalizeLabels={cap}>
                  create & add
                </LinInvertedButton>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const ArtistPickerSheet: React.FC = () => {
  const { artistPickerArtists, dismissArtistPicker, openDetail, preferences } = useLinStore();
  if (!artistPickerArtists) return null;
  const cap = preferences.capitalizeLabels;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={dismissArtistPicker}
    >
      <div
        className="w-full max-w-sm"
        style={{
          backgroundColor: 'var(--lin-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ borderBottom: '1px solid var(--lin-glass-border)' }}
        >
          <span className="text-xs font-semibold tracking-[0.1em]">
            {formatLinLabel('choose artist', cap)}
          </span>
          <button type="button" onClick={dismissArtistPicker} className="p-1 cursor-pointer">
            <LinIcon name="Close" size={16} />
          </button>
        </div>
        {artistPickerArtists.map((ar) => (
          <button
            key={ar.id + ar.name}
            type="button"
            onClick={() => {
              dismissArtistPicker();
              openDetail({ type: 'Artist', browseId: ar.id });
            }}
            className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
            style={{ borderBottom: '1px solid var(--lin-glass-border)' }}
          >
            <LinIcon name="Artist" size={16} />
            <span>{ar.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export const SleepTimerSheet: React.FC = () => {
  const {
    showSleepTimerSheet,
    dismissSleepTimerSheet,
    sleepTimerState,
    startSleepCountdown,
    startSleepEndOfTrack,
    extendSleepTimer,
    cancelSleepTimer,
    preferences,
    artworkPalette,
  } = useLinStore();

  const [fadeOut, setFadeOut] = useState(true);
  if (!showSleepTimerSheet) return null;

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm p-0 md:p-4"
      onClick={dismissSleepTimerSheet}
    >
      <div
        className="w-full md:max-w-sm p-4 space-y-4"
        style={{
          backgroundColor: 'var(--lin-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LinIcon name="SleepTimer" size={16} color={LIN_BRAND_ORANGE} />
            <span className="text-xs font-semibold tracking-[0.1em]">
              {formatLinLabel('sleep timer', cap)}
            </span>
          </div>
          <button type="button" onClick={dismissSleepTimerSheet} className="p-1 cursor-pointer">
            <LinIcon name="Close" size={16} />
          </button>
        </div>

        {sleepTimerState.kind !== 'off' && (
          <div
            className="p-3 space-y-2"
            style={{
              backgroundColor: 'var(--lin-queue-item-bg)',
              border: `1px solid ${accent}`,
            }}
          >
            <div className="text-xs font-medium" style={{ color: accent }}>
              {sleepTimerState.kind === 'countdown'
                ? `${formatLinLabel('pausing in', cap)} ${formatDurationMs(
                    sleepTimerState.remainingMs
                  )}`
                : formatLinLabel('stopping at end of current track', cap)}
            </div>
            <div className="flex gap-2">
              {sleepTimerState.kind === 'countdown' && (
                <LinOutlinedButton
                  compact
                  capitalizeLabels={cap}
                  onClick={() => extendSleepTimer(5)}
                >
                  +5 min
                </LinOutlinedButton>
              )}
              <LinOutlinedButton
                compact
                capitalizeLabels={cap}
                onClick={() => {
                  cancelSleepTimer();
                  dismissSleepTimerSheet();
                }}
              >
                cancel timer
              </LinOutlinedButton>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between py-1">
          <span className="text-xs">{formatLinLabel('fade out volume gently', cap)}</span>
          <LinSquareToggle
            checked={fadeOut}
            onChange={setFadeOut}
            ariaLabel="Fade out sleep timer"
            accentColor={accent}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[5, 15, 30, 45, 60].map((min) => (
            <LinOutlinedButton
              key={min}
              capitalizeLabels={cap}
              onClick={() => {
                startSleepCountdown(min, fadeOut);
                dismissSleepTimerSheet();
              }}
            >
              {min}m
            </LinOutlinedButton>
          ))}
          <LinOutlinedButton
            capitalizeLabels={cap}
            onClick={() => {
              startSleepEndOfTrack(fadeOut);
              dismissSleepTimerSheet();
            }}
          >
            track end
          </LinOutlinedButton>
        </div>
      </div>
    </div>
  );
};

export const TagEditorSheet: React.FC = () => {
  const {
    tagEditorTarget: target,
    itemTags,
    addTag,
    removeTag,
    dismissTagEditor,
    preferences,
    artworkPalette,
  } = useLinStore();

  const [input, setInput] = useState('');
  if (!target) return null;

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const currentTags = itemTags
    .filter((r) => r.itemId === target.itemId && r.itemType === target.itemType)
    .map((r) => r.tag);

  const suggestions = ['focus', 'night', 'workout', 'chill', 'synth', 'fav'].filter(
    (s) => !currentTags.includes(s)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    addTag(target, input);
    setInput('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={dismissTagEditor}
    >
      <div
        className="w-full max-w-md p-4 space-y-4"
        style={{
          backgroundColor: 'var(--lin-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <div className="text-xs font-semibold tracking-[0.1em]">
              {formatLinLabel('custom tags', cap)}
            </div>
            <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--lin-text-secondary)' }}>
              {target.title}
            </div>
          </div>
          <button type="button" onClick={dismissTagEditor} className="p-1 cursor-pointer">
            <LinIcon name="Close" size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={formatLinLabel('add tag (e.g. night-drive)', cap)}
            className="flex-1 px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--lin-queue-item-bg)',
              border: '1px solid var(--lin-glass-border)',
              color: 'var(--lin-text-primary)',
            }}
          />
          <LinInvertedButton type="submit" compact capitalizeLabels={cap}>
            add
          </LinInvertedButton>
        </form>

        <div>
          <div className="text-[11px] mb-2" style={{ color: 'var(--lin-text-secondary)' }}>
            {formatLinLabel('assigned tags', cap)}
          </div>
          {currentTags.length === 0 ? (
            <div className="text-xs" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('no tags assigned yet', cap)}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {currentTags.map((tag) => (
                <LinTagPill
                  key={tag}
                  label={`#${tag}`}
                  active
                  accentColor={accent}
                  onRemove={() => removeTag(target, tag)}
                />
              ))}
            </div>
          )}
        </div>

        {suggestions.length > 0 && (
          <div>
            <div className="text-[11px] mb-2" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('quick suggestions', cap)}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <LinTagPill
                  key={s}
                  label={`+${s}`}
                  onClick={() => addTag(target, s)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const PlaylistEditorDialog: React.FC<{
  open: boolean;
  mode: 'create' | 'edit';
  initialTitle?: string;
  initialDescription?: string;
  onClose: () => void;
  onSubmit: (title: string, description: string, privacy: PlaylistPrivacy) => void;
  capitalizeLabels: boolean;
}> = ({
  open,
  mode,
  initialTitle = '',
  initialDescription = '',
  onClose,
  onSubmit,
  capitalizeLabels,
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [desc, setDesc] = useState(initialDescription);
  const [privacy, setPrivacy] = useState<PlaylistPrivacy>('PRIVATE');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onSubmit(title.trim(), desc.trim(), privacy);
          onClose();
        }}
        className="w-full max-w-md p-4 space-y-3"
        style={{
          backgroundColor: 'var(--lin-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold tracking-[0.1em]">
            {formatLinLabel(mode === 'create' ? 'create playlist' : 'edit playlist', capitalizeLabels)}
          </span>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer">
            <LinIcon name="Close" size={16} />
          </button>
        </div>

        <input
          type="text"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={formatLinLabel('playlist title', capitalizeLabels)}
          className="w-full px-3 py-2 text-sm outline-none"
          style={{
            backgroundColor: 'var(--lin-queue-item-bg)',
            border: '1px solid var(--lin-glass-border)',
            color: 'var(--lin-text-primary)',
          }}
        />
        <textarea
          rows={3}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder={formatLinLabel('description', capitalizeLabels)}
          className="w-full px-3 py-2 text-xs outline-none resize-none"
          style={{
            backgroundColor: 'var(--lin-queue-item-bg)',
            border: '1px solid var(--lin-glass-border)',
            color: 'var(--lin-text-primary)',
          }}
        />

        {mode === 'create' && (
          <div className="flex gap-1.5">
            {(['PRIVATE', 'UNLISTED', 'PUBLIC'] as PlaylistPrivacy[]).map((p) => (
              <LinOutlinedButton
                key={p}
                compact
                active={privacy === p}
                onClick={() => setPrivacy(p)}
                className="flex-1"
              >
                {p.toLowerCase()}
              </LinOutlinedButton>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <LinOutlinedButton compact capitalizeLabels={capitalizeLabels} onClick={onClose}>
            cancel
          </LinOutlinedButton>
          <LinInvertedButton type="submit" compact capitalizeLabels={capitalizeLabels}>
            save
          </LinInvertedButton>
        </div>
      </form>
    </div>
  );
};

export const DuplicateCleanupDialog: React.FC<{
  open: boolean;
  groups: DuplicateTrackGroup[];
  onClose: () => void;
  onRemoveIndices: (indices: number[]) => void;
  capitalizeLabels: boolean;
}> = ({ open, groups, onClose, onRemoveIndices, capitalizeLabels }) => {
  if (!open) return null;

  const allDupIndices = groups.flatMap((g) => g.duplicateIndices);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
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
            {formatLinLabel('duplicate tracks', capitalizeLabels)}
          </span>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer">
            <LinIcon name="Close" size={16} />
          </button>
        </div>

        {groups.length === 0 ? (
          <div className="text-xs py-4" style={{ color: 'var(--lin-text-secondary)' }}>
            {formatLinLabel('no duplicate tracks detected in this playlist.', capitalizeLabels)}
          </div>
        ) : (
          <div className="max-h-60 overflow-y-auto space-y-2">
            {groups.map((g) => (
              <div
                key={g.key}
                className="p-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--lin-queue-item-bg)',
                  border: '1px solid var(--lin-glass-border)',
                }}
              >
                <div className="font-medium">{g.tracks[0]?.title}</div>
                <div className="mt-0.5" style={{ color: 'var(--lin-text-secondary)' }}>
                  {g.duplicateIndices.length} duplicate(s) · {g.reason}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <LinOutlinedButton compact capitalizeLabels={capitalizeLabels} onClick={onClose}>
            close
          </LinOutlinedButton>
          {allDupIndices.length > 0 && (
            <LinInvertedButton
              compact
              capitalizeLabels={capLabel(capitalizeLabels)}
              onClick={() => {
                onRemoveIndices(allDupIndices);
                onClose();
              }}
            >
              {`remove ${allDupIndices.length} duplicates`}
            </LinInvertedButton>
          )}
        </div>
      </div>
    </div>
  );
};

function capLabel(c: boolean) {
  return c;
}
