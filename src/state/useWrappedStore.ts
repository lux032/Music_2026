import { useCallback, useEffect, useReducer } from 'react';

export type WorldId = 'obi' | 'suminagashi' | 'stage';

export type ChapterId =
  | 'overview'
  | 'rivalry'
  | 'chronicle'
  | 'dual-clock'
  | 'circadian'
  | 'constellation'
  | 'rankings'
  | 'poster';

export interface WrappedAppState {
  world: WorldId;
  chapter: ChapterId;
  /** 0..212 index along the 213-event ビビデバ vs プリマドンナ rivalry timeline (default 211 = 106:106 tie!) */
  rivalryCursor: number;
  includeSameTitle: boolean;
  /** Selected month 1..12 */
  selectedMonth: number;
  /** Selected YYYY-MM-DD day for circadian/soundscape inspection */
  selectedDate: string;
  /** Twin circadian brush hours */
  hourA: number;
  hourB: number;
  /** Selected artist name in the session co-occurrence graph */
  selectedArtist: string;
  /** Selected edge key "source||target" in the graph */
  selectedEdge: string | null;
  /** Directed handoff vs undirected co-occurrence mode */
  graphMode: 'cooccurrence' | 'handoffs';
  /** Web Audio sonification active flag (starts muted until explicit user click) */
  soundEnabled: boolean;
  /** Poster aspect format */
  posterFormat: 'mobile-9-16' | 'print-3-4';
  /** Active slide index inside Edition 06 Stage Story Deck */
  stageSlide: number;
}

export type WrappedAction =
  | { type: 'SET_WORLD'; world: WorldId }
  | { type: 'SET_CHAPTER'; chapter: ChapterId }
  | { type: 'SET_RIVALRY_CURSOR'; cursor: number }
  | { type: 'TOGGLE_SAME_TITLE'; value?: boolean }
  | { type: 'SET_MONTH'; month: number }
  | { type: 'SET_DATE'; date: string }
  | { type: 'SET_HOURS'; hourA: number; hourB: number }
  | { type: 'SET_ARTIST'; artist: string }
  | { type: 'SET_EDGE'; edge: string | null }
  | { type: 'SET_GRAPH_MODE'; mode: 'cooccurrence' | 'handoffs' }
  | { type: 'SET_SOUND'; enabled: boolean }
  | { type: 'SET_POSTER_FORMAT'; format: 'mobile-9-16' | 'print-3-4' }
  | { type: 'SET_STAGE_SLIDE'; slide: number };

const VALID_WORLDS: WorldId[] = ['obi', 'suminagashi', 'stage'];
const VALID_CHAPTERS: ChapterId[] = [
  'overview',
  'rivalry',
  'chronicle',
  'dual-clock',
  'circadian',
  'constellation',
  'rankings',
  'poster',
];

function parseInitialHash(): Partial<WrappedAppState> {
  if (typeof window === 'undefined') return {};
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return {};

  // Support compact v1 sound-card permalink: #v1/d/1125/09-18 or #obi/rivalry?d=2026-11-19
  if (raw.startsWith('v1/d/')) {
    const parts = raw.split('/');
    const mmdd = parts[2] || '1119';
    const hrs = (parts[3] || '09-18').split('-');
    const date = `2026-${mmdd.slice(0, 2)}-${mmdd.slice(2, 4)}`;
    const parsedA = Number(hrs[0]);
    const parsedB = Number(hrs[1]);
    const hourA = Math.max(0, Math.min(23, Number.isFinite(parsedA) && hrs[0] !== '' ? parsedA : 9));
    const hourB = Math.max(0, Math.min(23, Number.isFinite(parsedB) && hrs[1] !== '' ? parsedB : 18));
    const worldParam = parts[4] as WorldId | undefined;
    return {
      world: worldParam && VALID_WORLDS.includes(worldParam) ? worldParam : 'suminagashi',
      chapter: 'circadian',
      selectedDate: date,
      hourA,
      hourB,
    };
  }

  const [pathPart, queryPart] = raw.split('?');
  const segs = pathPart.split('/').filter(Boolean);
  const patch: Partial<WrappedAppState> = {};
  if (segs[0] && VALID_WORLDS.includes(segs[0] as WorldId)) {
    patch.world = segs[0] as WorldId;
  }
  if (segs[1] && VALID_CHAPTERS.includes(segs[1] as ChapterId)) {
    patch.chapter = segs[1] as ChapterId;
  }
  if (queryPart) {
    const sp = new URLSearchParams(queryPart);
    const d = sp.get('d');
    if (d && /^2026-\d{2}-\d{2}$/.test(d)) patch.selectedDate = d;
    const c = sp.get('c');
    if (c !== null && !Number.isNaN(Number(c))) {
      patch.rivalryCursor = Math.max(0, Math.min(212, Number(c)));
    }
    const h = sp.get('h');
    if (h && /^\d{2}-\d{2}$/.test(h)) {
      const [a, b] = h.split('-').map(Number);
      patch.hourA = Math.max(0, Math.min(23, a));
      patch.hourB = Math.max(0, Math.min(23, b));
    }
  }
  return patch;
}

