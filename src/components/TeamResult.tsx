import { useContext, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type {
    AnalysisReport,
    Attributes,
    BalanceLabel,
    FallbackReport,
    Favors,
    GeneratedTeams,
    GeneratedTeamOption,
    LinkRef,
    OneWayCost,
    Person,
    RuleStatus,
    TeamCatalog,
    TeamLabel,
    TeamOptionComparison,
} from '../types';
import { useT, type Dict } from '../i18n';
import useAppStore from '../store/useAppStore';
import { calculateTeamPower, FALLBACK_RULE_ORDER, teammatesOn } from '../services/teamGenerator';
import { Icon } from './Icon';
import { NoteTip } from './NoteTip';
import { SideWord } from './SideNames';
import { SideNamesContext, useSideName } from './sideNamesContext';
import './TeamResult.css';

interface TeamResultProps {
    result: GeneratedTeams;
}

const ROLE_PRIORITY: Record<string, number> = { GK: 0, FLEX: 1, DEF: 2, MID: 3, ATT: 4 };

function sortPlayers(players: Person[]): Person[] {
    return [...players].sort((a, b) => (ROLE_PRIORITY[a.role] ?? 99) - (ROLE_PRIORITY[b.role] ?? 99));
}

/** What "Copy Teams" puts on the clipboard: one line of nicknames per team. It leaves the app, so it never changes. */
function buildCopyText(option: GeneratedTeamOption): string {
    const team1Text = sortPlayers(option.team1.players).map((player) => player.nickname).join(' ');
    const team2Text = sortPlayers(option.team2.players).map((player) => player.nickname).join(' ');
    return `${team1Text}\n${team2Text}`;
}

async function copyText(text: string): Promise<boolean> {
    try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard API not available');
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        try {
            const textArea = document.createElement('textarea');
            textArea.value = text;
            textArea.style.position = 'fixed';
            textArea.style.left = '-9999px';
            textArea.style.top = '0';
            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();
            const successful = document.execCommand('copy');
            document.body.removeChild(textArea);
            if (!successful) console.error('Fallback copy failed.');
            return successful;
        } catch (fallbackError) {
            console.error('All copy attempts failed:', fallbackError);
            return false;
        }
    }
}

/**
 * With one decimal when it has one (or up to `digits`, without trailing zeros), and the language's
 * decimal mark (2/12: 34,3 in Spanish).
 */
function formatValue(value: number, mark = '.', digits = 1): string {
    const text = Number.isInteger(value) ? String(value) : String(Number(value.toFixed(digits)));
    return mark === '.' ? text : text.replace('.', mark);
}

/** With its sign, and a real minus. */
function formatSigned(value: number, mark = '.'): string {
    if (value > 0) return `+${formatValue(value, mark)}`;
    if (value < 0) return `−${formatValue(-value, mark)}`;
    return '0';
}

/**
 * The «Score» the app shows: how even the teams are, the number the level is read from (2/12).
 * Rounded down, so it always falls inside its level: 69.6 is «Even», and 70 would read as «Very even».
 */
function levelNumber(report: AnalysisReport): number {
    return Math.floor(report.formula.level);
}

/** A whole number with a real minus. */
function wholeNumber(value: number): string {
    return value < 0 ? `−${-value}` : String(value);
}

/** What a second option more even than the first gives up, in words (2/12). */
function givenUpWords(givesUp: TeamOptionComparison['givesUp'], t: Dict): string[] {
    if (!givesUp) return [];
    return [
        givesUp.wants > 0 ? t.result.givesUp.wants(givesUp.wants) : null,
        givesUp.cover > 0 ? t.result.givesUp.cover(givesUp.cover) : null,
        givesUp.roles ? t.result.givesUp.roles : null,
        givesUp.owner ? t.result.givesUp.owner : null,
    ].filter((item): item is string => item !== null);
}

/** A sentence from the dictionaries, with {T1} and {T2} drawn as the sides' names in their colours. */
export function TeamText({ text, t }: { text: string; t: Dict }) {
    return (
        <>
            {text.split(/(\{T[12]\})/).map((part, index) => {
                if (part !== '{T1}' && part !== '{T2}') return part;
                const label: TeamLabel = part === '{T1}' ? 'T1' : 'T2';
                // ROJO or NEGRO, or a friendly's team (SideNamesContext, 1/12).
                return <SideWord key={index} label={label} t={t} />;
            })}
        </>
    );
}

function Avatar({ player }: { player: Person }) {
    return player.avatar && player.avatar.trim() !== '' ? (
        <img className="team-player-avatar" src={player.avatar} alt="" />
    ) : (
        <span className="team-player-avatar team-player-avatar--empty" aria-hidden="true">
            {(Array.from(player.nickname)[0] ?? '?').toUpperCase()}
        </span>
    );
}

/**
 * Who knows whom from a team on this side (Sprint 11): a dot in the team's colours after the
 * nickname, its second colour as a ring so a black team shows on the black side. It sits inside the
 * name's own room, so a row never gets wider. The analysis says it in words.
 */
