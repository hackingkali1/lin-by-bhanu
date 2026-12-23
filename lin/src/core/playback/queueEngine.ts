import { shuffleTracks } from '../model/libraryUtils';
import type { QueueSnapshot, QueueUndoToken, RepeatMode, ShuffleMode, Track } from '../model/types';

export function createEmptyQueue(): QueueSnapshot {
  return {
    items: [],
    currentIndex: -1,
    sourceLabel: 'queue',
    shuffleEnabled: false,
    repeatMode: 'OFF',
  };
}

export function replaceQueueWithContext(
  prev: QueueSnapshot,
  tracks: Track[],
  startIndex: number,
  sourceLabel: string
): QueueSnapshot {
  if (tracks.length === 0) return { ...prev, items: [], currentIndex: -1, sourceLabel };
  const idx = Math.max(0, Math.min(tracks.length - 1, startIndex));
  return {
    ...prev,
    items: [...tracks],
    currentIndex: idx,
    sourceLabel: sourceLabel || 'queue',
  };
}

export function queuePlayNext(
  prev: QueueSnapshot,
  track: Track
): { next: QueueSnapshot; undo: QueueUndoToken } {
  const undo: QueueUndoToken = {
    previousItems: [...prev.items],
    previousIndex: prev.currentIndex,
    description: `queued next — ${track.title}`,
  };
  if (prev.items.length === 0 || prev.currentIndex < 0) {
    return {
      next: { ...prev, items: [track], currentIndex: 0 },
      undo,
    };
  }
  const copy = [...prev.items];
  copy.splice(prev.currentIndex + 1, 0, track);
  return {
    next: { ...prev, items: copy },
    undo,
  };
}

export function queueAddToEnd(
  prev: QueueSnapshot,
  track: Track
): { next: QueueSnapshot; undo: QueueUndoToken } {
  const undo: QueueUndoToken = {
    previousItems: [...prev.items],
    previousIndex: prev.currentIndex,
    description: `added to queue — ${track.title}`,
  };
  const copy = [...prev.items, track];
  return {
    next: {
      ...prev,
      items: copy,
      currentIndex: prev.currentIndex < 0 ? 0 : prev.currentIndex,
    },
    undo,
  };
}

export function queuePlayNextAll(
  prev: QueueSnapshot,
  tracks: Track[],
  label: string
): { next: QueueSnapshot; undo: QueueUndoToken } {
  const undo: QueueUndoToken = {
    previousItems: [...prev.items],
    previousIndex: prev.currentIndex,
    description: `queued next — ${label}`,
  };
  if (prev.items.length === 0 || prev.currentIndex < 0) {
    return {
      next: { ...prev, items: [...tracks], currentIndex: tracks.length > 0 ? 0 : -1 },
      undo,
    };
  }
  const copy = [...prev.items];
  copy.splice(prev.currentIndex + 1, 0, ...tracks);
  return { next: { ...prev, items: copy }, undo };
}

export function queueAddAllToEnd(
  prev: QueueSnapshot,
  tracks: Track[],
  label: string
): { next: QueueSnapshot; undo: QueueUndoToken } {
  const undo: QueueUndoToken = {
    previousItems: [...prev.items],
    previousIndex: prev.currentIndex,
    description: `added to queue — ${label}`,
  };
  return {
    next: {
      ...prev,
      items: [...prev.items, ...tracks],
      currentIndex: prev.currentIndex < 0 && tracks.length > 0 ? 0 : prev.currentIndex,
    },
    undo,
  };
}

export function queueRemoveAt(
  prev: QueueSnapshot,
  index: number
): { next: QueueSnapshot; undo: QueueUndoToken } | null {
  if (index < 0 || index >= prev.items.length) return null;
  const removed = prev.items[index];
  const undo: QueueUndoToken = {
    previousItems: [...prev.items],
    previousIndex: prev.currentIndex,
    description: `removed — ${removed.title}`,
  };
  const copy = [...prev.items];
  copy.splice(index, 1);
  let nextIdx = prev.currentIndex;
  if (copy.length === 0) nextIdx = -1;
  else if (index < prev.currentIndex) nextIdx = prev.currentIndex - 1;
  else if (index === prev.currentIndex) nextIdx = Math.min(prev.currentIndex, copy.length - 1);
  return { next: { ...prev, items: copy, currentIndex: nextIdx }, undo };
}

export function queueClearUpcoming(
  prev: QueueSnapshot
): { next: QueueSnapshot; undo: QueueUndoToken } {
  const undo: QueueUndoToken = {
    previousItems: [...prev.items],
    previousIndex: prev.currentIndex,
    description: 'cleared upcoming queue',
  };
  if (prev.currentIndex < 0 || prev.items.length === 0) {
    return { next: prev, undo };
  }
  return {
    next: {
      ...prev,
      items: prev.items.slice(0, prev.currentIndex + 1),
    },
    undo,
  };
}

export function queueMoveItem(prev: QueueSnapshot, fromIndex: number, toIndex: number): QueueSnapshot {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= prev.items.length ||
    toIndex >= prev.items.length ||
    fromIndex === toIndex
  ) {
    return prev;
  }
  const copy = [...prev.items];
  const [item] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, item);

  let nextIdx = prev.currentIndex;
  if (prev.currentIndex === fromIndex) {
    nextIdx = toIndex;
  } else if (fromIndex < prev.currentIndex && toIndex >= prev.currentIndex) {
    nextIdx = prev.currentIndex - 1;
  } else if (fromIndex > prev.currentIndex && toIndex <= prev.currentIndex) {
    nextIdx = prev.currentIndex + 1;
  }

  return { ...prev, items: copy, currentIndex: nextIdx };
}

export function toggleQueueShuffle(
  prev: QueueSnapshot,
  mode: ShuffleMode,
  playCounts: Record<string, number>,
  unshuffledSeed: Track[]
): { next: QueueSnapshot; newSeed: Track[] } {
  if (!prev.shuffleEnabled) {
    const seed = [...prev.items];
    const shuffled = shuffleTracks(
      prev.items,
      prev.currentIndex >= 0 ? prev.currentIndex : null,
      mode,
      playCounts
    );
    return {
      next: {
        ...prev,
        items: shuffled,
        currentIndex: shuffled.length > 0 ? 0 : -1,
        shuffleEnabled: true,
      },
      newSeed: seed,
    };
  }
  const current = prev.items[prev.currentIndex];
  const restored = unshuffledSeed.length > 0 ? [...unshuffledSeed] : [...prev.items];
  const restoredIdx = current
    ? Math.max(
        0,
        restored.findIndex((t) => t.videoId === current.videoId)
      )
    : 0;
  return {
    next: {
      ...prev,
      items: restored,
      currentIndex: restored.length > 0 ? restoredIdx : -1,
      shuffleEnabled: false,
    },
    newSeed: restored,
  };
}

export function cycleRepeatMode(mode: RepeatMode): RepeatMode {
  if (mode === 'OFF') return 'ALL';
  if (mode === 'ALL') return 'ONE';
  return 'OFF';
}
