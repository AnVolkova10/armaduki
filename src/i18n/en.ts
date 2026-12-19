// English, the app's default language. `es.ts` has the same shape (the type checks it).
// Plain TypeScript with no imports from the UI, so `npm test` can load it in Node.
import type {
    Attributes,
    BalanceLabel,
    CoverRole,
    FallbackCause,
    Favors,
    HardRule,
    MatchKind,
    MatchOrigin,
    RuleIssue,
    TeamLabel,
} from '../types/index.ts';
import type { AppGroup, DateRange, KindFilter, PlayerSort, Result, Verdict } from '../utils/stats.ts';

// The two sides are named by the colour of their bibs (25/11): T1 is RED, T2 is BLACK.
const team = (label: TeamLabel): string => (label === 'T1' ? 'RED' : 'BLACK');

/** Where a sentence names a side: the result draws {T1} and {T2} as the names, in their colours. */
const tok = (label: TeamLabel): string => (label === 'T1' ? '{T1}' : '{T2}');


/** "a", "a and b", "a, b and c". */
const list = (items: string[]): string =>
    items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** A whole number with a real minus sign when negative. */
const signed = (n: number): string => (n < 0 ? `\u2212${-n}` : String(n));

/** "1 match", "3 matches". */
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** "won 2, drew 1 and lost 3", leaving out what is 0. */
const results = (won: number, drawn: number, lost: number): string =>
    list([won ? `won ${won}` : '', drawn ? `drew ${drawn}` : '', lost ? `lost ${lost}` : ''].filter(Boolean));

const BALANCE_SENTENCE: Record<BalanceLabel, string> = {
    highlyBalanced: 'The teams are very even.',
    balanced: 'The teams are even.',
    playable: "It's playable, but one team is somewhat stronger.",
    imbalanced: 'The teams are uneven: one is clearly stronger.',
    veryImbalanced: 'The teams are very uneven: one is far stronger.',
};

const attributes: Record<keyof Attributes, string> = {
    shooting: 'Shooting',
    control: 'Control',
    passing: 'Passing',
    defense: 'Defense',
    pace: 'Pace',
    vision: 'Vision',
    grit: 'Grit',
    stamina: 'Stamina',
};

const balance: Record<BalanceLabel, string> = {
    highlyBalanced: 'Highly balanced',
    balanced: 'Balanced',
    playable: 'Playable, but uneven',
    imbalanced: 'Uneven',
    veryImbalanced: 'Very uneven',
};

// Where each level starts and ends, by the score (1/12).
const balanceRange: Record<BalanceLabel, string> = {
    highlyBalanced: '70 or more',
    balanced: '40 to 69',
    playable: '0 to 39',
    imbalanced: '−1 to −100',
    veryImbalanced: 'below −100',
};

const rules: Record<HardRule, string> = {
    avoids: 'Avoids',
    wants: 'Mutual wants',
    ownerBias: 'Owner bias',
    roleSpread: 'ATT/DEF spread',
    roleLimits: 'GK/DEF limits',
};

const CLEARED: Record<string, string> = {
    'all links': 'all links',
    'positive links': 'positive links',
    'negative links': 'negative links',
};