function MateDot({ entries, t }: { entries: { team: TeamCatalog | undefined; teamId: string; others: string[] }[]; t: Dict }) {
    const [first] = entries;
    const title = t.result.mateTitle(entries.map((entry) => ({ team: entry.team?.name || entry.teamId, others: entry.others })));
    return (
        <span
            className="mate-dot"
            role="img"
            aria-label={title}
            title={title}
            style={{ '--mate': first.team?.color1 || undefined, '--mate-ring': first.team?.color2 || undefined } as CSSProperties}
        />
    );
}

function TeamPanel({
    label,
    players,
    privacyMode,
    moved,
    t,
}: {
    label: TeamLabel;
    players: Person[];
    privacyMode: boolean;
    /** Nicknames that changed team against the first option (second option only). */
    moved?: ReadonlySet<string>;
    t: Dict;
}) {
    const sorted = sortPlayers(players);
    // Dealt like cards: one to Team 1, one to Team 2, and so on.
    const dealOffset = label === 'T1' ? 0 : 1;
    const teamsCatalog = useAppStore((state) => state.teamsCatalog);
    const nicknameOf = new Map(players.map((player) => [player.id, player.nickname]));
    const { groups } = teammatesOn(players);
    const matesOf = (playerId: string) =>
        groups
            .filter((group) => group.ids.includes(playerId))
            .map((group) => ({
                teamId: group.teamId,
                team: teamsCatalog.find((team) => team.teamId === group.teamId),
                others: group.ids.filter((id) => id !== playerId).map((id) => nicknameOf.get(id) ?? id),
            }));

    return (
        <div className={`team-box team-box--${label === 'T1' ? 'red' : 'black'}`}>
            <div className="team-header">
                <span className={`team-name team-tag team-tag--${label === 'T1' ? 'red' : 'black'}`}>{t.common.team(label)}</span>
                {!privacyMode && (
                    <span className="team-power">
                        <span className="team-power-label">{t.result.power}</span>
                        {formatValue(calculateTeamPower(players), t.common.decimalMark)}
                    </span>
                )}
            </div>
            <ul className="team-players">
                {sorted.map((player, index) => {
                    // The note shows on hover, never with privacy mode (Sprint 6).
                    const note = privacyMode ? '' : player.notes?.trim() ?? '';
                    const mates = matesOf(player.id);
                    return (
                        <li
                            key={player.id}
                            className={`team-player ${moved?.has(player.nickname) ? 'is-moved' : ''} ${note ? 'has-note' : ''}`}
                            style={{ '--deal': index * 2 + dealOffset } as CSSProperties}
                        >
                            <Avatar player={player} />
                            <span className="team-player-name">
                                {player.nickname}
                                {mates.length > 0 && <MateDot entries={mates} t={t} />}
                            </span>
                            <span className={`role ${player.role.toLowerCase()}`}>{player.role}</span>
                            {player.secondaryRole && (
                                <span
                                    className={`role role--second ${player.secondaryRole.toLowerCase()}`}
                                    title={t.card.secondRole(player.secondaryRole)}
                                    aria-label={t.card.secondRole(player.secondaryRole)}
                                >
                                    {player.secondaryRole}
                                </span>
                            )}
                            {!privacyMode && <span className="team-player-rating">{player.rating}</span>}
                            {note && <NoteTip text={note} />}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

/** The rules that broke, each with what broke in it. Avoids go without names with privacy mode. */
function BrokenRules({ broken, privacyMode, t }: { broken: RuleStatus[]; privacyMode: boolean; t: Dict }) {
    const issuesText = (status: RuleStatus) =>
        privacyMode && status.rule === 'avoids'
            ? t.result.avoidsBrokenPrivate(status.issues.length)
            : status.issues.map((issue) => t.result.issue(issue)).join(' ');

    return (
        <ul className="fallback-broken">
            {broken.map((status) => (
                <li key={status.rule}>
                    <span className="fallback-mark" aria-hidden="true">
                        <Icon name="x" size={13} />
                    </span>
                    <span>
                        <strong>{t.result.rule[status.rule]}.</strong>{' '}
                        <TeamText text={issuesText(status)} t={t} />
                    </span>
                </li>
            ))}
        </ul>
    );
}

function KeptRules({ kept, t }: { kept: RuleStatus[]; t: Dict }) {
    return (
        <ul className="fallback-kept">
            {kept.map((status) => (
                <li key={status.rule}>
                    <Icon name="check" size={13} />
                    {t.result.rule[status.rule]}
                </li>
            ))}
        </ul>
    );
}

/**
 * The hard rules a split built by hand breaks (Sprint 9): what broke and with whom, then what held.
 * Nothing when it keeps them all. With privacy mode, an avoid that held is not mentioned.
 */
export function RulesBlock({ rules, privacyMode, t }: { rules: RuleStatus[]; privacyMode: boolean; t: Dict }) {
    const broken = rules.filter((status) => !status.kept);
    if (broken.length === 0) return null;
    const kept = rules.filter((status) => status.kept && !(privacyMode && status.rule === 'avoids'));

    return (
        <div className="fallback-block fallback-block--no-cause rules-block" role="status">
            <div className="fallback-title">{t.matches.brokenTitle(broken.length)}</div>
            <div className="fallback-group">
                <div className="fallback-label">{t.result.broken}</div>
                <BrokenRules broken={broken} privacyMode={privacyMode} t={t} />
            </div>
            {kept.length > 0 && (
                <div className="fallback-group">
                    <div className="fallback-label">{t.result.kept}</div>
                    <KeptRules kept={kept} t={t} />
                </div>
            )}
        </div>
    );
}

// With privacy mode nobody sees who avoids whom (Sprint 8): an avoid that broke shows without
// names, and one that held is not mentioned at all.
function FallbackBlock({ fallback, privacyMode, t }: { fallback: FallbackReport; privacyMode: boolean; t: Dict }) {
    const hidden = (status: { rule: string; kept: boolean }) => privacyMode && status.rule === 'avoids' && status.kept;
    const broken = fallback.rules.filter((status) => !status.kept);
    const kept = fallback.rules.filter((status) => status.kept && !hidden(status));
    const applies = new Set(fallback.rules.filter((status) => !hidden(status)).map((status) => status.rule));
    const hasCause = fallback.causes.length > 0;
    const causeText = (cause: FallbackReport['causes'][number]) =>
        privacyMode && cause.kind === 'avoidInChain' ? t.result.avoidInChainPrivate : t.result.cause(cause);

    return (
        <div className={`fallback-block ${hasCause ? '' : 'fallback-block--no-cause'}`} role="status">
            <div className="fallback-title">{t.result.fallbackTitle}</div>

            {hasCause && (
                <div className="fallback-group">
                    <div className="fallback-label">{t.result.why}</div>
                    <ul className="fallback-why">
                        {fallback.causes.map((cause, index) => (
                            <li key={index}>{causeText(cause)}</li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="fallback-group">
                <div className="fallback-label">{t.result.broken}</div>
                <BrokenRules broken={broken} privacyMode={privacyMode} t={t} />
                {!hasCause && <p className="fallback-note">{t.result.noSingleCause}</p>}
            </div>

            {kept.length > 0 && (
                <div className="fallback-group">
                    <div className="fallback-label">{t.result.kept}</div>
                    <KeptRules kept={kept} t={t} />
                </div>
            )}

            <p className="fallback-order">
                {t.result.relaxOrder}:{' '}
                {FALLBACK_RULE_ORDER.filter((rule) => applies.has(rule))
                    .map((rule) => t.result.rule[rule])
                    .join(' › ')}
            </p>
        </div>
    );
}

// From very uneven to very even: the higher the score, the more to the right (1/12).
const BALANCE_LEVELS: readonly BalanceLabel[] = ['veryImbalanced', 'imbalanced', 'playable', 'balanced', 'highlyBalanced'];

/**
 * How even, among the five levels: a short bar with the level of this split lit, so «Uneven» reads
 * as one step from the bottom and not as the bottom. On a computer each step says its name. Its
 * range is in the analysis, with what the level measures: the score next to it can differ.
 */
function BalanceScale({ level, t }: { level: BalanceLabel; t: Dict }) {
    return (
        <dd className="balance-scale" aria-hidden="true">
            {BALANCE_LEVELS.map((step) => (
                <span
                    key={step}
                    className={`balance-step balance-step--${step}${step === level ? ' is-on' : ''}`}
                    title={t.result.balanceLabel[step]}
                />
            ))}
        </dd>
    );
}

/**
 * Three numbers: how even, how social, and the rules. A split built by hand (Sprint 9) passes its
 * `rules`, since it has no fallback: they all hold, or it says how many it breaks.
 */
export function Summary({
    report,
    privacyMode,
    t,
    rules,
    balanceOnly = false,
}: {
    report: AnalysisReport;
    privacyMode: boolean;
    t: Dict;
    rules?: RuleStatus[];
    /** Only how even (1/12, a friendly): the links and the rules are for building mixes. */
    balanceOnly?: boolean;
}) {
    const { social, fallback } = report;
    const brokenRules = rules
        ? rules.filter((status) => !status.kept).length
        : fallback
          ? fallback.rules.filter((status) => !status.kept).length
          : 0;
    const anyBroken = rules ? brokenRules > 0 : Boolean(fallback);
    const rulesNote = rules
        ? brokenRules > 0
            ? t.matches.manualBrokenNote
            : t.result.strictNote
        : fallback
          ? t.result.fallbackNote
          : t.result.strictNote;
    // Privacy mode leaves the avoids out (Sprint 8).
    const linkNotes = [
        social.wantsTotal > 0 ? t.result.wantsKept(social.wantsMet, social.wantsTotal) : null,
        !privacyMode && social.avoidsTotal > 0 ? t.result.avoidsKept(social.avoidsMet, social.avoidsTotal) : null,
    ].filter(Boolean);
    // Privacy mode: the label and the score say how even it is, with no numbers of strength. The
    // stronger side is the one with more Power, as everywhere in the app (2/12).
    const ratingNote = privacyMode
        ? null
        : report.power.favors === 'Even'
          ? t.result.powerEven
          : t.result.powerDiff(formatValue(report.power.diff, t.common.decimalMark), report.power.favors);

    return (
        <dl className={`result-summary${balanceOnly ? ' result-summary--balance' : ''}`}>
            <div className="summary-cell">
                <dt>{t.result.balance}</dt>
                <dd className="summary-value">{t.result.balanceLabel[report.balanceLabel]}</dd>
                <BalanceScale level={report.balanceLabel} t={t} />
                <dd className="summary-note">
                    {t.result.score(levelNumber(report))}
                    {ratingNote && <> · <TeamText text={ratingNote} t={t} /></>}
                </dd>
            </div>
            {!balanceOnly && (
                <>
                    <div className="summary-cell">
                        <dt>{t.result.social}</dt>
                        <dd className="summary-value">{social.pct}%</dd>
                        <dd className="summary-note">
                            {linkNotes.length > 0 ? linkNotes.join(' · ') : privacyMode ? t.result.noWants : t.result.noLinks}
                        </dd>
                    </div>
                    <div className={`summary-cell ${anyBroken ? 'summary-cell--broken' : 'summary-cell--ok'}`}>
                        <dt>{t.result.rules}</dt>
                        <dd className="summary-value">{anyBroken ? t.result.brokenCount(brokenRules) : t.result.allKept}</dd>
                        <dd className="summary-note">{rulesNote}</dd>
                    </div>
                </>
            )}
        </dl>
    );
}

/** One line of the comparison: the bar leans to the side it favours, as far as the gap is wide. */
function TapeRow({ name, diff, favors, scale, t }: { name: string; diff: number; favors: Favors; scale: number; t: Dict }) {
    const sideName = useSideName(t);
    const width = `${Math.min(100, (diff / scale) * 100)}%`;

    return (
        <div className="tape-row" data-favors={favors}>
            <span className="tape-name">{name}</span>
            <span className="tape-bar" aria-hidden="true">
                <span className="tape-half tape-half--t1">
                    {favors === 'T1' && <span className="tape-fill" style={{ width }} />}
                </span>
                <span className="tape-half tape-half--t2">
                    {favors === 'T2' && <span className="tape-fill" style={{ width }} />}
                </span>
            </span>
            <span className="visually-hidden">{favors === 'Even' ? t.result.even : sideName(favors)}</span>
        </div>
    );
}

function LinkList({ links, kind }: { links: LinkRef[]; kind: 'want' | 'avoid' }) {
    return (
        <ul className="link-list">
            {links.map((link) => (
                <li key={`${link.from}-${link.to}`} className={`link-chip link-chip--${kind}`}>
                    {link.from}
                    <Icon name={kind === 'avoid' ? 'x' : link.mutual ? 'arrowsBoth' : 'arrowRight'} size={12} />
                    {link.to}
                </li>
            ))}
        </ul>
    );
}

/**
 * The one-way wants the result split, each with what keeping it would have cost (2/12): always at
 * least the want's penalty, or the split with them together would have won.
 */
function OneWayCosts({ costs, penalty, t }: { costs: OneWayCost[]; penalty: number; t: Dict }) {
    const mark = t.common.decimalMark;
    const sentence = ({ cost, label }: OneWayCost) => {
        if (cost === null || label === null) return t.result.keptTogetherNone;
        // Exactly the want: a tie, which the order decided (2/12). Otherwise whole points, or as
        // many decimals as it takes not to read as the want itself (40,02, never «40»).
        if (cost <= penalty) return t.result.keptTogetherTie(penalty, label);
        const digits = [0, 1, 2].find((d) => Number(cost.toFixed(d)) > penalty) ?? 2;
        return t.result.keptTogether(formatValue(cost, mark, digits), penalty, label);
    };
    return (
        <ul className="link-costs">
            {costs.map((item) => (
                <li key={`${item.from}-${item.to}`} className="link-cost">
                    <span className="link-chip link-chip--want">
                        {item.from}
                        <Icon name="arrowRight" size={12} />
                        {item.to}
                    </span>
                    <span className="link-cost-text">{sentence(item)}</span>
                </li>
            ))}
        </ul>
    );
}

/** Who can keep goal in a team without a GK: those who do it well, and the others who can. */
function emergencyKeepers(players: Person[]): { good: string[]; others: string[] } {
    const outfield = players.filter((player) => player.role !== 'GK');
    return {
        good: outfield.filter((player) => player.gkWillingness === 'good').map((player) => player.nickname),
        others: outfield.filter((player) => player.gkWillingness === 'low').map((player) => player.nickname),
    };
}

type ScoreTerm = { short: keyof Dict['result']['scoreShort']; name: string; detail: string; value: number };

/**
 * The full analysis: first in words, then the comparison as bars and the score explained line
 * by line. Numbers only where they say something on their own. Also for a split built by hand.
 */
export function Analysis({
    option,
    privacyMode,
    t,
    balanceOnly = false,
}: {
    option: Pick<GeneratedTeamOption, 'report' | 'team1' | 'team2' | 'oneWayCosts'>;
    privacyMode: boolean;
    t: Dict;
    /** A friendly (1/12): no links, which are for building mixes, like the summary. */
    balanceOnly?: boolean;
}) {
    const { report } = option;
    const { formula, keepers, att, social } = report;
    const attributeName = (key: keyof Attributes) => t.common.attributes[key].toLocaleLowerCase();
    const leaders = (side: Favors) =>
        report.attributes.filter((attribute) => attribute.favors === side).map((attribute) => attributeName(attribute.key));
    const attributeScale = Math.max(3, ...report.attributes.map((attribute) => attribute.diff));
    // Privacy mode hides each team's rating total and Power; the gap stays (Sprint 4).
    const mark = t.common.decimalMark;
    const ratingTotals = privacyMode ? null : ([report.rating.team1, report.rating.team2] as const);
    const powerTotals = privacyMode ? null : ([formatValue(report.power.team1, mark), formatValue(report.power.team2, mark)] as const);

    const keeperLine = (label: TeamLabel, gkCount: number, players: Person[]) => {
        const { good, others } = emergencyKeepers(players);
        return t.result.keepersTeam(label, gkCount, good, others, keepers.neededWithoutGK);
    };
    const keeperSentence =
        keepers.team1.gkCount === 1 && keepers.team2.gkCount === 1
            ? t.result.keepersEach
            : [
                  keeperLine('T1', keepers.team1.gkCount, option.team1.players),
                  keeperLine('T2', keepers.team2.gkCount, option.team2.players),
              ].join(' ');
    // A team without a DEF or an ATT as main position, when someone among the ten plays it as
    // second position: who covers it, if anyone (Sprint 6).
    const coverSentence = (report.cover?.roles ?? [])
        .flatMap((cover) =>
            (['T1', 'T2'] as const)
                .map((label) => ({ label, side: label === 'T1' ? cover.team1 : cover.team2 }))
                .filter(({ side }) => side.main === 0)
                .map(({ label, side }) => t.result.coverSentence(label, cover.role, side.second)),
        )
        .join(' ');
    // Defense and attack by side, second positions at ½ (17/12): only where it took something off.
    const rolesEntries = (report.roles?.roles ?? [])
        .filter((entry) => entry.excess > 0)
        .map((entry) => {
            const first = entry.team1 > entry.team2;
            return {
                label: (first ? 'T1' : 'T2') as TeamLabel,
                role: entry.role,
                more: formatValue(first ? entry.team1 : entry.team2, mark),
                less: formatValue(first ? entry.team2 : entry.team1, mark),
            };
        });
    const positionsSentence = [coverSentence, rolesEntries.length > 0 ? t.result.rolesSentence(rolesEntries) : '']
        .filter(Boolean)
        .join(' ');

    const times = (value: number, weight: number) => t.result.scoreTimes(formatValue(value, mark), weight);
    // How even the teams are: the score and its level come from these.
    const evenness: ScoreTerm[] = [
        // The gap with its hundredths, so «2,21 × 10» adds up to the −22,1 beside it.
        {
            short: 'power',
            name: t.result.scorePower,
            detail: t.result.scoreTimes(formatValue(formula.powerDiff, mark, 2), 10),
            value: -formula.powerPenalty,
        },
        { short: 'styles', name: t.result.scoreStyles, detail: t.result.scoreStylesHelp, value: -formula.stylePenalty },
        ...(formula.gkPref !== null
            ? [{ short: 'keepers' as const, name: t.result.scoreKeepers, detail: t.result.scoreKeepersHelp, value: formula.gkPref }]
            : []),
        { short: 'att', name: t.result.scoreAtt, detail: t.result.scoreAttHelp, value: formula.attPref },
    ];
    // Preferences (2/12): they only rank the splits, so they go after the score, with their own
    // total. A friendly is not built by the app, so it leaves them out.
    const preferences: ScoreTerm[] = balanceOnly
        ? []
        : [
              ...(formula.wantsPref !== null && social.oneWay
                  ? [{
                        short: 'wants' as const,
                        name: t.result.scoreWants,
                        detail: times(social.oneWay.broken, social.oneWay.penaltyEach),
                        value: formula.wantsPref,
                    }]
                  : []),
              ...(formula.coverPref !== null && report.cover
                  ? [{
                        short: 'cover' as const,
                        name: t.result.scoreCover,
                        detail: times(report.cover.roles.reduce((sum, cover) => sum + cover.avoidable, 0), report.cover.penaltyEach),
                        value: formula.coverPref,
                    }]
                  : []),
              ...(formula.rolesPref !== null && report.roles
                  ? [{
                        short: 'roles' as const,
                        name: t.result.scoreRoles,
                        detail: t.result.scoreRolesHelp(
                            formatValue(report.roles.roles.reduce((sum, entry) => sum + entry.excess, 0), mark),
                            report.roles.penaltyEach,
                        ),
                        value: formula.rolesPref,
                    }]
                  : []),
              ...(formula.ownerPref !== null && report.owner
                  ? [{
                        short: 'owner' as const,
                        name: t.result.scoreOwner,
                        // With no margin at all (or her side the stronger one), the whole margin is missing.
                        detail:
                            report.owner.shortfall >= report.owner.wanted
                                ? t.result.scoreOwnerNone(report.owner.wanted, report.owner.penaltyEach)
                                : t.result.scoreOwnerHelp(formatValue(report.owner.shortfall, mark, 2), report.owner.wanted, report.owner.penaltyEach),
                        value: formula.ownerPref,
                    }]
                  : []),
          ];
    // Only what moved the score gets a line; the rest is named in one sentence.
    const counted = evenness.filter((term) => term.value !== 0);
    const countedPreferences = preferences.filter((term) => term.value !== 0);
    const noEffect = [...evenness, ...preferences].filter((term) => term.value === 0).map((term) => t.result.scoreShort[term.short]);
    const scoreValue = (value: number) => (value < 0 ? formatSigned(value, mark) : formatValue(value, mark));
    const scoreRow = (term: ScoreTerm) => (
        <li key={term.short} className="score-row">
            <span className="score-name">
                {term.name}
                <small>{term.detail}</small>
            </span>
            <span className="score-value">{formatSigned(term.value, mark)}</span>
        </li>
    );
    const brokenOneWay = social.oneWay?.brokenLinks ?? [];
    // Who knows whom from a team, side by side (Sprint 11): the Power above already counts it.
    // Privacy mode leaves the amounts out, like every number of strength.
    const teamsCatalog = useAppStore((state) => state.teamsCatalog);
    const teamName = (teamId: string) => teamsCatalog.find((team) => team.teamId === teamId)?.name || teamId;
    // In a friendly the sides are named after their teams: «In Celestes, Bea and Caro», not «…, from Celestes».
    const sideNames = useContext(SideNamesContext);
    const mates = report.teammates;
    const matesSentence = mates
        ? t.result.matesSentence(
              (['T1', 'T2'] as const)
                  .map((label) => ({ label, side: label === 'T1' ? mates.team1 : mates.team2 }))
                  .filter(({ side }) => side.pairs > 0)
                  .map(({ label, side }) => ({
                      label,
                      groups: side.groups.map((group) => {
                          const team = teamName(group.teamId);
                          return { team: sideNames?.[label]?.name === team ? null : team, names: group.nicknames };
                      }),
                      plus: privacyMode ? null : formatValue(side.pairs * mates.plusEach, mark),
                  })),
              privacyMode ? null : formatValue(mates.plusEach, mark),
          )
        : null;

    return (
        <div className="analysis">
            <section className="analysis-section analysis-words">
                <h4 className="analysis-title">{t.result.inWords}</h4>
                <ul className="analysis-points">
                    <li>
                        <strong>{t.result.lead.balance}.</strong>{' '}
                        {t.result.balanceSentence(report.balanceLabel, levelNumber(report))}
                    </li>
                    <li>
                        <strong>{t.result.lead.power}.</strong>{' '}
                        <TeamText text={t.result.powerSentence(formatValue(report.power.diff, mark), report.power.favors, powerTotals)} t={t} />
                    </li>
                    {matesSentence && (
                        <li>
                            <strong>{t.result.lead.mates}.</strong> <TeamText text={matesSentence} t={t} />
                        </li>
                    )}
                    <li>
                        <strong>{t.result.lead.rating}.</strong>{' '}
                        <TeamText text={t.result.ratingSentence(report.rating.diff, report.rating.favors, ratingTotals)} t={t} />
                    </li>
                    <li>
                        <strong>{t.result.lead.attributes}.</strong>{' '}
                        <TeamText text={t.result.attributesSentence(leaders('T1'), leaders('T2'), leaders('Even'))} t={t} />
                    </li>
                    <li>
                        <strong>{t.result.lead.keepers}.</strong> <TeamText text={keeperSentence} t={t} />
                    </li>
                    {att.total > 0 && (
                        <li>
                            <strong>{t.result.lead.att}.</strong> <TeamText text={t.result.attSentence(att.team1, att.team2)} t={t} />
                        </li>
                    )}
                    {positionsSentence && (
                        <li>
                            <strong>{t.result.lead.cover}.</strong> <TeamText text={positionsSentence} t={t} />
                        </li>
                    )}
                    {!balanceOnly && (
                        <li>
                            <strong>{t.result.lead.links}.</strong>{' '}
                            {privacyMode
                                ? t.result.wantsSentence(social.wantsMet, social.wantsTotal)
                                : t.result.linksSentence(social.wantsMet, social.wantsTotal, social.avoidsMet, social.avoidsTotal)}
                            {(social.metWants.length > 0 || (!privacyMode && social.metAvoids.length > 0)) && (
                                <div className="link-groups">
                                    {social.metWants.length > 0 && (
                                        <div className="link-group">
                                            <span className="link-group-name">{t.result.wantsTogether}</span>
                                            <LinkList links={social.metWants} kind="want" />
                                        </div>
                                    )}
                                    {!privacyMode && social.metAvoids.length > 0 && (
                                        <div className="link-group">
                                            <span className="link-group-name">{t.result.avoidsApart}</span>
                                            <LinkList links={social.metAvoids} kind="avoid" />
                                        </div>
                                    )}
                                </div>
                            )}
                            {social.oneWay && brokenOneWay.length > 0 && (
                                <div className="link-groups">
                                    <p className="link-note">{t.result.oneWaySplit(social.oneWay.penaltyEach)}</p>
                                    {option.oneWayCosts ? (
                                        <OneWayCosts costs={option.oneWayCosts} penalty={social.oneWay.penaltyEach} t={t} />
                                    ) : (
                                        <LinkList links={brokenOneWay} kind="want" />
                                    )}
                                </div>
                            )}
                        </li>
                    )}
                </ul>
            </section>

            <section className="analysis-section analysis-tape">
                <h4 className="analysis-title">
                    <TeamText text={t.result.comparison} t={t} />
                </h4>
                <p className="analysis-caption">{t.result.comparisonHelp}</p>
                <div className="tape">
                    <div className="tape-head" aria-hidden="true">
                        <span />
                        <span className="tape-sides">
                            <SideWord label="T1" t={t} />
                            <SideWord label="T2" t={t} />
                        </span>
                    </div>
                    <TapeRow
                        name={t.result.power}
                        diff={report.power.diff}
                        favors={report.power.favors}
                        scale={Math.max(4, report.power.diff)}
                        t={t}
                    />
                    <TapeRow
                        name={t.result.rating}
                        diff={report.rating.diff}
                        favors={report.rating.favors}
                        scale={Math.max(4, report.rating.diff)}
                        t={t}
                    />
                    {report.attributes.map((attribute) => (
                        <TapeRow
                            key={attribute.key}
                            name={t.common.attributes[attribute.key]}
                            diff={attribute.diff}
                            favors={attribute.favors}
                            scale={attributeScale}
                            t={t}
                        />
                    ))}
                </div>
            </section>

            <section className="analysis-section analysis-score">
                <h4 className="analysis-title">{t.result.scoreTitle}</h4>
                <p className="analysis-caption">{t.result.scoreHelp}</p>
                <ul className="score-rows">
                    <li className="score-row">
                        <span className="score-name">{t.result.scoreStart}</span>
                        <span className="score-value">{formatValue(formula.base, mark)}</span>
                    </li>
                    {counted.map(scoreRow)}
                    {/* The score, with its level: when preferences took something off, a subtotal, and
                        their own total after them (2/12), so the score never reads against its level. */}
                    <li className={`score-row score-row--total${countedPreferences.length > 0 ? ' score-row--subtotal' : ''}`}>
                        <span className="score-name">
                            {t.result.scoreTotal}
                            <small>{t.result.balanceLabel[report.balanceLabel]}</small>
                        </span>
                        <span className="score-value">{scoreValue(formula.level)}</span>
                    </li>
                    {countedPreferences.length > 0 && (
                        <>
                            {countedPreferences.map(scoreRow)}
                            <li className="score-row score-row--total score-row--preferences">
                                <span className="score-name">
                                    {t.result.scoreWithPreferences}
                                    <small>{t.result.scoreWithPreferencesHelp}</small>
                                </span>
                                <span className="score-value">{scoreValue(formula.total)}</span>
                            </li>
                        </>
                    )}
                </ul>
                {noEffect.length > 0 && <p className="score-none">{t.result.scoreNoEffect(noEffect)}</p>}
                <p className="score-levels">{t.result.balanceLevels}</p>
            </section>
        </div>
    );
}

export function TeamResult({ result }: TeamResultProps) {
    const privacyMode = useAppStore((state) => state.privacyMode);
    const matchesSupported = useAppStore((state) => state.matchesSupported);
    const loggedMatch = useAppStore((state) => state.loggedMatch);
    const navigate = useNavigate();
    const location = useLocation();
    const t = useT();
    const [copied, setCopied] = useState<'primary' | 'secondary' | null>(null);
    const [showAnalysis, setShowAnalysis] = useState(false);
    const [showSecond, setShowSecond] = useState(false);
    const [showSecondAnalysis, setShowSecondAnalysis] = useState(false);

    const { primary, secondary, comparison } = result;
    const { report } = primary;
    const secondGivesUp = givenUpWords(comparison?.givesUp ?? null, t);
    const moved = comparison ? new Set([...comparison.movedToTeam1, ...comparison.movedToTeam2]) : undefined;
    // Logging these teams as a match (Sprint 9) opens it over this screen; once saved, the same
    // button opens that match instead of starting another one.
    const loggedId = loggedMatch?.result === result ? loggedMatch.matchId : null;
    const handleLogMatch = () =>
        navigate(loggedId ? `/matches/${loggedId}` : '/matches/new', {
            state: { background: location, fromResult: !loggedId },
        });

    const handleCopy = async (option: GeneratedTeamOption, which: 'primary' | 'secondary') => {
        if (await copyText(buildCopyText(option))) {
            setCopied(which);
            window.setTimeout(() => setCopied((current) => (current === which ? null : current)), 1600);
        }
    };

    return (
        <section className="team-result">
            <header className="result-header">
                <h3>{t.result.title}</h3>
                <span className={`result-badge ${report.fallback ? 'result-badge--fallback' : 'result-badge--ok'}`}>
                    {report.fallback ? t.result.fallback : t.result.allRulesKept}
                </span>
            </header>

            {report.fallback && <FallbackBlock fallback={report.fallback} privacyMode={privacyMode} t={t} />}

            <div className="teams-container">
                <TeamPanel label="T1" players={primary.team1.players} privacyMode={privacyMode} t={t} />
                <TeamPanel label="T2" players={primary.team2.players} privacyMode={privacyMode} t={t} />
            </div>

            <Summary report={report} privacyMode={privacyMode} t={t} />

            <div className={`result-actions ${matchesSupported ? 'result-actions--log' : ''}`}>
                <button
                    type="button"
                    className={`result-btn result-btn--primary copy-btn ${copied === 'primary' ? 'is-copied' : ''}`}
                    onClick={() => void handleCopy(primary, 'primary')}
                >
                    {copied === 'primary' && <Icon name="check" size={15} />}
                    {copied === 'primary' ? t.result.copied : t.result.copy}
                </button>
                {matchesSupported && (
                    <button
                        type="button"
                        className={`result-btn log-match-btn ${loggedId ? 'is-logged' : ''}`}
                        onClick={handleLogMatch}
                    >
                        {loggedId && <Icon name="check" size={15} />}
                        {loggedId ? t.matches.viewMatch : t.matches.logMatch}
                    </button>
                )}
                <button
                    type="button"
                    className="result-btn analysis-toggle-btn"
                    onClick={() => setShowAnalysis((shown) => !shown)}
                    aria-expanded={showAnalysis}
                    aria-controls="analysis-panel"
                >
                    {showAnalysis ? t.result.hideAnalysis : t.result.showAnalysis}
                    <span className={`result-btn-caret ${showAnalysis ? 'is-open' : ''}`}>
                        <Icon name="chevronDown" size={14} />
                    </span>
                </button>
                {!primary.isFallback && (
                    <button
                        type="button"
                        className="result-btn planb-toggle-btn"
                        onClick={() => setShowSecond((shown) => !shown)}
                        aria-expanded={showSecond}
                        aria-controls="planb-panel"
                    >
                        {showSecond ? t.result.hideSecond : t.result.showSecond}
                        <span className={`result-btn-caret ${showSecond ? 'is-open' : ''}`}>
                            <Icon name="chevronDown" size={14} />
                        </span>
                    </button>
                )}
            </div>

            {showAnalysis && (
                <div id="analysis-panel" className="result-panel">
                    <Analysis option={primary} privacyMode={privacyMode} t={t} />
                </div>
            )}

            {showSecond && !primary.isFallback && (
                <div id="planb-panel" className="result-panel planb-panel">
                    <div className="planb-header">{t.result.second}</div>
                    {secondary && comparison ? (
                        <>
                            <p className="planb-reason">
                                {t.result.secondReason}
                                {secondGivesUp.length > 0 && <> {t.result.secondGivesUp(secondGivesUp)}</>}
                            </p>

                            {/* Its score and level, as the summary says them for the first one (2/12). The
                                order also counts the preferences, so it can be more even and still second:
                                the sentence above says what it gives up. */}
                            <dl className="planb-deltas">
                                <div>
                                    <dt>{t.result.scoreDelta}</dt>
                                    <dd>
                                        {wholeNumber(levelNumber(secondary.report))}
                                        <span className="planb-delta">{t.result.balanceLabel[secondary.report.balanceLabel]}</span>
                                    </dd>
                                </div>
                                <div>
                                    <dt>{t.result.socialDelta}</dt>
                                    <dd>
                                        {secondary.socialSatisfactionPct}%
                                        <span className="planb-delta">{formatSigned(comparison.socialDelta)}</span>
                                    </dd>
                                </div>
                                <div>
                                    <dt>{t.result.ratingDiffDelta}</dt>
                                    <dd>
                                        <span className="planb-delta">{formatSigned(comparison.ratingDiffDelta, t.common.decimalMark)}</span>
                                    </dd>
                                </div>
                            </dl>

                            <div className="teams-container teams-container--compact">
                                <TeamPanel label="T1" players={secondary.team1.players} privacyMode={privacyMode} moved={moved} t={t} />
                                <TeamPanel label="T2" players={secondary.team2.players} privacyMode={privacyMode} moved={moved} t={t} />
                            </div>

                            <dl className="planb-moves">
                                <div>
                                    <dt>
                                        <TeamText text={t.result.movedTo('T1')} t={t} />
                                    </dt>
                                    <dd>{comparison.movedToTeam1.length > 0 ? comparison.movedToTeam1.join(', ') : t.result.noSwaps}</dd>
                                </div>
                                <div>
                                    <dt>
                                        <TeamText text={t.result.movedTo('T2')} t={t} />
                                    </dt>
                                    <dd>{comparison.movedToTeam2.length > 0 ? comparison.movedToTeam2.join(', ') : t.result.noSwaps}</dd>
                                </div>
                            </dl>

                            {/* Its own full analysis (Ángela, 17/12), folded like the first one's. */}
                            <div className="planb-actions">
                                <button
                                    type="button"
                                    className={`result-btn planb-copy-btn ${copied === 'secondary' ? 'is-copied' : ''}`}
                                    onClick={() => void handleCopy(secondary, 'secondary')}
                                >
                                    {copied === 'secondary' && <Icon name="check" size={15} />}
                                    {copied === 'secondary' ? t.result.copied : t.result.copySecond}
                                </button>
                                <button
                                    type="button"
                                    className="result-btn analysis-toggle-btn planb-analysis-btn"
                                    onClick={() => setShowSecondAnalysis((shown) => !shown)}
                                    aria-expanded={showSecondAnalysis}
                                    aria-controls="planb-analysis"
                                >
                                    {showSecondAnalysis ? t.result.hideAnalysis : t.result.showAnalysis}
                                    <span className={`result-btn-caret ${showSecondAnalysis ? 'is-open' : ''}`}>
                                        <Icon name="chevronDown" size={14} />
                                    </span>
                                </button>
                            </div>
                            {showSecondAnalysis && (
                                <div id="planb-analysis" className="planb-analysis">
                                    <Analysis option={secondary} privacyMode={privacyMode} t={t} />
                                </div>
                            )}
                        </>
                    ) : (
                        <p className="planb-empty">{t.result.noSecond}</p>
                    )}
                </div>
            )}
        </section>
    );
}
