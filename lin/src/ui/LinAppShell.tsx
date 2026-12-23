import React, { useEffect } from 'react';
import { AnimatedAmbientCanvas } from '../core/designsystem/AnimatedAmbientCanvas';
import {
  LinBrandText,
  LinToastBanner,
} from '../core/designsystem/LinComponents';
import { LinIcon } from '../core/designsystem/LinIcons';
import {
  AddToPlaylistSheet,
  ArtistPickerSheet,
  SleepTimerSheet,
  TagEditorSheet,
  TrackActionSheet,
} from '../core/designsystem/LinSheets';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../core/designsystem/theme';
import type { MainTab } from '../core/model/types';
import { audioEngine } from '../core/playback/audioEngine';
import { LinLaunchOverlay } from '../features/auth/LinLaunchOverlay';
import { YtmLoginScreen } from '../features/auth/YtmLoginScreen';
import {
  AlbumDetailScreen,
  ArtistDetailScreen,
  LocalPlaylistDetailScreen,
  PlaylistDetailScreen,
} from '../features/detail/DetailScreens';
import { HomeScreen } from '../features/home/HomeScreen';
import { LibraryScreen } from '../features/library/LibraryScreen';
import { DockedMiniPlayer } from '../features/player/DockedMiniPlayer';
import { DrivingModeScreen } from '../features/player/DrivingModeScreen';
import { NowPlayingSheet } from '../features/player/NowPlayingSheet';
import { PlaylistsScreen } from '../features/playlists/PlaylistsScreen';
import { SearchOverlay } from '../features/search/SearchOverlay';
import { EqualizerScreen } from '../features/settings/EqualizerScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { StatsScreen } from '../features/stats/StatsScreen';
import { useLinStore } from '../store/useLinStore';