export const en = {
    common: {
        cancel: 'Cancel',
        confirm: 'Confirm',
        retry: 'Retry',
        close: 'Close',
        team,
        attributes,
        /** The decimal mark: 34.3 in English. */
        decimalMark: '.',
    },

    lang: {
        label: 'Language',
        english: 'English',
        spanish: 'Spanish',
    },

    // The three screens, as tabs in the header (2/12).
    nav: {
        label: 'Screens',
        players: 'Players',
        matches: 'Matches',
        stats: 'Stats',
    },

    page: {
        title: 'Players',
        addPlayer: '+ Add Player',
        addPlayerWaits: 'Players must load from Google Sheets first',
        selected: 'selected',
        clear: 'Clear',
        clearSelection: 'Clear Selection',
        clearFilters: 'Clear Filters',
        clearWants: 'Clear Wants',
        clearAvoids: 'Clear Avoids',
        clearLinks: 'Clear Links',
        generate: 'Generate Teams',
        dismissError: 'Dismiss error',
        loading: 'Fetching the squad…',
        empty: 'No players yet.',
        emptyHint: 'Data is loaded from Google Sheets. You can add players manually or edit the spreadsheet.',
        noMatch: 'No players match current controls.',
        noMatchFiltered: 'Try another search prefix or role/score filter.',
        noMatchSorted: 'Try adjusting search, filter, or sort.',
        updating: 'Updating from Google Sheets...',
        savedCopyRefresh: 'Saved copy · Refresh',
        showing: (shown: number, total: number) => `Showing ${shown} of ${total} players`,
        total: (total: number) => `Total: ${total} players`,
        inactiveTotal: (total: number) => `Inactive: ${total} players`,
        selectExactly: (selected: number) => `Select exactly 10 players. Selected: ${selected}`,
        couldNotGenerate: 'Could not generate valid teams. Check roles and goalkeeper availability.',
    },

    confirm: {
        deleteTitle: 'Delete player?',
        deleteMessage: 'This will remove the player from this app and from the sheet.',
        deleteLabel: 'Delete',
        linksTitle: 'Clear Links?',
        linksMessage: 'This will remove every positive and negative relationship for all players.',
        linksLabel: 'Clear Links',
        wantsTitle: 'Clear positive links?',
        wantsMessage: 'This will remove all wants links for every player.',
        wantsLabel: 'Clear Wants',
        avoidsTitle: 'Clear negative links?',
        avoidsMessage: 'This will remove all avoids links for every player.',
        avoidsLabel: 'Clear Avoids',
    },

    controls: {
        search: 'Search players by nickname or name',
        role: 'Role',
        score: 'Score',
        team: 'Team',
        group: 'Group',
        sort: 'Sort',
        all: 'All',
        // «Matches» (1/12) is the order on opening, by the matches each one plays; «Added», the order they were added in. Short, so it fits a third of a 360 px phone.
        sortPlayed: 'Matches',
        sortDefault: 'Added',
        sortSelected: 'Selected',
        sortScore: 'Score',
        sortPosition: 'Position',
        sortShirt: 'Shirt',
        sortTeam: 'Team',
        inactive: 'Inactive',
        noTeam: 'No team',
        noGroup: 'No group',
        filterByRole: 'Filter by role',
        filterByScore: 'Filter by score',
        filterByTeam: 'Filter by team',
        filterByGroup: 'Filter by group',
        sortPlayers: 'Sort players',
        highToLow: 'Score: high to low',
        lowToHigh: 'Score: low to high',
    },

    card: {
        select: (nickname: string) => `Select ${nickname}`,
        edit: 'Edit',
        editPlayer: (nickname: string) => `Edit ${nickname}`,
        delete: 'Delete',
        deletePlayer: (nickname: string) => `Delete ${nickname}`,
        secondRole: (role: string) => `Second position: ${role}`,
        age: (years: number, exact: boolean) => (exact ? `${years} yrs` : `~${years} yrs`),
    },

    notices: {
        dismissWarning: 'Dismiss warning',
        dismissSyncErrors: 'Dismiss sync errors',
        manyFailed: (count: number) => `${count} changes couldn't be saved to Google Sheets.`,
        unsavedOnlyHere: 'Unsaved changes only live in this tab until a retry works.',
        saving: 'Saving...',
        loadingSheet: 'Loading from Google Sheets',
    },

    // The penalty, behind the demo's padlock since 18/12.
    gate: {
        title: 'Enter with the code',
        idle: 'Score to get in',
        goal: 'Goal',
        saved: "Saved. That's not the code.",
        post: 'Off the post. No answer, try again.',
        refused: 'Your code no longer works: type it again.',
        unsaved: 'The code is right, but this browser does not let the device keep it.',
        scene: 'A goalkeeper on their line, waiting for a penalty',
        keyLabel: 'Access code',
        keyPlaceholder: 'Code',
        shoot: 'Shoot',
        close: 'Back to the demo',
    },

    // The demo (18/12): invented players, faces and matches, for anyone; the real app needs the code.
    demo: {
        chip: 'Demo',
        enterLabel: 'Demo with invented data. Enter with the code',
        note: 'A demo with invented players, faces and matches: try anything, nothing is saved. The real one needs a code.',
        enter: 'Enter with the code',
        hideNote: 'Hide this note',
        close: 'Close and go back to the demo',
        closeTitle: 'Close your app on this device?',
        closeText: 'This device forgets the code and your saved copy, and goes back to the demo. To come back you will need the code and a connection.',
        closeConfirm: 'Close',
        closeBlocked: 'Something is still being saved, or failed to save. Wait, or retry it, before closing.',
        ok: 'OK',
    },

    form: {
        newPlayer: 'New player',
        nickname: 'Nickname',
        nicknameBlank: "Nickname can't be blank",
        name: 'Name or description',
        photoUpload: 'Upload',
        photoChange: 'Change',
        photoAlt: 'Preview',
        photoTooHeavy: 'Photo too heavy for Sheets. Try another one.',
        photoUnreadable: "Can't read this image. Use a JPG or PNG.",
        shirtNumber: 'Shirt #',
        teams: 'Teams',
        teamsSelected: (count: number) => `${count} selected`,
        teamsLoading: 'Loading teams...',
        teamsEmpty: 'No teams loaded yet',
        teamSelected: 'Selected',
        teamAdd: 'Add',
        teamIsMain: (name: string) => `${name} is main team`,
        teamSetMain: (name: string) => `Set ${name} as main team`,
        position: 'Position',
        secondPosition: 'Second position',
        goalkeeper: 'Goalkeeper?',
        gkGood: 'Good',
        gkLow: 'Low',
        gkNo: 'No',
        rating: 'Rating',
        suggested: 'suggested',
        attributes: 'Attributes',
        level: { low: 'low', mid: 'mid', high: 'high' },
        wants: 'Wants to play with',
        avoids: 'Avoids playing with',
        wantsYou: (nickname: string) => `${nickname} wants to play with them`,
        avoidsYou: (nickname: string) => `${nickname} avoids them`,
        linksSearch: 'Search',
        linksNoMatch: 'Nobody by that name',
        extraInfo: 'Extra info',
        save: 'Save Changes',
        add: 'Add Player',
        active: 'Active',
        activeHint: 'Off: hidden from the list and from the picks. Nothing is deleted.',
        notes: 'Notes',
        notesHint: 'Only for you. Hidden with privacy mode.',
        birthDate: 'Born',
        birthDay: 'Day',
        birthMonth: 'Month',
        birthYear: 'Year',
        birthPlaceholder: { day: 'DD', month: 'MM', year: 'YYYY' },
        birthDateInvalid: 'Check the date. The year alone is enough.',
        age: (years: number, exact: boolean) => (exact ? `${years} years old` : `about ${years}`),
        groups: 'Groups',
        groupsEmpty: 'No groups yet',
        newItem: '+ New',
        newTeam: 'New team',
        newGroup: 'New group',
        newTeamName: 'Team name',
        newGroupName: 'Group name',
        create: 'Create',
        teamColor1: 'Main colour',
        teamColor2: 'Second colour',
    },

    result: {
        title: 'Teams',
        allRulesKept: 'All rules kept',
        fallback: 'Fallback',
        power: 'Power',
        copy: 'Copy Teams',
        copied: 'Copied',
        balance: 'Balance',
        balanceLabel: balance,
        balanceRange,
        balanceLevels:
            'The level looks only at how even the teams are: it leaves out one-way wants, who covers DEF and ATT, defense and attack by side, and the owner bias margin. The levels: very even, 70 or more; even, 40 to 69; playable, 0 to 39; uneven, −1 to −100; very uneven, below −100.',
        score: (score: number) => `Score ${signed(score)}`,
        powerDiff: (diff: string, favors: TeamLabel) => `Power +${diff} for ${tok(favors)}`,
        powerEven: 'Power even',
        social: 'Social',
        wantsKept: (met: number, total: number) => `Wants ${met}/${total}`,
        avoidsKept: (met: number, total: number) => `Avoids ${met}/${total}`,
        noLinks: 'No links between them',
        noWants: 'No wants between them',
        rules: 'Rules',
        allKept: 'All kept',
        brokenCount: (count: number) => `${count} broken`,
        strictNote: 'Every hard rule holds',
        fallbackNote: 'The split that breaks the fewest',

        fallbackTitle: 'No split meets every rule',
        why: 'Why',
        broken: 'Broken',
        kept: 'Kept',
        noSingleCause: 'No single cause: the rules only clash when combined.',
        // From the one kept first (2/12): «give way in this order» read backwards.
        relaxOrder: 'When they clash, they are kept in this order (the last gives way first)',
        rule: rules,
        cause: (cause: FallbackCause): string => {
            switch (cause.kind) {
                case 'tooManyGK':
                    return `${cause.count} GK selected, and a team takes ${cause.maxPerTeam} at most.`;
                case 'tooManyDEF':
                    return `${cause.count} DEF selected, and a team takes ${cause.maxPerTeam} at most.`;
                case 'fewKeepers':
                    return `${cause.gkCount} GK selected and only ${cause.capable} emergency keepers: each team without a GK needs ${cause.neededPerTeam}.`;
                case 'wantsChain':
                    return `Mutual wants chain ${cause.nicknames.length} players together (${cause.nicknames.join(', ')}), and a team has ${cause.teamSize} spots.`;
                case 'avoidInChain':
                    return `${cause.from} avoids ${cause.to}, but mutual wants chain them into the same team.`;
            }
        },
        issue: (issue: RuleIssue): string => {
            switch (issue.kind) {
                case 'avoidTogether':
                    return issue.link.mutual
                        ? `${issue.link.from} and ${issue.link.to} avoid each other and ended up together.`
                        : `${issue.link.from} avoids ${issue.link.to} and they ended up together.`;
                case 'wantSplit':
                    return `${issue.link.from} and ${issue.link.to} want to play together and were split.`;
                case 'ownerOnStronger':
                    return `${issue.nickname} is on the stronger team (more Power: rating and attributes added up).`;
                case 'defSplit':
                    return `The 2 DEF go one per team: ${tok('T1')} has ${issue.team1} and ${tok('T2')} has ${issue.team2}.`;
                case 'attSplit':
                    return `ATT can differ by 1 at most: ${tok('T1')} has ${issue.team1} and ${tok('T2')} has ${issue.team2}.`;
                case 'tooManyGK':
                    return `${tok(issue.team)} has ${issue.count} GK (max ${issue.max}).`;
                case 'tooManyDEF':
                    return `${tok(issue.team)} has ${issue.count} DEF (max ${issue.max}).`;
                case 'fewKeepers':
                    return `${tok(issue.team)} has no GK and ${issue.capable} of the ${issue.needed} emergency keepers it needs.`;
            }
        },

        showAnalysis: 'Full Analysis',
        hideAnalysis: 'Hide Analysis',

        // The analysis in words first; the bars and the score, explained, below.
        inWords: 'In words',
        lead: {
            balance: 'Balance',
            power: 'Power',
            rating: 'Rating',
            attributes: 'Attributes',
            keepers: 'Keepers',
            att: 'ATT',
            cover: 'Positions',
            links: 'Links',
            mates: 'Teammates',
        },
        balanceSentence: (label: BalanceLabel, score: number): string =>
            `${BALANCE_SENTENCE[label]} Score ${signed(score)}: the higher, the more even.`,
        // Who knows whom from a team, side by side (Sprint 11). Without amounts in privacy mode.
        matesSentence: (
            sides: { label: TeamLabel; groups: { team: string | null; names: string[] }[]; plus: string | null }[],
            each: string | null,
        ): string => {
            const side = (entry: (typeof sides)[number]) =>
                `on ${tok(entry.label)}, ${entry.groups.map((group) => `${list(group.names)}${group.team ? `, from ${group.team}` : ''}`).join(', and ')}${entry.plus ? ` (+${entry.plus} Power)` : ''}`;
            const text = sides.map(side).join('; ');
            const rule = each ? `Each pair of teammates on the same side adds ${each} Power.` : 'Each pair of teammates on the same side adds a little Power.';
            return `${text.charAt(0).toUpperCase()}${text.slice(1)}. ${rule}`;
        },
        mateTitle: (entries: { team: string; others: string[] }[]): string =>
            entries.map((entry, index) => `${index === 0 ? 'Plays' : 'and'} at ${entry.team} with ${list(entry.others)}`).join(', '),
        // Power (2/12): each one's rating, moved a little by the attributes. «Stronger» means this.
        powerSentence: (diff: string, favors: Favors, totals: readonly [string, string] | null): string => {
            const detail = totals ? ` (${totals[0]} to ${totals[1]})` : '';
            const what = ' Power is each one’s rating, a little more or less by their attributes.';
            if (favors === 'Even') return `Both teams have the same Power${detail}.${what}`;
            return `${tok(favors)} is stronger: ${diff} more Power${detail}.${what}`;
        },
        ratingSentence: (diff: number, favors: Favors, totals: readonly [number, number] | null): string => {
            const detail = totals ? ` (${totals[0]} to ${totals[1]})` : '';
            if (favors === 'Even') return `Both teams add up to the same rating${detail}.`;
            return `${tok(favors)} adds up to ${diff} more rating ${diff === 1 ? 'point' : 'points'}${detail}.`;
        },
        attributesSentence: (team1: string[], team2: string[], even: string[]): string => {
            const parts: string[] = [];
            if (team1.length > 0) parts.push(`${tok('T1')} is better at ${list(team1)}`);
            if (team2.length > 0) parts.push(team1.length > 0 ? `${tok('T2')} at ${list(team2)}` : `${tok('T2')} is better at ${list(team2)}`);
            if (parts.length === 0) return 'Even in every attribute.';
            return `${parts.join('; ')}.${even.length > 0 ? ` Even in ${list(even)}.` : ''}`;
        },
        keepersEach: 'Each team has its GK.',
        /** A team without a GK: who keeps goal well by name, the others counted. */
        keepersTeam: (label: TeamLabel, gkCount: number, good: string[], others: string[], needed: number): string => {
            if (gkCount === 1) return `${tok(label)} has its GK.`;
            if (gkCount > 1) return `${tok(label)} has ${gkCount} GK.`;
            const capable = good.length + others.length;
            if (capable === 0) return `${tok(label)} has no GK and nobody who can keep goal (it needs ${needed}).`;
            if (capable < needed) {
                return `${tok(label)} has no GK, and only ${list([...good, ...others])} can keep goal (it needs ${needed}).`;
            }
            if (good.length > 0) {
                const rest = others.length > 0 ? `, and ${others.length} more can if needed` : '';
                return `${tok(label)} has no GK: ${list(good)} ${good.length === 1 ? 'keeps' : 'keep'} goal well${rest}.`;
            }
            return capable <= 3
                ? `${tok(label)} has no GK: ${list(others)} can keep goal, none of them well.`
                : `${tok(label)} has no GK: ${capable} can keep goal, none of them well.`;
        },
        attSentence: (team1: number, team2: number): string => `${tok('T1')} has ${team1} and ${tok('T2')} has ${team2}.`,
        /** A team without a DEF or an ATT as main position: who covers it, if anyone. */
        coverSentence: (label: TeamLabel, role: CoverRole, second: string[]): string =>
            second.length > 0
                ? `${tok(label)} has no ${role}: ${list(second)} also ${second.length === 1 ? 'plays' : 'play'} ${role}.`
                : `${tok(label)} has no ${role}, and nobody there plays it as second position.`,
        /**
         * Defense and attack by side, second positions at ½ (17/12): only where one side has more than
         * the free half over the other. `more` is that side's weight, `less` the other's.
         */
        rolesSentence: (entries: { label: TeamLabel; role: CoverRole; more: string; less: string }[]): string => {
            const sides = entries.map(
                ({ label, role, more, less }) => `${tok(label)} ${role === 'DEF' ? 'defends' : 'attacks'} more: ${more} to ${less}.`,
            );
            const roles = [...new Set(entries.map((entry) => entry.role))].join(' or ');
            return `${sides.join(' ')} Each ${roles} counts 1, and someone who plays ${roles} as second position, ½.`;
        },
        linksSentence:(wantsMet: number, wantsTotal: number, avoidsMet: number, avoidsTotal: number): string => {
            const parts: string[] = [];
            if (wantsTotal > 0) parts.push(`Wants kept: ${wantsMet} of ${wantsTotal}, playing together.`);
            if (avoidsTotal > 0) parts.push(`Avoids kept: ${avoidsMet} of ${avoidsTotal}, playing apart.`);
            return parts.length > 0 ? parts.join(' ') : 'No wants or avoids between these ten.';
        },
        // With privacy mode the avoids stay out of sight (Sprint 8).
        wantsSentence: (wantsMet: number, wantsTotal: number): string =>
            wantsTotal > 0 ? `Wants kept: ${wantsMet} of ${wantsTotal}, playing together.` : 'No wants between these ten.',
        avoidInChainPrivate: 'An avoid clashes with the mutual wants, which put both players in the same team.',
        avoidsBrokenPrivate: (count: number): string =>
            count === 1 ? 'An avoid could not be kept.' : `${count} avoids could not be kept.`,
        oneWaySplit: (penalty: number): string =>
            `To even the teams, these one-way wants were split (${penalty} points off each):`,
        // What keeping one would have cost (2/12): the best split with the two together.
        keptTogether: (cost: string, penalty: number, label: BalanceLabel): string =>
            `Together it cost ${cost} points (the want is worth ${penalty}), and it was ${balance[label].toLowerCase()}.`,
        keptTogetherTie: (penalty: number, label: BalanceLabel): string =>
            `Together it cost the same as the want (${penalty} points), and it was ${balance[label].toLowerCase()}: this split won the tie-break.`,
        keptTogetherNone: 'Together, no split kept every rule.',
        wantsTogether: 'Together',
        avoidsApart: 'Apart',

        comparison: '{T1} vs {T2}',
        comparisonHelp: 'Each bar leans toward the team that is stronger in it; the longer the bar, the bigger the gap.',
        rating: 'Rating',
        even: 'Even',

        scoreTitle: 'How the score is computed',
        scoreHelp:
            'It starts at 100 and loses points for every gap between the teams; a few rules add or take a little. The higher, the more even: 70 or more is very even, 40 or more even, 0 or more playable.',
        scoreStart: 'Starts at',
        scorePower: 'Power gap',
        scoreStyles: 'Styles',
        scoreStylesHelp: 'each attribute’s gap, by its importance',
        scoreKeepers: 'Emergency keepers',
        scoreKeepersHelp: '+4 for each good one, −12 for each one missing',
        scoreAtt: 'ATT spread',
        scoreAttHelp: 'how evenly the ATT are shared',
        scoreWants: 'One-way wants split',
        scoreCover: 'Teams without DEF or ATT cover',
        // Defense and attack by side (17/12): the gap past the free half, times its weight.
        scoreRoles: 'Uneven defense and attack',
        scoreRolesHelp: (excess: string, points: number): string => `${excess} of gap past the ½, × ${points}`,
        // The owner's side, about 1 point of Power weaker (2/12): what it lacks, times its weight.
        scoreOwner: 'Owner bias margin',
        scoreOwnerHelp: (short: string, wanted: number, points: number): string => `${short} Power short of ${wanted}, × ${points}`,
        scoreOwnerNone: (wanted: number, points: number): string => `no margin (it asks for ${wanted} of Power), × ${points}`,
        scoreTimes: (value: string, weight: number): string => `${value} × ${weight}`,
        scoreShort: {
            power: 'the Power gap',
            styles: 'the styles',
            keepers: 'emergency keepers',
            att: 'ATT spread',
            wants: 'one-way wants',
            cover: 'DEF/ATT cover',
            roles: 'defense and attack by side',
            owner: 'the owner bias margin',
        },
        scoreNoEffect: (items: string[]): string => `No effect this time: ${list(items)}.`,
        scoreTotal: 'Score',
        // The score is how even; the preferences only rank the splits (2/12).
        scoreWithPreferences: 'With preferences',
        scoreWithPreferencesHelp: 'the app picks the highest split',

        showSecond: 'Show Second Option',
        hideSecond: 'Hide Second Option',
        second: 'Second Option',
        secondReason: 'Next best split under the same rules. Ranking: the score with preferences, then social satisfaction, then rating gap.',
        secondGivesUp: (items: string[]): string => `It is more even, but ${list(items)}.`,
        givesUp: {
            wants: (count: number): string => (count === 1 ? 'splits 1 one-way want' : `splits ${count} one-way wants`),
            cover: (count: number): string =>
                count === 1 ? 'leaves 1 team without DEF or ATT cover' : `leaves ${count} teams without DEF or ATT cover`,
            roles: 'leaves defense or attack more uneven',
            owner: 'leaves less owner bias margin',
        },
        noSecond: 'No second option available under current constraints.',
        scoreDelta: 'Score',
        ratingDiffDelta: 'Rating diff',
        socialDelta: 'Social',
        movedTo: (label: TeamLabel) => `Moves to ${tok(label)}`,
        noSwaps: 'No swaps',
        copySecond: 'Copy Second Option',
    },

    // Matches as they were played (Sprint 9): the list, and a match built or changed by hand.
    matches: {
        title: 'Matches',
        newMatch: '+ New Match',
        logMatch: 'Log Match',
        viewMatch: 'View Match',
        loading: 'Fetching the matches…',
        opening: 'Opening the match…',
        empty: 'No matches yet.',
        emptyHint: 'Log one with + New Match, or from the teams with Log Match.',
        unsupported: 'The backend in use does not save matches yet.',
        notFound: 'That match is not here anymore.',
        weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        won: (side: TeamLabel, winner: number, loser: number) => `${tok(side)} won ${winner}–${loser}`,
        draw: (goals: number) => `Draw ${goals}–${goals}`,
        noResult: 'No result yet',
        open: (day: string) => `Open the match of ${day}`,
        deleteMatch: (day: string) => `Delete the match of ${day}`,
        count: (total: number) => (total === 1 ? '1 match' : `${total} matches`),

        newTitle: 'New match',
        origin: {
            app: 'Teams by the app',
            edited: 'Teams by the app, changed by hand',
            manual: 'Teams built by hand',
        } as Record<MatchOrigin, string>,
        date: 'Date',
        group: 'Group',
        noGroup: 'No group',
        result: 'Result',
        goalsOf: (name: string) => `Goals of ${name}`,
        addPlayers: 'Add players',
        search: 'Search a player to add',
        noOneFound: 'Nobody by that name',
        allIn: 'Already in the match',
        addTo: (name: string) => `Add to ${name}`,
        keeper: 'In goal',
        rotate: 'They rotate',
        keeperTag: 'in goal',
        nobodyYet: 'Nobody yet',
        move: (nickname: string) => `Move ${nickname} to the other team`,
        remove: (nickname: string) => `Take ${nickname} out`,
        goals: 'Goals',
        positives: 'Positives',
        positivesHint: 'A goal pass, a good tackle, a good play',
        negatives: 'Negatives',
        negativesHint: 'To blame for a goal, a bad attitude',
        // Picking the players of a saved match (1/12).
        pickThem: 'Pick these players',
        leftGone: (nickname: string) => `${nickname} (no longer in the list)`,
        leftInactive: (nickname: string) => `${nickname} (inactive)`,
        leftFull: (nickname: string) => `${nickname} (there were 10 already)`,
        leftOut: (who: string[]) => `Left out: ${list(who)}.`,
        less: (what: string, nickname: string) => `One less: ${what}, ${nickname}`,
        more: (what: string, nickname: string) => `One more: ${what}, ${nickname}`,
        // Positives and negatives (17/12): a tap adds one, holding takes one back.
        tally: (kind: 'positives' | 'negatives', nickname: string, value: number): string =>
            `${kind === 'positives' ? 'Positives' : 'Negatives'} of ${nickname}: ${value}. Tap to add one; hold to take one back.`,
        tallyHint: 'Tap to add one · hold (or right click) to take one back',
        scorers: (named: number, total: number) => `Goals with a name: ${named} of ${total}`,
        // Own goals (18/12): offered only while a side has goals with no name; the other side's
        // players are the ones who could have scored it.
        ownGoalAsk: 'Own goal?',
        ownGoalWho: (side: string): string => `Who from ${side} scored it?`,
        ownGoalPick: (nickname: string): string => `Own goal by ${nickname}`,
        ownGoalTag: (count: number): string => (count === 1 ? 'own goal' : `${count} own goals`),
        ownGoalRemove: (nickname: string): string => `Take back an own goal by ${nickname}`,

        // Kinds of match, and the bench (1/12).
        kind: 'Type',
        kinds: { mix: 'Mix', friendly: 'Friendly', tournament: 'Tournament' } as Record<MatchKind, string>,
        teams: 'Teams',
        pickTeam: 'Pick a team',
        teamPick: (side: 1 | 2): string => (side === 1 ? 'One team' : 'The other team'),
        ourTeam: 'Your team',
        versus: 'vs',
        rival: 'Rival',
        rivalPlaceholder: 'Who you played',
        tournamentName: 'Tournament',
        tournamentPlaceholder: 'Its name, if it has one',
        rivalNote: 'Of the rival, only the name and its goals are noted.',
        hiddenSide: (count: number) =>
            count === 1
                ? 'The one on the other side is not saved: a tournament notes only your team.'
                : `The ${count} on the other side are not saved: a tournament notes only your team.`,
        squad: (count: number) => `Add the squad (${count})`,
        toBench: (nickname: string) => `Send ${nickname} to the bench`,
        toStarters: (nickname: string) => `Make ${nickname} a starter`,
        benchTag: 'bench',

        measureTitle: 'How even it is',
        needsFive: (team1: number, team2: number) =>
            `The analysis needs 5 per team: ${tok('T1')} has ${team1} and ${tok('T2')} has ${team2}.`,
        needsFiveStarters: (team1: number, team2: number) =>
            `The analysis needs 5 starters per team: ${tok('T1')} has ${team1} and ${tok('T2')} has ${team2}.`,
        notMeasured: 'A tournament is not measured: that takes both teams.',
        brokenTitle: (count: number) => (count === 1 ? 'This split breaks a rule' : `This split breaks ${count} rules`),
        manualBrokenNote: 'This split breaks them',

        save: 'Save Match',
        needsPlayers: 'Add at least one player to each team.',
        needsDate: 'Pick the day it was played.',
        needsTeams: 'Pick both teams.',
        needsOtherTeam: 'Pick two different teams.',
        needsOurTeam: 'Pick your team.',
        needsRival: 'Write who you played.',
        needsOurPlayers: 'Add at least one player to your team.',
        score: (team1: number, team2: number) => `${team1}–${team2}`,
        waits: 'Matches wait for the players to load from Google Sheets',
        deleteTitle: 'Delete match?',
        deleteMessage: 'This removes the match and its goals from this app and from the sheet.',
        deleteLabel: 'Delete',
    },

    // The stats (Sprint 10, 2/12): their own screen, from the matches with a result.
    stats: {
        title: 'Stats',
        dates: 'Dates',
        filterByDates: 'Filter by dates',
        filterByKind: 'Filter by type',
        ranges: { all: 'All time', month: 'This month', year: 'This year', between: 'Between dates' } as Record<DateRange, string>,
        from: 'From',
        to: 'To',
        kinds: { all: 'All', mix: 'Mixes only', friendly: 'Friendlies only', tournament: 'Tournaments only' } as Record<KindFilter, string>,
        span: (matches: number, players: number) => `${count(matches, 'match', 'matches')} · ${count(players, 'player', 'players')}`,
        partsLabel: 'What to see',
        parts: { players: 'Players', teams: 'Teams', app: 'The app' },
        none: 'No match with a result in what you picked.',

        // The players.
        sortPlayers: 'Sort the players',
        sorts: { won: 'Won', played: 'Matches', goals: 'Goals', aporte: 'Impact', keeper: 'In goal' } as Record<PlayerSort, string>,
        fewer: (min: number) => `With fewer than ${min} matches`,
        fewerInGoal: (min: number) => `With fewer than ${min} in goal`,
        noKeepers: 'Nobody kept goal fixed in these matches.',
        line: (played: number, won: number, goals: number) =>
            `${count(played, 'match', 'matches')} · won ${won} · ${count(goals, 'goal', 'goals')}`,
        keeperLine: (played: number, conceded: number, clean: number) =>
            `${played} in goal · let in ${conceded} · ${count(clean, 'clean sheet', 'clean sheets')}`,
        ofPlayed: (part: number, whole: number) => `${part} of ${whole}`,
        perMatch: 'a match',
        rate: (value: number) => value.toFixed(1),
        aporte: (n: number) => (n > 0 ? `+${n}` : signed(n)),
        names: (items: string[]) => (items.length > 3 ? `${items.slice(0, 3).join(', ')} and ${items.length - 3} more` : list(items)),
        leadWon: (names: string, many: boolean, won: number, played: number) =>
            many ? `${names} won the most: ${won} of ${played} each.` : `${names} won the most: ${won} of ${played}.`,
        leadGoals: (names: string, many: boolean, goals: number, played: number) =>
            many ? `${names} scored the most: ${goals} each.` : `${names} scored the most: ${goals} in ${count(played, 'match', 'matches')}.`,
        leadAporte: (names: string, many: boolean, aporte: string, played: number) =>
            many ? `${names} had the most impact: ${aporte} each.` : `${names} had the most impact: ${aporte} in ${count(played, 'match', 'matches')}.`,
        leadKeeper: (names: string, many: boolean, rate: string, played: number, clean: number) =>
            many
                ? `In goal, ${names} let in the fewest: ${rate} a match in ${played} each.`
                : `In goal, ${names} let in the fewest: ${rate} a match in ${played}${clean ? `, with ${count(clean, 'clean sheet', 'clean sheets')}` : ''}.`,

        // One player, or one team.
        record: (played: number, won: number, drawn: number, lost: number) => `Played ${played}: ${results(won, drawn, lost)}.`,
        streak: (result: Result, times: number) =>
            ({ won: `Won the last ${times} in a row.`, drawn: `Drew the last ${times} in a row.`, lost: `Lost the last ${times} in a row.` })[result],
        // Own goals (18/12) beside the goals, never among them.
        goals: (goals: number, ownGoals = 0): string => {
            const own = count(ownGoals, 'own goal', 'own goals');
            if (goals === 0) return ownGoals === 0 ? 'No goals.' : `Scored ${own}.`;
            return `Scored ${count(goals, 'goal', 'goals')}${ownGoals > 0 ? ` and ${own}` : ''}.`;
        },
        ownGoalsIn: (ownGoals: number): string => count(ownGoals, 'own goal', 'own goals'),
        points: (positives: number, negatives: number, aporte: string) =>
            `${count(positives, 'positive', 'positives')} and ${count(negatives, 'negative', 'negatives')}: impact ${aporte}.`,
        noPoints: 'No positives or negatives.',
        inGoal: (played: number, conceded: number, clean: number) =>
            `In goal, fixed, in ${played}: let in ${conceded}${clean ? `, with ${count(clean, 'clean sheet', 'clean sheets')}` : ''}.`,
        partners: (names: string, many: boolean, won: number, together: number) =>
            many ? `Won the most with ${names}: ${won} of ${together} together with each.` : `Won the most with ${names}: ${won} of ${together} together.`,
        partnersHint: 'In mixes, with 3 matches together or more.',
        matchesTitle: 'Matches',
        result: (result: Result, own: number, other: number) =>
            ({ won: `Won ${own}–${other}`, drawn: `Drew ${own}–${other}`, lost: `Lost ${own}–${other}` })[result],
        goalsIn: (goals: number) => count(goals, 'goal', 'goals'),

        // The teams.
        teamsNone: 'No team played a friendly or a tournament in what you picked.',
        tally: (played: number, won: number, drawn: number, lost: number) =>
            `${count(played, 'match', 'matches')}: ${results(won, drawn, lost)}`,
        teamGoals: (goalsFor: number, goalsAgainst: number) => `${goalsFor} for and ${goalsAgainst} against`,
        teamScored: (goalsFor: number, goalsAgainst: number) => `Scored ${count(goalsFor, 'goal', 'goals')} and let in ${goalsAgainst}.`,
        versusTitle: 'Against',
        cupsTitle: 'Tournaments',
        noCupName: 'No name',
        teamPlayersTitle: 'Its players',
        teamPlayerLine: (played: number, goals: number) => `${count(played, 'match', 'matches')} · ${count(goals, 'goal', 'goals')}`,
        openTeam: (name: string) => `See ${name}`,
        openPlayer: (nickname: string) => `See ${nickname}`,

        // Is the app right?
        appTitle: 'Is the app right?',
        appIntro: 'What each mix and each friendly measured, with its starters (the bench does not count), against how it ended. Measured again by today’s generator, with the players as they were that day.',
        appNone: 'No mix or friendly with a result and 5 starters against 5 in what you picked.',
        appFew: (matches: number) => `With ${count(matches, 'match', 'matches')} it is too soon to tell: about 20 will show it better.`,
        appRule: (gap: number) =>
            `Even: a draw, or a gap of up to ${gap} goals. It is right when it said even (or playable) and it ended even, or when it said uneven and the stronger side won by more than ${gap}. The stronger side has more Power: rating and attributes added up, as for the owner bias.`,
        unmeasured: (times: number) => `${count(times, 'match is', 'matches are')} not measured: the starters were not 5 against 5.`,
        appTotal: (right: number, total: number) => `In all, it was right in ${right} of ${total}.`,
        byGroup: (group: AppGroup, right: number, total: number) =>
            `${{ app: 'With the app’s teams', edited: 'With the app’s teams changed by hand', manual: 'With mixes built by hand', friendly: 'In friendlies' }[group]}, it was right in ${right} of ${total}.`,
        byLevel: (label: string, right: number, total: number, uneven: number, even: number, upset: number) => {
            const misses = [
                uneven ? `${count(uneven, 'ended uneven', 'ended uneven')}` : '',
                even ? `${count(even, 'ended even', 'ended even')}` : '',
                upset ? `in ${upset} the other side won` : '',
            ].filter(Boolean);
            return `When it said “${label}”, it was right in ${right} of ${total}${misses.length ? `; ${list(misses)}` : ''}.`;
        },
        stronger: (won: number, drawn: number, lost: number) => `The stronger side won ${won}, drew ${drawn} and lost ${lost}.`,
        samePower: (times: number) => `In ${times}, both had the same Power.`,
        favoring: 'favoring',
        verdicts: { right: 'right', uneven: 'ended uneven', even: 'ended even', upset: 'the other won' } as Record<Verdict, string>,
        openMatch: (day: string) => `Open the match of ${day}`,
    },

    // Written by the store when something happens, in the language of that moment.
    store: {
        missingUrl: 'Missing VITE_APPS_SCRIPT_URL. Add it to .env (local) or to the Vercel environment variables.',
        duplicateIds: (list: string) =>
            `Duplicate player ids in Google Sheets: ${list}. Only the first row is shown; give each row its own id.`,
        duplicateId: (id: string, firstRow: number, row: number) => `id ${id} (rows ${firstRow} and ${row})`,
        missingIds: (rows: string) =>
            `Players without id in Google Sheets (rows ${rows}). Add an id in the sheet before editing them here.`,
        httpStatus: (status: number) => `Apps Script returned HTTP ${status}.`,
        keyRefused: 'The access key was refused. Enter it again and retry.',
        answered: (text: string) => `Apps Script answered: ${text || '(empty response)'}`,
        timeout: (seconds: number) => `Apps Script did not answer within ${seconds}s.`,
        couldntClear: (label: string) => `Couldn't clear ${CLEARED[label] ?? label} in Google Sheets.`,
        noValidPlayers: 'No valid players found in Google Sheets',
        teamsError: 'Error loading teams catalog from Google Sheets',
        couldntRefresh: (detail: string) =>
            `Couldn't refresh from Google Sheets. ${detail} Showing the copy saved on this device; editing waits for a fresh read.`,
        couldntLoad: (detail: string) => `Error loading data from Google Sheets. ${detail}`,
        couldntAdd: (nickname: string) => `Couldn't save new player "${nickname}" to Google Sheets.`,
        couldntUpdate: (nickname: string) => `Couldn't save changes to "${nickname}" in Google Sheets.`,
        couldntDelete: (label: string) => `Couldn't delete "${label}" in Google Sheets.`,
        rowWithoutId: 'This row has no id in Google Sheets. Delete it there, or add an id first.',
        groupsError: 'Error loading groups from Google Sheets',
        couldntAddTeam: (name: string) => `Couldn't save the new team "${name}" to Google Sheets.`,
        couldntAddGroup: (name: string) => `Couldn't save the new group "${name}" to Google Sheets.`,
        couldntLoadMatches: (detail: string) => `Error loading matches from Google Sheets. ${detail}`,
        couldntSaveMatch: (day: string) => `Couldn't save the match of ${day} to Google Sheets.`,
        couldntDeleteMatch: (day: string) => `Couldn't delete the match of ${day} in Google Sheets.`,
    },
};

export type Dict = typeof en;
