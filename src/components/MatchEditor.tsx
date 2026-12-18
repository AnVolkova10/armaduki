import { useEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { matchPath, useLocation, useNavigate, type Location } from 'react-router-dom';
import { useT, type Dict } from '../i18n';
import useAppStore from '../store/useAppStore';
import type { MatchKind, MatchPlayer, MatchSide, Person } from '../types';
import { matchesLinkSearch } from '../utils/linkHistory';
import {
    addPlayer,
    addPlayers,
    analyzeDraft,
    buildMatch,
    cleanGoalsInput,
    draftOf,
    formatDay,
    hasResult,
    keeperIdOf,
    KINDS,
    localDay,
    missingOf,
    movePlayer,
    newDraft,
    newMatchId,
    notedPlayers,
    originOf,
    playersOn,
    otherSide,
    removePlayer,
    scorerGap,
    setBench,
    setCounter,
    setOwnGoals,
    SIDES,
    sidesOf,
    squadOf,
    startersOn,
    teamsLookupOf,
    type Counter as CounterName,
    type KeeperChoice,
    type MatchDraft,
    type MissingPart,
} from '../utils/matches';
import { ActionButton } from './ActionButton';
import { DropdownMenuSelect } from './DropdownMenuSelect';
import { Icon } from './Icon';
import { SheetLoader } from './SheetLoader';
import { SideTag } from './SideNames';
import { SideNamesContext, sideLooksOf, type SideNames } from './sideNamesContext';
import { Analysis, RulesBlock, Summary, TeamText } from './TeamResult';
import './MatchEditor.css';

/** What the router carries when a match opens over another screen (Sprint 9). */
export interface MatchRouteState {
    /** The screen underneath: the players (from «Log Match») or the list of matches. */
    background?: Location;
    /** Started from the teams on screen, which it takes as they are. */
    fromResult?: boolean;
}

const COLOR: Record<MatchSide, 'red' | 'black'> = { 1: 'red', 2: 'black' };
const ROLE_ORDER: Record<string, number> = { GK: 0, FLEX: 1, DEF: 2, MID: 3, ATT: 4 };
const SEARCH_LIMIT = 6;
/** Players in a match, as in the list's counter. */
const MATCH_SIZE = 10;
const ROTATE = 'rotate';

/** By position, like the teams in the result; the order of arrival within each. */
function byPosition(players: MatchPlayer[]): MatchPlayer[] {
    return [...players].sort((a, b) => (ROLE_ORDER[a.snapshot.role] ?? 9) - (ROLE_ORDER[b.snapshot.role] ?? 9));
}

/**
 * Opens a match over the screen underneath when the URL is /matches/<id> (or /matches/new). Back,
 * Cancel and Save all return to that screen; a match opened straight from a link goes to the list.
 */
export function MatchEditorHost() {
    const location = useLocation();
    const navigate = useNavigate();
    const access = useAppStore((state) => state.access);
    const route = matchPath('/matches/:matchId', location.pathname);
    if (!route || access === 'locked') return null;

    const state = (location.state ?? null) as MatchRouteState | null;
    const close = () => {
        if (state?.background) navigate(-1);
        else navigate('/matches', { replace: true });
    };
    // Its players were just picked (1/12): to the players, with the picks on top. Opened over the
    // players, back is enough; from the matches, the players take the match's place in the history.
    const toPlayers = () => {
        if (state?.background?.pathname === '/') navigate(-1);
        else navigate('/', { replace: true, state: { picksFirst: true } });
    };

    return (
        <MatchEditorLoader
            key={location.key}
            matchId={route.params.matchId ?? 'new'}
            fromResult={Boolean(state?.fromResult)}
            onClose={close}
            onPicked={toPlayers}
        />
    );
}

/**
 * The modal frame, also for the moments before a match can be shown. On a computer it keeps one
 * size, loading or full, so it never grows or shrinks while the match fills up; only a message
 * (a match that is gone, no connection) gets a frame as short as it is.
 */
function MatchModal({
    title,
    caption,
    message = false,
    onClose,
    children,
}: {
    title: string;
    /** Where the teams came from, under the title. An empty one keeps its line, so the header
     *  does not grow when the first player comes in. */
    caption?: string;
    message?: boolean;
    onClose: () => void;
    children: ReactNode;
}) {
    const t = useT();
    const pointerDownOnOverlayRef = useRef(false);

    // Escape closes, like the player form. A search with text takes it first (see the editor).
    useEffect(() => {
        const handleKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    return (
        <div
            className="modal-overlay"
            onPointerDown={(event) => {
                pointerDownOnOverlayRef.current = event.target === event.currentTarget;
            }}
            onClick={(event) => {
                const startedOnOverlay = pointerDownOnOverlayRef.current;
                pointerDownOnOverlayRef.current = false;
                if (startedOnOverlay && event.target === event.currentTarget) onClose();
            }}
        >
            <div className={`modal modal--match${message ? ' modal--message' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
                <div className="match-form">
                    <header className="modal-top">
                        <div className="match-top-text">
                            <h3 className="modal-title">{title}</h3>
                            {caption !== undefined && <span className="match-origin">{caption}</span>}
                        </div>
                        <button type="button" className="modal-close" onClick={onClose} aria-label={t.common.close}>
                            <Icon name="x" size={18} />
                        </button>
                    </header>
                    {children}
                </div>
            </div>
        </div>
    );
}

function MatchMessage({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
    const t = useT();
    return (
        <MatchModal title={title} message onClose={onClose}>
            <div className="match-body match-body--message">{children}</div>
            <footer className="form-actions">
                <ActionButton type="button" variant="neutral" onClick={onClose}>
                    {t.common.close}
                </ActionButton>
            </footer>
        </MatchModal>
    );
}

/** Waits for what the match needs: the players, the backend's word that it saves matches, and the match. */
function MatchEditorLoader({
    matchId,
    fromResult,
    onClose,
    onPicked,
}: {
    matchId: string;
    fromResult: boolean;
    onClose: () => void;
    onPicked: () => void;
}) {
    const t = useT();
    const isFresh = useAppStore((state) => state.isFresh);
    const peopleStatus = useAppStore((state) => state.peopleStatus);
    const isReading = useAppStore((state) => state.isReading);
    const matchesSupported = useAppStore((state) => state.matchesSupported);
    const matches = useAppStore((state) => state.matches);
    const matchesStatus = useAppStore((state) => state.matchesStatus);
    const matchesError = useAppStore((state) => state.matchesError);
    const fetchMatches = useAppStore((state) => state.fetchMatches);
    const fetchPeople = useAppStore((state) => state.fetchPeople);
    const isNew = matchId === 'new';

    // A new match takes the teams on screen when it opened, and today's date; they never change under her.
    const [fresh] = useState<MatchDraft>(() => {
        const date = localDay();
        const primary = fromResult ? useAppStore.getState().generatedTeams?.primary : undefined;
        return newDraft({
            matchId: newMatchId(date),
            createdAt: new Date().toISOString(),
            date,
            fromApp: primary
                ? { team1: primary.team1.players, team2: primary.team2.players, stage: primary.stage }
                : undefined,
        });
    });

    const ready = isFresh && matchesSupported;
    useEffect(() => {
        if (ready && !isNew && matchesStatus === 'idle') void fetchMatches();
    }, [ready, isNew, matchesStatus, fetchMatches]);

    const title = isNew ? t.matches.newTitle : t.matches.title;
    if (!isFresh) {
        return peopleStatus === 'error' || (!isReading && peopleStatus === 'loaded') ? (
            <MatchMessage title={title} onClose={onClose}>
                <p>{t.matches.waits}</p>
                <ActionButton type="button" variant="neutral" onClick={() => void fetchPeople()}>
                    {t.common.retry}
                </ActionButton>
            </MatchMessage>
        ) : (
            <MatchModal title={title} caption="" onClose={onClose}>
                <div className="match-body match-body--message">
                    <SheetLoader label={t.page.loading} />
                </div>
            </MatchModal>
        );
    }
    if (!matchesSupported) {
        return (
            <MatchMessage title={title} onClose={onClose}>
                <p>{t.matches.unsupported}</p>
            </MatchMessage>
        );
    }
    if (isNew) return <MatchEditor initialDraft={fresh} isNew fromResult={fromResult} onClose={onClose} />;

    if (matchesStatus === 'error') {
        return (
            <MatchMessage title={title} onClose={onClose}>
                <p>{matchesError}</p>
                <ActionButton type="button" variant="neutral" onClick={() => void fetchMatches()}>
                    {t.common.retry}
                </ActionButton>
            </MatchMessage>
        );
    }
    if (matchesStatus !== 'loaded' || !matches) {
        return (
            <MatchModal title={title} caption="" onClose={onClose}>
                <div className="match-body match-body--message">
                    <SheetLoader label={t.matches.opening} />
                </div>
            </MatchModal>
        );
    }
    const match = matches.find((candidate) => candidate.matchId === matchId);
    if (!match) {
        return (
            <MatchMessage title={title} onClose={onClose}>
                <p>{t.matches.notFound}</p>
            </MatchMessage>
        );
    }
    return <MatchEditor initialDraft={draftOf(match)} isNew={false} fromResult={false} onClose={onClose} onPicked={onPicked} />;
}

function Avatar({ person, nickname }: { person: Person | undefined; nickname: string }) {
    return person?.avatar && person.avatar.trim() !== '' ? (
        <img className="team-player-avatar match-player-avatar" src={person.avatar} alt="" />
    ) : (
        <span className="team-player-avatar team-player-avatar--empty match-player-avatar" aria-hidden="true">
            {(Array.from(nickname)[0] ?? '?').toUpperCase()}
        </span>
    );
}

/**
 * − n +, for one count of one player, as one pill. Its name is in the side's column header, so the
 * pill only says it to screen readers. Each tap is one step on the count as it is then.
 */
function Counter({
    name,
    what,
    value,
    nickname,
    onStep,
    t,
}: {
    name: CounterName;
    what: string;
    value: number;
    nickname: string;
    onStep: (step: 1 | -1) => void;
    t: Dict;
}) {
    return (
        <span className="counter" role="group" aria-label={`${what}: ${nickname}`} data-counter={name}>
            <button
                type="button"
                className="counter-btn"
                aria-label={t.matches.less(what, nickname)}
                disabled={value === 0}
                onClick={() => onStep(-1)}
            >
                <Icon name="minus" size={14} />
            </button>
            <span className="counter-value">{value}</span>
            <button type="button" className="counter-btn" aria-label={t.matches.more(what, nickname)} onClick={() => onStep(1)}>
                <Icon name="plus" size={14} />
            </button>
        </span>
    );
}

/** How long a press takes back the last positive or negative. */
const HOLD_MS = 500;

/**
 * Positives and negatives (Ángela, 17/12): one pill of its colour with its count, «+2» green or
 * «−1» red. A tap adds one; holding it (a right click on a computer, Delete with the keyboard) takes
 * one back. Until then they were − n + like the goals, and a «+» to add a negative read wrong.
 */
function Tally({
    kind,
    value,
    nickname,
    onAdd,
    onRemove,
    t,
}: {
    kind: 'positives' | 'negatives';
    value: number;
    nickname: string;
    onAdd: () => void;
    onRemove: () => void;
    t: Dict;
}) {
    const timer = useRef<number | null>(null);
    // This press already took one back: the click that ends it must not add one again. A phone's
    // long press may bring both the hold and its menu, in either order; only the first one counts.
    const tookOne = useRef(false);
    const cancel = () => {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
    };
    const takeBack = () => {
        tookOne.current = true;
        if (value > 0) onRemove();
    };
    return (
        <button
            type="button"
            className={`tally tally--${kind}${value === 0 ? ' is-zero' : ''}`}
            data-counter={kind === 'positives' ? 'positives' : 'errors'}
            aria-label={t.matches.tally(kind, nickname, value)}
            title={t.matches.tallyHint}
            onPointerDown={(event) => {
                tookOne.current = false;
                cancel();
                if (event.button !== 0) return;
                timer.current = window.setTimeout(() => {
                    timer.current = null;
                    takeBack();
                }, HOLD_MS);
            }}
            onPointerUp={cancel}
            onPointerLeave={cancel}
            onPointerCancel={cancel}
            onClick={(event) => {
                const afterHold = tookOne.current;
                tookOne.current = false;
                // Enter or Space (a click with no detail) always adds.
                if (afterHold && event.detail !== 0) return;
                onAdd();
            }}
            onContextMenu={(event) => {
                // A right click, or a phone's long press: it takes one back, once per press.
                event.preventDefault();
                cancel();
                if (!tookOne.current) takeBack();
            }}
            onKeyDown={(event) => {
                if (event.key === 'Delete' || event.key === 'Backspace') {
                    event.preventDefault();
                    if (value > 0) onRemove();
                }
            }}
        >
            {kind === 'positives' ? '+' : '−'}
            {value > 0 ? value : ''}
        </button>
    );
}

/**
 * A match being built or changed by hand: its kind (1/12), the day, the group and the result; the
 * sides, with who keeps goal, who was on the bench, and each one's counts once there is a result;
 * and how even the starters are. No place: the group's name already says the day, the time and
 * where (Ángela, 27/11). An old match keeps the place it had, unseen.
 *
 * A mix is ROJO against NEGRO. A friendly is a team of the Teams tab against another, and each
 * one can bring its squad. A tournament is our team against a rival that is only a name: only our
 * side is noted, and it is not measured. With a backend from before 1/12 there are no kinds and no
 * bench: every match is a mix.
 */
function MatchEditor({
    initialDraft,
    isNew,
    fromResult,
    onClose,
    onPicked,
}: {
    initialDraft: MatchDraft;
    isNew: boolean;
    fromResult: boolean;
    onClose: () => void;
    /** A saved match can pick its players in the list (1/12); this goes there afterwards. */
    onPicked?: () => void;
}) {
    const t = useT();
    const people = useAppStore((state) => state.people);
    const groupsCatalog = useAppStore((state) => state.groupsCatalog);
    const teamsCatalog = useAppStore((state) => state.teamsCatalog);
    const privacyMode = useAppStore((state) => state.privacyMode);
    const matchPositives = useAppStore((state) => state.matchPositives);
    const matchKinds = useAppStore((state) => state.matchKinds);
    const matchOwnGoals = useAppStore((state) => state.matchOwnGoals);
    const saveMatch = useAppStore((state) => state.saveMatch);
    const selectPlayers = useAppStore((state) => state.selectPlayers);
    const showPickNotice = useAppStore((state) => state.showPickNotice);
    const [draft, setDraft] = useState<MatchDraft>(initialDraft);
    const [query, setQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [showAnalysis, setShowAnalysis] = useState(false);
    // The side whose «Own goal?» is open: who of the other side scored it (18/12).
    const [ownGoalSide, setOwnGoalSide] = useState<MatchSide | null>(null);
    const ownGoalFirstRef = useRef<HTMLButtonElement | null>(null);
    const searchRef = useRef<HTMLInputElement | null>(null);
    const addRef = useRef<HTMLDivElement | null>(null);

    // The results float over the sides. A press anywhere else closes them and keeps the text. On the
    // press, not on focus: Safari does not focus a button it taps, so a focus test would close the
    // results before ROJO or NEGRO got the tap.
    useEffect(() => {
        if (!searchOpen) return;
        const handlePointerDown = (event: PointerEvent) => {
            if (!addRef.current?.contains(event.target as Node)) setSearchOpen(false);
        };
        document.addEventListener('pointerdown', handlePointerDown);
        return () => document.removeEventListener('pointerdown', handlePointerDown);
    }, [searchOpen]);

    const peopleById = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
    const groups = useMemo(() => groupsCatalog ?? [], [groupsCatalog]);
    const teamsById = useMemo(() => new Map(teamsCatalog.map((team) => [team.teamId, team])), [teamsCatalog]);
    // The teams to pick, by name, each once.
    const teamChoices = useMemo(
        () =>
            [...teamsById.values()]
                .filter((team) => team.teamId)
                .sort((a, b) => (a.name || a.teamId).localeCompare(b.name || b.teamId, undefined, { sensitivity: 'base' })),
        [teamsById],
    );
    const { kind } = draft;
    const shownSides = sidesOf(kind);
    // What the save keeps: in a tournament, whoever is still on the other side stays out, hidden.
    const noted = notedPlayers(draft);
    const hiddenCount = draft.players.length - noted.length;
    // Who knows whom from a team counts with today's teams (Sprint 11), as in the app's result.
    const teamsOf = useMemo(() => teamsLookupOf(people), [people]);
    const analysis = useMemo(() => analyzeDraft(draft.players, draft.kind, teamsOf), [draft.players, draft.kind, teamsOf]);
    // The sides' tags and names. The rival is «Rival» here, by the score: its name, as it is typed,
    // would widen the result and move the rest.
    const looks = sideLooksOf({ ...draft, rival: '' }, teamsById, t);
    const sideNames: SideNames = { T1: looks[1], T2: looks[2] };
    const sides: Record<MatchSide, MatchPlayer[]> = { 1: playersOn(noted, 1), 2: playersOn(noted, 2) };
    const keeperIds: Record<MatchSide, string> = {
        1: keeperIdOf(draft.keepers[1], sides[1]),
        2: keeperIdOf(draft.keepers[2], sides[2]),
    };
    const resultTyped = hasResult(draft);
    // The same columns on both sides (Ángela, 30/11): goals, and positive and negative points at her
    // judgement. Those two are private: privacy mode hides them, and a save keeps them as they
    // were. With a backend from before 30/11 there are no positives to keep. Goals let in are not
    // asked: a fixed keeper gets the other side's goals on save, for the keepers' stats.
    const countColumns: CounterName[] = privacyMode ? ['goals'] : matchPositives ? ['goals', 'positives', 'errors'] : ['goals', 'errors'];
    const countLabel: Record<CounterName, string> = {
        goals: t.matches.goals,
        positives: t.matches.positives,
        errors: t.matches.negatives,
        conceded: '',
    };
    const countHint: Partial<Record<CounterName, string>> = { positives: t.matches.positivesHint, errors: t.matches.negativesHint };
    // Where the teams came from only means something in a mix: a friendly's are the teams.
    const origin = kind === 'mix' && noted.length > 0 ? t.matches.origin[originOf(draft).origin] : undefined;
    const missingText: Record<MissingPart, string> = {
        teams: t.matches.needsTeams,
        sameTeam: t.matches.needsOtherTeam,
        ourTeam: t.matches.needsOurTeam,
        rival: t.matches.needsRival,
        players: t.matches.needsPlayers,
        ourPlayers: t.matches.needsOurPlayers,
        date: t.matches.needsDate,
    };
    const missingPart = missingOf(draft);
    const missing = missingPart ? missingText[missingPart] : null;

    // Search: nickname or name, without accents; whoever is not in the match yet, the active ones first.
    const inMatch = new Set(noted.map((player) => player.playerId));
    const found = query.trim() ? people.filter((person) => matchesLinkSearch(person, query)) : [];
    const results = found
        .filter((person) => !inMatch.has(person.id))
        .sort((a, b) => Number(a.active === false) - Number(b.active === false) || a.nickname.localeCompare(b.nickname))
        .slice(0, SEARCH_LIMIT);
    const showResults = searchOpen && query.trim() !== '';

    const teamOf = (side: MatchSide) => (kind === 'mix' ? '' : side === 1 ? draft.team1TeamId : kind === 'friendly' ? draft.team2TeamId : '');
    const setGroup = (groupId: string) => setDraft((current) => ({ ...current, groupId }));
    const setKind = (value: MatchKind) => setDraft((current) => ({ ...current, kind: value }));
    const setTeam = (side: MatchSide, teamId: string) =>
        setDraft((current) => (side === 1 ? { ...current, team1TeamId: teamId } : { ...current, team2TeamId: teamId }));
    const setKeeper = (side: MatchSide, value: string) =>
        setDraft((current) => {
            const choice: KeeperChoice = value === ROTATE ? { kind: 'rotate' } : { kind: 'player', playerId: value };
            return { ...current, keepers: { ...current.keepers, [side]: choice } };
        });
    // On the count as it is when the tap lands, so quick taps all count.
    const step = (playerId: string, counter: CounterName, delta: 1 | -1) =>
        setDraft((current) => {
            const player = current.players.find((candidate) => candidate.playerId === playerId);
            return player ? setCounter(current, playerId, counter, player[counter] + delta) : current;
        });
    // An own goal (18/12), on the count as it is when the tap lands too.
    const stepOwnGoal = (playerId: string, delta: 1 | -1) =>
        setDraft((current) => {
            const player = current.players.find((candidate) => candidate.playerId === playerId);
            return player ? setOwnGoals(current, playerId, player.ownGoals + delta) : current;
        });
    // «Own goal?» only while a side's result has goals with no name, and only in a mix or a friendly:
    // the other side's players are the ones who could have scored it, and a tournament's rival is
    // only a name. With a backend from before 18/12 there is nowhere to keep it.
    const canAskOwnGoal = (side: MatchSide) => {
        const gap = scorerGap(draft, side);
        return matchOwnGoals && kind !== 'tournament' && gap !== null && gap.named < gap.total && sides[otherSide(side)].length > 0;
    };
    // It closes for good when its side stops asking (the goal got a name with «+», the result or the
    // kind changed), so it never opens again by itself nor takes the focus from the result.
    if (ownGoalSide !== null && !canAskOwnGoal(ownGoalSide)) setOwnGoalSide(null);
    const openOwnGoalSide = ownGoalSide !== null && canAskOwnGoal(ownGoalSide) ? ownGoalSide : null;
    useEffect(() => {
        if (openOwnGoalSide !== null) ownGoalFirstRef.current?.focus();
    }, [openOwnGoalSide]);
    // The same: on where they are when the tap lands.
    const toggleBench = (playerId: string) =>
        setDraft((current) => {
            const player = current.players.find((candidate) => candidate.playerId === playerId);
            return player ? setBench(current, playerId, !player.bench) : current;
        });
    const add = (person: Person, side: MatchSide) => {
        setDraft((current) => addPlayer(current, person, side));
        setQuery('');
        searchRef.current?.focus();
    };
    // Enter in the search does nothing. Escape, in the search or on a result's button, clears the
    // search before it closes the match, and leaves the cursor in the search.
    const handleSearchKey = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Enter' && event.target === searchRef.current) event.preventDefault();
        if (event.key === 'Escape' && query) {
            event.stopPropagation();
            event.nativeEvent.stopImmediatePropagation();
            setQuery('');
            searchRef.current?.focus();
        }
    };
    // Tab out of the search, to something outside it, closes the results too.
    const handleSearchBlur = (event: FocusEvent<HTMLDivElement>) => {
        const next = event.relatedTarget as Node | null;
        if (next && !event.currentTarget.contains(next)) setSearchOpen(false);
    };
    // Picks this match's players in the list, instead of what was picked (Ángela, 1/12), to build
    // teams with them again. Who left the list or is inactive cannot be picked, nor more than 10:
    // a notice says who stayed out.
    const handlePick = () => {
        const picked: string[] = [];
        const left: string[] = [];
        for (const player of [...sides[1], ...sides[2]]) {
            const person = peopleById.get(player.playerId);
            if (!person) left.push(t.matches.leftGone(player.nickname));
            else if (person.active === false) left.push(t.matches.leftInactive(person.nickname));
            else if (picked.length >= MATCH_SIZE) left.push(t.matches.leftFull(person.nickname));
            else picked.push(person.id);
        }
        selectPlayers(picked);
        showPickNotice(left.length > 0 ? t.matches.leftOut(left) : null);
        onPicked?.();
    };
    const handleSave = () => {
        if (missing) return;
        void saveMatch(buildMatch(draft, new Date(), teamsOf), { fromResult: isNew && fromResult });
        onClose();
    };

    // A team of the Teams tab for a side. In a friendly, the other side's team is not offered.
    const teamPicker = (side: MatchSide) => {
        const value = side === 1 ? draft.team1TeamId : draft.team2TeamId;
        const other = kind === 'friendly' ? (side === 1 ? draft.team2TeamId : draft.team1TeamId) : '';
        return (
            <DropdownMenuSelect
                value={value}
                options={[
                    { label: t.matches.pickTeam, value: '' },
                    ...teamChoices
                        .filter((team) => team.teamId === value || team.teamId !== other)
                        .map((team) => ({
                            label: team.name || team.teamId,
                            value: team.teamId,
                            colors: [
                                team.color1 || 'var(--team-default-1)',
                                team.color2 || team.color1 || 'var(--team-default-2)',
                            ] as const,
                        })),
                ]}
                onChange={(teamId) => setTeam(side, teamId)}
                ariaLabel={kind === 'tournament' ? t.matches.ourTeam : t.matches.teamPick(side)}
                className="match-team-select"
            />
        );
    };

    const title = isNew ? t.matches.newTitle : formatDay(draft.date, t.matches.weekdays);
    const benchCount = noted.filter((player) => player.bench).length;

    return (
        <MatchModal title={title} caption={origin ?? ''} onClose={onClose}>
            <SideNamesContext.Provider value={sideNames}>
                <div className="match-body">
                    {matchKinds && (
                        <div className="match-field match-kind">
                            <span className="form-label" id="match-kind-label">
                                {t.matches.kind}
                            </span>
                            <div className="match-kinds" role="radiogroup" aria-labelledby="match-kind-label">
                                {KINDS.map((value) => (
                                    <button
                                        key={value}
                                        type="button"
                                        role="radio"
                                        aria-checked={kind === value}
                                        className={`match-kind-btn ${kind === value ? 'active' : ''}`}
                                        onClick={() => setKind(value)}
                                    >
                                        {t.matches.kinds[value]}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* A friendly: which team against which. A tournament: ours against whom, and
                        which tournament. */}
                    {kind !== 'mix' && (
                        <div className={`match-setup match-setup--${kind}`}>
                            <div className="match-field">
                                <span className="form-label">{t.matches.teams}</span>
                                <div className="match-versus">
                                    {teamPicker(1)}
                                    <span className="match-versus-word" aria-hidden="true">
                                        {t.matches.versus}
                                    </span>
                                    {kind === 'friendly' ? (
                                        teamPicker(2)
                                    ) : (
                                        <input
                                            type="text"
                                            className="match-input match-rival"
                                            autoComplete="off"
                                            maxLength={60}
                                            aria-label={t.matches.rival}
                                            placeholder={t.matches.rivalPlaceholder}
                                            value={draft.rival}
                                            onChange={(event) => {
                                                const rival = event.target.value;
                                                setDraft((current) => ({ ...current, rival }));
                                            }}
                                        />
                                    )}
                                </div>
                            </div>
                            {kind === 'tournament' && (
                                <label className="match-field">
                                    <span className="form-label">{t.matches.tournamentName}</span>
                                    <input
                                        type="text"
                                        className="match-input match-tournament"
                                        autoComplete="off"
                                        maxLength={60}
                                        placeholder={t.matches.tournamentPlaceholder}
                                        value={draft.tournament}
                                        onChange={(event) => {
                                            const tournament = event.target.value;
                                            setDraft((current) => ({ ...current, tournament }));
                                        }}
                                    />
                                </label>
                            )}
                        </div>
                    )}

                    <div className="match-details">
                        <label className="match-field">
                            <span className="form-label">{t.matches.date}</span>
                            <input
                                type="date"
                                className="match-input match-date"
                                value={draft.date}
                                onChange={(event) => {
                                    const date = event.target.value;
                                    setDraft((current) => ({ ...current, date }));
                                }}
                            />
                        </label>
                        <div className="match-field">
                            <span className="form-label">{t.matches.group}</span>
                            <DropdownMenuSelect
                                value={draft.groupId}
                                options={[
                                    { label: t.matches.noGroup, value: '' },
                                    ...groups.map((group) => ({ label: group.name, value: group.groupId })),
                                ]}
                                onChange={setGroup}
                                ariaLabel={t.matches.group}
                                className="match-group-select"
                            />
                        </div>
                        <div className="match-result">
                            <span className="form-label">{t.matches.result}</span>
                            <div className={`match-score${kind === 'mix' ? '' : ' match-score--teams'}`}>
                                {SIDES.map((side) => (
                                    <span key={side} className={`match-score-side match-score-side--${COLOR[side]}`}>
                                        <SideTag look={looks[side]} color={COLOR[side]} />
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            autoComplete="off"
                                            className="match-score-input"
                                            aria-label={t.matches.goalsOf(looks[side].name)}
                                            placeholder="–"
                                            value={side === 1 ? draft.team1Goals : draft.team2Goals}
                                            onChange={(event) => {
                                                const goals = cleanGoalsInput(event.target.value);
                                                setDraft((current) =>
                                                    side === 1 ? { ...current, team1Goals: goals } : { ...current, team2Goals: goals },
                                                );
                                            }}
                                        />
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="match-add" ref={addRef} onKeyDown={handleSearchKey} onBlur={handleSearchBlur}>
                        <label className="form-label" htmlFor="match-search">
                            {t.matches.addPlayers}
                        </label>
                        <div className="match-search">
                            <Icon name="search" size={16} />
                            <input
                                id="match-search"
                                ref={searchRef}
                                type="text"
                                className="match-input match-search-input"
                                autoComplete="off"
                                placeholder={t.matches.search}
                                value={query}
                                onChange={(event) => {
                                    setQuery(event.target.value);
                                    setSearchOpen(true);
                                }}
                                onFocus={() => setSearchOpen(true)}
                                onClick={() => setSearchOpen(true)}
                            />
                        </div>
                        {/* Over the sides, like a menu: the match keeps its size while she searches. */}
                        {showResults && (
                            <div className="match-search-pop">
                                {results.length > 0 ? (
                                    <ul className="match-search-results">
                                        {results.map((person) => (
                                            <li key={person.id} className={`match-search-result ${person.active === false ? 'is-inactive' : ''}`}>
                                                <span className="match-search-name">
                                                    {person.nickname}
                                                    {person.name && <small>{person.name}</small>}
                                                </span>
                                                <span className={`role ${person.role.toLowerCase()}`}>{person.role}</span>
                                                {shownSides.map((side) => {
                                                    const look = looks[side];
                                                    return (
                                                        <button
                                                            key={side}
                                                            type="button"
                                                            className={`match-add-btn ${look.style ? 'match-add-btn--team' : `match-add-btn--${COLOR[side]}`}`}
                                                            style={look.style}
                                                            title={look.style ? look.name : undefined}
                                                            aria-label={`${t.matches.addTo(look.name)}: ${person.nickname}`}
                                                            onClick={() => add(person, side)}
                                                        >
                                                            <span className="match-add-name">{look.name}</span>
                                                        </button>
                                                    );
                                                })}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="match-search-empty">{found.length > 0 ? t.matches.allIn : t.matches.noOneFound}</p>
                                )}
                            </div>
                        )}
                    </div>

                    <div className={`match-teams${kind === 'tournament' ? ' match-teams--tournament' : ''}`}>
                        {shownSides.map((side) => {
                            const sidePlayers = byPosition(sides[side]);
                            const keeperId = keeperIds[side];
                            const gap = scorerGap(draft, side);
                            // Up and down from the bench (1/12): only when a side has more than five, or
                            // someone is already down, so a 5 against 5 keeps its rows as they were.
                            const benchable = matchKinds && (sidePlayers.length > 5 || sidePlayers.some((player) => player.bench));
                            const teamId = teamOf(side);
                            const squadLeft = teamId ? squadOf(people, teamId).filter((person) => !inMatch.has(person.id)).length : 0;
                            return (
                                <section
                                    key={side}
                                    className={`match-team match-team--${COLOR[side]}`}
                                    aria-label={looks[side].name}
                                    style={{ '--count-cols': countColumns.length } as CSSProperties}
                                >
                                    <header className="match-team-head">
                                        <SideTag look={looks[side]} color={COLOR[side]} />
                                        {sidePlayers.length > 0 && (
                                            <DropdownMenuSelect
                                                value={keeperId || ROTATE}
                                                options={[
                                                    { label: t.matches.rotate, value: ROTATE },
                                                    ...sidePlayers.map((player) => ({ label: player.nickname, value: player.playerId })),
                                                ]}
                                                onChange={(value) => setKeeper(side, value)}
                                                ariaLabel={`${t.matches.keeper}: ${looks[side].name}`}
                                                caption={t.matches.keeper}
                                                className="match-keeper"
                                            />
                                        )}
                                    </header>
                                    {/* With a result, the names of the counts once, over their columns, like a scoresheet.
                                        On a computer, hovering a name shows what it counts. */}
                                    {resultTyped && sidePlayers.length > 0 && (
                                        <div className="match-counts-head" aria-hidden="true">
                                            {countColumns.map((name) => (
                                                <span key={name} title={countHint[name]}>
                                                    {countLabel[name]}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                    {sidePlayers.length === 0 ? (
                                        <p className="match-team-empty">{t.matches.nobodyYet}</p>
                                    ) : (
                                        <ul className="match-team-players">
                                            {sidePlayers.map((player) => {
                                                const { role, secondaryRole, rating } = player.snapshot;
                                                const inGoal = keeperId === player.playerId;
                                                const benchLabel = player.bench ? t.matches.toStarters(player.nickname) : t.matches.toBench(player.nickname);
                                                return (
                                                    <li
                                                        key={player.playerId}
                                                        className={`match-player${player.bench ? ' is-bench' : ''}`}
                                                        data-player={player.playerId}
                                                    >
                                                        <div className="match-player-line">
                                                            <Avatar person={peopleById.get(player.playerId)} nickname={player.nickname} />
                                                            <span className="match-player-name">{player.nickname}</span>
                                                            <span className={`role ${role.toLowerCase()}`}>{role}</span>
                                                            {secondaryRole && (
                                                                <span
                                                                    className={`role role--second ${secondaryRole.toLowerCase()}`}
                                                                    title={t.card.secondRole(secondaryRole)}
                                                                    aria-label={t.card.secondRole(secondaryRole)}
                                                                >
                                                                    {secondaryRole}
                                                                </span>
                                                            )}
                                                            {inGoal && <span className="match-player-keeper">{t.matches.keeperTag}</span>}
                                                            {player.bench && <span className="match-player-bench">{t.matches.benchTag}</span>}
                                                            <span className="match-player-end">
                                                                {!privacyMode && <span className="match-player-rating">{rating}</span>}
                                                                {benchable && (
                                                                    <button
                                                                        type="button"
                                                                        className="icon-btn match-player-sub"
                                                                        aria-label={benchLabel}
                                                                        title={benchLabel}
                                                                        onClick={() => toggleBench(player.playerId)}
                                                                    >
                                                                        <Icon name={player.bench ? 'arrowUp' : 'arrowDown'} size={16} />
                                                                    </button>
                                                                )}
                                                                {kind !== 'tournament' && (
                                                                    <button
                                                                        type="button"
                                                                        className="icon-btn match-player-move"
                                                                        aria-label={t.matches.move(player.nickname)}
                                                                        title={t.matches.move(player.nickname)}
                                                                        onClick={() => setDraft((current) => movePlayer(current, player.playerId))}
                                                                    >
                                                                        <Icon name="arrowsBoth" size={16} />
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    className="icon-btn match-player-remove"
                                                                    aria-label={t.matches.remove(player.nickname)}
                                                                    title={t.matches.remove(player.nickname)}
                                                                    onClick={() => setDraft((current) => removePlayer(current, player.playerId))}
                                                                >
                                                                    <Icon name="x" size={16} />
                                                                </button>
                                                            </span>
                                                        </div>
                                                        {/* Their own goals (18/12), on a line of their own so they never squeeze the
                                                            name: a tap takes one back. */}
                                                        {player.ownGoals > 0 && (
                                                            <div className="match-player-extra">
                                                                <button
                                                                    type="button"
                                                                    className="match-player-owngoal"
                                                                    aria-label={t.matches.ownGoalRemove(player.nickname)}
                                                                    title={t.matches.ownGoalRemove(player.nickname)}
                                                                    onClick={() => stepOwnGoal(player.playerId, -1)}
                                                                >
                                                                    {t.matches.ownGoalTag(player.ownGoals)}
                                                                    <Icon name="x" size={11} />
                                                                </button>
                                                            </div>
                                                        )}
                                                        {/* The counts come with the result: before the match there is nothing to count. */}
                                                        {resultTyped && (
                                                            <div className="match-player-counts">
                                                                {countColumns.map((name) =>
                                                                    name === 'positives' || name === 'errors' ? (
                                                                        <Tally
                                                                            key={name}
                                                                            kind={name === 'positives' ? 'positives' : 'negatives'}
                                                                            value={player[name]}
                                                                            nickname={player.nickname}
                                                                            onAdd={() => step(player.playerId, name, 1)}
                                                                            onRemove={() => step(player.playerId, name, -1)}
                                                                            t={t}
                                                                        />
                                                                    ) : (
                                                                        <Counter
                                                                            key={name}
                                                                            name={name}
                                                                            what={countLabel[name]}
                                                                            value={player[name]}
                                                                            nickname={player.nickname}
                                                                            onStep={(delta) => step(player.playerId, name, delta)}
                                                                            t={t}
                                                                        />
                                                                    ),
                                                                )}
                                                            </div>
                                                        )}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                    {/* A team of the Teams tab brings its active players in one tap (1/12). */}
                                    {squadLeft > 0 && (
                                        <button
                                            type="button"
                                            className="match-squad"
                                            onClick={() => setDraft((current) => addPlayers(current, squadOf(people, teamId), side))}
                                        >
                                            <Icon name="plus" size={14} />
                                            {t.matches.squad(squadLeft)}
                                        </button>
                                    )}
                                    {gap && gap.named !== gap.total && (
                                        <p className="match-team-hint">
                                            {t.matches.scorers(gap.named, gap.total)}
                                            {canAskOwnGoal(side) && openOwnGoalSide !== side && (
                                                <>
                                                    {' · '}
                                                    <button type="button" className="match-owngoal-ask" onClick={() => setOwnGoalSide(side)}>
                                                        {t.matches.ownGoalAsk}
                                                    </button>
                                                </>
                                            )}
                                        </p>
                                    )}
                                    {/* Who of the other side scored it against their own (18/12). */}
                                    {openOwnGoalSide === side && (
                                        <div
                                            className="match-owngoal-pick"
                                            role="group"
                                            aria-label={t.matches.ownGoalWho(looks[otherSide(side)].name)}
                                            onKeyDown={(event) => {
                                                // Escape closes this first; the match stays open.
                                                if (event.key !== 'Escape') return;
                                                event.stopPropagation();
                                                event.nativeEvent.stopImmediatePropagation();
                                                setOwnGoalSide(null);
                                            }}
                                        >
                                            <span className="match-owngoal-who">{t.matches.ownGoalWho(looks[otherSide(side)].name)}</span>
                                            {byPosition(sides[otherSide(side)]).map((player, index) => (
                                                <button
                                                    key={player.playerId}
                                                    ref={index === 0 ? ownGoalFirstRef : undefined}
                                                    type="button"
                                                    className="match-owngoal-option"
                                                    aria-label={t.matches.ownGoalPick(player.nickname)}
                                                    onClick={() => {
                                                        stepOwnGoal(player.playerId, 1);
                                                        setOwnGoalSide(null);
                                                    }}
                                                >
                                                    {player.nickname}
                                                </button>
                                            ))}
                                            <button
                                                type="button"
                                                className="icon-btn match-owngoal-cancel"
                                                aria-label={t.common.cancel}
                                                title={t.common.cancel}
                                                onClick={() => setOwnGoalSide(null)}
                                            >
                                                <Icon name="x" size={16} />
                                            </button>
                                        </div>
                                    )}
                                </section>
                            );
                        })}
                        {/* The rival of a tournament: only its name and its goals (1/12). */}
                        {kind === 'tournament' && (
                            <section className="match-team match-team--rival" aria-label={t.matches.rival}>
                                <header className="match-team-head">
                                    <SideTag look={{ name: draft.rival.trim() || t.matches.rival, rival: true }} color="black" />
                                </header>
                                <p className="match-team-empty">{t.matches.rivalNote}</p>
                                {hiddenCount > 0 && <p className="match-team-hint match-hidden">{t.matches.hiddenSide(hiddenCount)}</p>}
                            </section>
                        )}
                    </div>

                    <section className="match-measure">
                        <h4 className="match-section-title">{t.matches.measureTitle}</h4>
                        {kind === 'tournament' ? (
                            <p className="match-measure-note">{t.matches.notMeasured}</p>
                        ) : analysis ? (
                            <>
                                {/* A friendly measures how even its starters are: the links and the hard
                                    rules are for building mixes. */}
                                <Summary
                                    report={analysis.report}
                                    privacyMode={privacyMode}
                                    t={t}
                                    rules={analysis.rules}
                                    balanceOnly={kind === 'friendly'}
                                />
                                {kind !== 'friendly' && <RulesBlock rules={analysis.rules} privacyMode={privacyMode} t={t} />}
                                <button
                                    type="button"
                                    className="result-btn analysis-toggle-btn"
                                    onClick={() => setShowAnalysis((shown) => !shown)}
                                    aria-expanded={showAnalysis}
                                >
                                    {showAnalysis ? t.result.hideAnalysis : t.result.showAnalysis}
                                    <span className={`result-btn-caret ${showAnalysis ? 'is-open' : ''}`}>
                                        <Icon name="chevronDown" size={14} />
                                    </span>
                                </button>
                                {showAnalysis && (
                                    <div className="result-panel">
                                        <Analysis option={analysis} privacyMode={privacyMode} t={t} balanceOnly={kind === 'friendly'} />
                                    </div>
                                )}
                            </>
                        ) : (
                            <p className="match-measure-note">
                                <TeamText
                                    text={
                                        benchCount > 0
                                            ? t.matches.needsFiveStarters(startersOn(noted, 1), startersOn(noted, 2))
                                            : t.matches.needsFive(sides[1].length, sides[2].length)
                                    }
                                    t={t}
                                />
                            </p>
                        )}
                    </section>
                </div>
            </SideNamesContext.Provider>

            <footer className="form-actions match-actions">
                {/* A new match keeps this line, empty once nothing is missing: on the phone it has a row
                    of its own, which would go away as the rival's name is typed. */}
                {(missing || isNew) && <span className="match-missing">{missing}</span>}
                {!isNew && onPicked && !missing && (
                    <ActionButton type="button" variant="neutral" className="match-pick" onClick={handlePick}>
                        {t.matches.pickThem}
                    </ActionButton>
                )}
                <ActionButton type="button" variant="neutral" onClick={onClose}>
                    {t.common.cancel}
                </ActionButton>
                <ActionButton type="button" variant="primary" onClick={handleSave} disabled={Boolean(missing)}>
                    {t.matches.save}
                </ActionButton>
            </footer>
        </MatchModal>
    );
}
