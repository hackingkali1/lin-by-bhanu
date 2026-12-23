import React, { useMemo, useState } from 'react';
import {
  HomeSquareCard,
  LinInvertedButton,
  LinOutlinedButton,
  LinTagPill,
} from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { PlaylistEditorDialog } from '../../core/designsystem/LinSheets';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import { useLinStore } from '../../store/useLinStore';

export const PlaylistsScreen: React.FC = () => {
  const {
    playlists,
    playlistTrackIds,
    preferences,
    artworkPalette,
    createPlaylist,
    openDetail,
    openTagEditor,
  } = useLinStore();

  const [showCreate, setShowCreate] = useState(false);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'DEFAULT' | 'TITLE_ASC' | 'COUNT_DESC'>('DEFAULT');

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;

  const allTags = useMemo(() => {
    const s = new Set<string>();
    playlists.forEach((p) => p.tags.forEach((tg) => s.add(tg)));
    return Array.from(s).sort();
  }, [playlists]);

  const visiblePlaylists = useMemo(() => {
    let list = tagFilter ? playlists.filter((p) => p.tags.includes(tagFilter)) : [...playlists];
    if (sortBy === 'TITLE_ASC') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'COUNT_DESC') {
      list.sort(
        (a, b) =>
          (playlistTrackIds[b.id]?.length ?? b.trackCount ?? 0) -
          (playlistTrackIds[a.id]?.length ?? a.trackCount ?? 0)
      );
    }
    return list;
  }, [playlists, playlistTrackIds, tagFilter, sortBy]);

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xs font-semibold tracking-[0.14em]" style={{ color: LIN_BRAND_ORANGE }}>
            {formatLinLabel('playlists', cap)}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--lin-text-secondary)' }}>
            {playlists.length} {formatLinLabel('saved & custom playlists', cap)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Sort playlists"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'DEFAULT' | 'TITLE_ASC' | 'COUNT_DESC')}
            className="px-2.5 py-1.5 text-xs outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--lin-bg)',
              border: '1px solid var(--lin-glass-border)',
              color: 'var(--lin-text-primary)',
            }}
          >
            <option value="DEFAULT">{formatLinLabel('default order', cap)}</option>
            <option value="TITLE_ASC">{formatLinLabel('title (a–z)', cap)}</option>
            <option value="COUNT_DESC">{formatLinLabel('most tracks', cap)}</option>
          </select>

          <LinInvertedButton
            compact
            capitalizeLabels={cap}
            onClick={() => setShowCreate(true)}
          >
            <LinIcon name="Plus" size={14} />
            new playlist
          </LinInvertedButton>
        </div>
      </div>

      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <LinTagPill
            label="all"
            active={!tagFilter}
            accentColor={accent}
            onClick={() => setTagFilter(null)}
          />
          {allTags.map((tg) => (
            <LinTagPill
              key={tg}
              label={`#${tg}`}
              active={tagFilter === tg}
              accentColor={accent}
              onClick={() => setTagFilter(tagFilter === tg ? null : tg)}
            />
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {visiblePlaylists.map((pl) => {
          const count = playlistTrackIds[pl.id]?.length ?? pl.trackCount ?? 0;
          return (
            <div key={pl.id} className="space-y-1">
              <HomeSquareCard
                item={{
                  kind: 'playlist',
                  playlist: {
                    ...pl,
                    subtitle: `${count} ${formatLinLabel('tracks', cap)}${
                      pl.autoDownload ? ' · offline' : ''
                    }`,
                  },
                }}
                accentColor={accent}
                onOpen={() => openDetail({ type: 'Playlist', browseId: pl.browseId })}
              />
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px]" style={{ color: 'var(--lin-text-secondary)' }}>
                  {pl.privacyStatus?.toLowerCase() || 'saved'}
                </span>
                <button
                  type="button"
                  title="Edit playlist tags"
                  onClick={() =>
                    openTagEditor({ itemId: pl.id, itemType: 'playlist', title: pl.title })
                  }
                  className="text-[10px] hover:underline cursor-pointer"
                  style={{ color: 'var(--lin-text-secondary)' }}
                >
                  {pl.tags.length > 0 ? `#${pl.tags[0]}` : '+tag'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {visiblePlaylists.length === 0 && (
        <div
          className="p-6 text-center text-xs"
          style={{
            border: '1px solid var(--lin-glass-border)',
            color: 'var(--lin-text-secondary)',
          }}
        >
          {formatLinLabel('no playlists match this tag.', cap)}
        </div>
      )}

      <PlaylistEditorDialog
        open={showCreate}
        mode="create"
        onClose={() => setShowCreate(false)}
        onSubmit={(title, desc, privacy) => {
          const id = createPlaylist(title, desc, privacy);
          openDetail({ type: 'Playlist', browseId: id });
        }}
        capitalizeLabels={cap}
      />

      {tagFilter && (
        <div>
          <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => setTagFilter(null)}>
            clear tag filter
          </LinOutlinedButton>
        </div>
      )}
    </div>
  );
};