export const LinAppShell: React.FC = () => {
  const {
    initApp,
    preferences,
    session,
    isOfflineActual,
    activeTab,
    detailStack,
    isSearchOpen,
    isPlayerExpanded,
    showDrivingMode,
    artworkPalette,
    isPlaying,
    toast,
    selectTab,
    openDetail,
    popDetail,
    setSearchOpen,
    setPlayerExpanded,
    closeDrivingMode,
    openLoginScreen,
    toggleTheme,
    toggleOfflineMode,
    togglePlayPause,
    dismissToast,
  } = useLinStore();

  useEffect(() => {
    void initApp();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (!inInput && e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (!inInput && e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
        return;
      }
      if (e.key === 'Escape') {
        if (showDrivingMode) closeDrivingMode();
        else if (isSearchOpen) setSearchOpen(false);
        else if (isPlayerExpanded) setPlayerExpanded(false);
        else if (detailStack.length > 0) popDetail();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDrivingMode, isSearchOpen, isPlayerExpanded, detailStack.length]);

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const currentDetail = detailStack.length > 0 ? detailStack[detailStack.length - 1] : null;

  const navTabs: Array<{ id: MainTab; label: string }> = [
    { id: 'Home', label: 'home' },
    { id: 'Library', label: 'library' },
    { id: 'Playlists', label: 'playlists' },
  ];

  const renderMainBody = () => {
    if (currentDetail) {
      switch (currentDetail.type) {
        case 'Album':
          return <AlbumDetailScreen browseId={currentDetail.browseId} />;
        case 'Artist':
          return <ArtistDetailScreen browseId={currentDetail.browseId} />;
        case 'Playlist':
          return <PlaylistDetailScreen browseId={currentDetail.browseId} />;
        case 'LocalPlaylist':
          return <LocalPlaylistDetailScreen kind={currentDetail.kind} />;
        case 'Settings':
          return <SettingsScreen />;
        case 'Equalizer':
          return <EqualizerScreen />;
        case 'Stats':
          return <StatsScreen />;
      }
    }

    if (activeTab === 'Library') return <LibraryScreen />;
    if (activeTab === 'Playlists') return <PlaylistsScreen />;
    return <HomeScreen />;
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden flex"
      style={{
        backgroundColor: 'var(--lin-bg)',
        color: 'var(--lin-text-primary)',
      }}
    >
      <AnimatedAmbientCanvas
        palette={artworkPalette}
        energyRef={audioEngine.getEnergyRef()}
        mode={preferences.ambientMode}
        isPlaying={isPlaying}
        isDark={preferences.isDarkTheme}
        reactivity={preferences.ambientReactivity}
      />

      {/* Desktop Sidebar Rail */}
      <aside
        className="hidden md:flex md:w-60 lg:w-64 shrink-0 relative z-10 flex-col justify-between backdrop-blur-md"
        style={{
          backgroundColor: 'var(--lin-glass-bg)',
          borderRight: '1px solid var(--lin-glass-border)',
        }}
      >
        <div className="p-4 space-y-6">
          <button
            type="button"
            onClick={() => selectTab('Home')}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <img src="/icons/ic_launcher.png" alt="LIN" className="w-8 h-8 object-cover" />
            <LinBrandText sizeClass="text-lg" capitalizeLabels={cap} subtitle="music client" />
          </button>

          {/* Search trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-[var(--lin-queue-item-hover)] cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--lin-queue-item-bg)',
              border: '1px solid var(--lin-glass-border)',
              color: 'var(--lin-text-secondary)',
            }}
          >
            <span className="inline-flex items-center gap-2">
              <LinIcon name="Search" size={14} />
              {formatLinLabel('search...', cap)}
            </span>
            <span className="text-[10px]">/</span>
          </button>

          {/* Main nav links */}
          <nav className="space-y-1">
            {navTabs.map((t) => {
              const active = !currentDetail && activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTab(t.id)}
                  className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium tracking-[0.1em] cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--lin-queue-item-hover)' : 'transparent',
                    color: active ? accent : 'var(--lin-text-primary)',
                    borderLeft: active ? `2px solid ${accent}` : '2px solid transparent',
                  }}
                >
                  <span>{formatLinLabel(t.label, cap)}</span>
                  {active && <span style={{ color: LIN_BRAND_ORANGE }}>●</span>}
                </button>
              );
            })}
          </nav>

          {/* Utility shortcuts */}
          <div className="pt-4 space-y-1" style={{ borderTop: '1px solid var(--lin-glass-border)' }}>
            <button
              type="button"
              onClick={() => openDetail({ type: 'Stats' })}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
              style={{
                color: currentDetail?.type === 'Stats' ? accent : 'var(--lin-text-secondary)',
              }}
            >
              <LinIcon name="BarChart" size={15} />
              <span>{formatLinLabel('listening stats', cap)}</span>
            </button>
            <button
              type="button"
              onClick={() => openDetail({ type: 'Equalizer' })}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
              style={{
                color:
                  currentDetail?.type === 'Equalizer' ? accent : 'var(--lin-text-secondary)',
              }}
            >
              <LinIcon name="Equalizer" size={15} />
              <span>{formatLinLabel('10-band equalizer', cap)}</span>
            </button>
            <button
              type="button"
              onClick={() => openDetail({ type: 'Settings' })}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
              style={{
                color: currentDetail?.type === 'Settings' ? accent : 'var(--lin-text-secondary)',
              }}
            >
              <LinIcon name="Settings" size={15} />
              <span>{formatLinLabel('settings', cap)}</span>
            </button>
          </div>
        </div>

        {/* Bottom sidebar status */}
        <div
          className="p-4 space-y-2.5 text-xs"
          style={{ borderTop: '1px solid var(--lin-glass-border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleOfflineMode}
              className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] cursor-pointer hover:bg-[var(--lin-queue-item-hover)]"
              style={{
                border: `1px solid ${
                  preferences.offlineMode || isOfflineActual
                    ? LIN_BRAND_ORANGE
                    : 'var(--lin-glass-border)'
                }`,
                color:
                  preferences.offlineMode || isOfflineActual
                    ? LIN_BRAND_ORANGE
                    : 'var(--lin-text-secondary)',
              }}
            >
              <LinIcon name="Offline" size={12} />
              {preferences.offlineMode ? 'offline on' : isOfflineActual ? 'no network' : 'online'}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
              className="p-1.5 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
              style={{ border: '1px solid var(--lin-glass-border)' }}
            >
              <LinIcon name={preferences.isDarkTheme ? 'Sun' : 'Moon'} size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={openLoginScreen}
            className="w-full text-left truncate text-[11px] hover:underline cursor-pointer"
            style={{
              color: session?.verified ? 'var(--lin-accent)' : LIN_BRAND_ORANGE,
            }}
          >
            {session?.verified
              ? `${session.mode === 'google_oauth' ? 'google' : 'ytm'}: ${session.accountName}`
              : 'sign in with google'}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Bar (compact on desktop, full nav header on mobile) */}
        <header
          className="flex items-center justify-between gap-3 px-4 py-3 backdrop-blur-md shrink-0"
          style={{
            backgroundColor: 'var(--lin-glass-bg)',
            borderBottom: '1px solid var(--lin-glass-border)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex md:hidden items-center gap-2">
              <img src="/icons/ic_launcher.png" alt="LIN" className="w-7 h-7 object-cover" />
              <LinBrandText sizeClass="text-base" capitalizeLabels={cap} />
            </div>
            <div className="hidden md:flex items-center gap-2 text-xs">
              <span className="font-semibold tracking-[0.14em]" style={{ color: LIN_BRAND_ORANGE }}>
                {currentDetail
                  ? formatLinLabel(currentDetail.type.toLowerCase(), cap)
                  : formatLinLabel(activeTab.toLowerCase(), cap)}
              </span>
              {preferences.offlineMode && (
                <span
                  className="px-1.5 py-0.5 text-[10px]"
                  style={{ border: `1px solid ${LIN_BRAND_ORANGE}`, color: LIN_BRAND_ORANGE }}
                >
                  OFFLINE
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open search"
              className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
            >
              <LinIcon name="Search" size={18} />
            </button>
            <button
              type="button"
              onClick={toggleOfflineMode}
              title="Toggle offline mode"
              className="md:hidden p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
              style={{
                color: preferences.offlineMode ? LIN_BRAND_ORANGE : 'var(--lin-text-primary)',
              }}
            >
              <LinIcon name="Offline" size={18} />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="md:hidden p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
            >
              <LinIcon name={preferences.isDarkTheme ? 'Sun' : 'Moon'} size={18} />
            </button>
            <button
              type="button"
              onClick={() => openDetail({ type: 'Stats' })}
              aria-label="Listening stats"
              className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
              style={{ color: currentDetail?.type === 'Stats' ? accent : 'var(--lin-text-primary)' }}
            >
              <LinIcon name="BarChart" size={18} />
            </button>
            <button
              type="button"
              onClick={() => openDetail({ type: 'Equalizer' })}
              aria-label="Equalizer"
              className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
              style={{
                color:
                  preferences.eqEnabled || currentDetail?.type === 'Equalizer'
                    ? accent
                    : 'var(--lin-text-primary)',
              }}
            >
              <LinIcon name="Equalizer" size={18} />
            </button>
            <button
              type="button"
              onClick={openLoginScreen}
              title={session?.verified ? session.accountName : 'Sign in with Google'}
              aria-label="Account sign in"
              className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer flex items-center"
              style={{
                color: session?.verified ? accent : LIN_BRAND_ORANGE,
              }}
            >
              {session?.avatarUrl ? (
                <img
                  src={session.avatarUrl}
                  alt={session.accountName}
                  className="w-4 h-4 object-cover"
                />
              ) : (
                <LinIcon name="Artist" size={18} />
              )}
            </button>
            <button
              type="button"
              onClick={() => openDetail({ type: 'Settings' })}
              aria-label="Settings"
              className="p-2 hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
              style={{
                color: currentDetail?.type === 'Settings' ? accent : 'var(--lin-text-primary)',
              }}
            >
              <LinIcon name="Settings" size={18} />
            </button>
          </div>
        </header>

        {/* Scrollable Page Content */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 pt-5">
          <div className="mx-auto max-w-6xl">{renderMainBody()}</div>
        </main>

        {/* Persistent Mini Player + Mobile Bottom Tab Rail */}
        <div className="shrink-0">
          <DockedMiniPlayer />

          <nav
            className="grid grid-cols-3 md:hidden backdrop-blur-md"
            style={{
              backgroundColor: 'var(--lin-glass-bg)',
              borderTop: '1px solid var(--lin-glass-border)',
            }}
          >
            {navTabs.map((t) => {
              const active = !currentDetail && activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTab(t.id)}
                  className="py-3 text-xs font-semibold tracking-[0.12em] cursor-pointer"
                  style={{
                    color: active ? accent : 'var(--lin-text-secondary)',
                    borderTop: active ? `2px solid ${accent}` : '2px solid transparent',
                  }}
                >
                  {formatLinLabel(t.label, cap)}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Modals, Overlays, Sheets & Splash */}
      <NowPlayingSheet />
      <DrivingModeScreen />
      <SearchOverlay />
      <TrackActionSheet />
      <AddToPlaylistSheet />
      <ArtistPickerSheet />
      <SleepTimerSheet />
      <TagEditorSheet />
      <YtmLoginScreen />
      <LinLaunchOverlay />

      {toast && (
        <LinToastBanner
          text={toast.text}
          actionLabel={toast.actionLabel}
          onAction={toast.onAction}
          onDismiss={dismissToast}
        />
      )}
    </div>
  );
};