export function buildPermalink(state: WrappedAppState): string {
  const mmdd = state.selectedDate.slice(5).replace('-', '');
  const hhA = String(state.hourA).padStart(2, '0');
  const hhB = String(state.hourB).padStart(2, '0');
  return `#v1/d/${mmdd}/${hhA}-${hhB}/${state.world}`;
}

export const INITIAL_STATE: WrappedAppState = {
  world: 'obi',
  chapter: 'overview',
  rivalryCursor: 211, // Starts at 106:106 tie (2026-12-25 21:38:30); 1 step forward reveals 107:106!
  includeSameTitle: false,
  selectedMonth: 11,
  selectedDate: '2026-11-19',
  hourA: 9,
  hourB: 18,
  selectedArtist: '星街すいせい',
  selectedEdge: '星街すいせい||澤野弘之',
  graphMode: 'cooccurrence',
  soundEnabled: false,
  posterFormat: 'mobile-9-16',
  stageSlide: 0,
};

function reducer(state: WrappedAppState, action: WrappedAction): WrappedAppState {
  switch (action.type) {
    case 'SET_WORLD':
      return { ...state, world: action.world };
    case 'SET_CHAPTER':
      return { ...state, chapter: action.chapter };
    case 'SET_RIVALRY_CURSOR':
      return { ...state, rivalryCursor: Math.max(0, Math.min(212, Math.round(action.cursor))) };
    case 'TOGGLE_SAME_TITLE':
      return { ...state, includeSameTitle: action.value ?? !state.includeSameTitle };
    case 'SET_MONTH':
      return { ...state, selectedMonth: Math.max(1, Math.min(12, action.month)) };
    case 'SET_DATE':
      return { ...state, selectedDate: action.date };
    case 'SET_HOURS':
      return {
        ...state,
        hourA: Math.max(0, Math.min(23, action.hourA)),
        hourB: Math.max(0, Math.min(23, action.hourB)),
      };
    case 'SET_ARTIST':
      return { ...state, selectedArtist: action.artist };
    case 'SET_EDGE':
      return { ...state, selectedEdge: action.edge };
    case 'SET_GRAPH_MODE':
      return { ...state, graphMode: action.mode };
    case 'SET_SOUND':
      return { ...state, soundEnabled: action.enabled };
    case 'SET_POSTER_FORMAT':
      return { ...state, posterFormat: action.format };
    case 'SET_STAGE_SLIDE':
      return { ...state, stageSlide: Math.max(0, Math.min(8, action.slide)) };
    default:
      return state;
  }
}

export function useWrappedStore() {
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE, (base) => ({
    ...base,
    ...parseInitialHash(),
  }));

  useEffect(() => {
    document.documentElement.setAttribute('data-world', state.world);
    const themeColors: Record<WorldId, string> = {
      obi: '#1837A8',
      suminagashi: '#F2F4F7',
      stage: '#0B0E18',
    };
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', themeColors[state.world]);
  }, [state.world]);

  useEffect(() => {
    const nextHash = `#/${state.world}/${state.chapter}`;
    if (window.location.hash !== nextHash && !window.location.hash.startsWith('#v1/')) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [state.world, state.chapter]);

  useEffect(() => {
    const onHash = () => {
      const parsed = parseInitialHash();
      if (parsed.world && parsed.world !== state.world) {
        dispatch({ type: 'SET_WORLD', world: parsed.world });
      }
      if (parsed.chapter && parsed.chapter !== state.chapter) {
        dispatch({ type: 'SET_CHAPTER', chapter: parsed.chapter });
      }
      if (parsed.selectedDate && parsed.selectedDate !== state.selectedDate) {
        dispatch({ type: 'SET_DATE', date: parsed.selectedDate });
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [state.world, state.chapter, state.selectedDate]);

  const setWorld = useCallback((world: WorldId) => {
    dispatch({ type: 'SET_WORLD', world });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setChapter = useCallback((chapter: ChapterId) => {
    dispatch({ type: 'SET_CHAPTER', chapter });
  }, []);

  return { state, dispatch, setWorld, setChapter };
}
