// Castellano rioplatense: voseo, y con x para nombrar personas (jugadorxs, elegidxs), porque en los
// grupos juegan personas de distintas identidades (25/11). Los roles quedan con sus
// códigos (GK, DEF, MID, ATT, FLEX), que son los de la planilla.
import type { Attributes, BalanceLabel, FallbackCause, HardRule, RuleIssue, TeamLabel } from '../types/index.ts';
import type { Result } from '../utils/stats.ts';
import type { Dict } from './en.ts';

// Los dos equipos se llaman por el color de la pechera (25/11): T1 es ROJO y T2, NEGRO, sin artículo.
const team = (label: TeamLabel): string => (label === 'T1' ? 'ROJO' : 'NEGRO');

/** Where a sentence names a side: the result draws {T1} and {T2} as the names, in their colours. */
const tok = (label: TeamLabel): string => (label === 'T1' ? '{T1}' : '{T2}');


/** "a", "a y b", "a, b y c". */
const list = (items: string[]): string =>
    items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;

/** A whole number with a real minus sign when negative. */
const signed = (n: number): string => (n < 0 ? `\u2212${-n}` : String(n));

/** "1 partido", "3 partidos". */
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** "gan\u00f3 2, empat\u00f3 1 y perdi\u00f3 3", sin lo que es 0. */
const results = (won: number, drawn: number, lost: number): string =>
    list([won ? `gan\u00f3 ${won}` : '', drawn ? `empat\u00f3 ${drawn}` : '', lost ? `perdi\u00f3 ${lost}` : ''].filter(Boolean));

const BALANCE_SENTENCE: Record<BalanceLabel, string> = {
    highlyBalanced: 'Los equipos están muy parejos.',
    balanced: 'Los equipos están parejos.',
    playable: 'Se puede jugar, pero un equipo es algo más fuerte.',
    imbalanced: 'Los equipos están desparejos: uno es claramente más fuerte.',
    veryImbalanced: 'Los equipos están muy desparejos: uno es muy superior.',
};

const attributes: Record<keyof Attributes, string> = {
    shooting: 'Remate',
    control: 'Control',
    passing: 'Pase',
    defense: 'Marca',
    pace: 'Velocidad',
    vision: 'Visión',
    grit: 'Garra',
    stamina: 'Aire',
};

const balance: Record<BalanceLabel, string> = {
    highlyBalanced: 'Muy parejo',
    balanced: 'Parejo',
    playable: 'Jugable, pero desparejo',
    imbalanced: 'Desparejo',
    veryImbalanced: 'Muy desparejo',
};

// Where each level starts and ends, by the score (1/12).
const balanceRange: Record<BalanceLabel, string> = {
    highlyBalanced: '70 o más',
    balanced: '40 a 69',
    playable: '0 a 39',
    imbalanced: '−1 a −100',
    veryImbalanced: 'menos de −100',
};

const rules: Record<HardRule, string> = {
    avoids: 'Avoids',
    wants: 'Wants mutuos',
    ownerBias: 'Owner bias',
    roleSpread: 'Reparto de ATT y DEF',
    roleLimits: 'Límites de GK y DEF',
};

const CLEARED: Record<string, string> = {
    'all links': 'los links',
    'positive links': 'los wants',
    'negative links': 'los avoids',
};

export const es: Dict = {
    common: {
        cancel: 'Cancelar',
        confirm: 'Confirmar',
        retry: 'Reintentar',
        close: 'Cerrar',
        team,
        attributes,
        decimalMark: ',',
    },

    lang: {
        label: 'Idioma',
        english: 'Inglés',
        spanish: 'Castellano',
    },

    nav: {
        label: 'Pantallas',
        players: 'Jugadorxs',
        matches: 'Partidos',
        stats: 'Estadísticas',
    },

    page: {
        title: 'Jugadorxs',
        addPlayer: '+ Sumar jugadorx',
        addPlayerWaits: 'Primero tienen que cargar lxs jugadorxs desde Google Sheets',
        selected: 'elegidxs',
        clear: 'Limpiar',
        clearSelection: 'Limpiar selección',
        clearFilters: 'Limpiar filtros',
        clearWants: 'Borrar wants',
        clearAvoids: 'Borrar avoids',
        clearLinks: 'Borrar links',
        generate: 'Armar equipos',
        dismissError: 'Cerrar aviso',
        loading: 'Trayendo el plantel…',
        empty: 'Todavía no hay jugadorxs.',
        emptyHint: 'Los datos vienen de Google Sheets. Podés sumar jugadorxs acá o editar la planilla.',
        noMatch: 'Ningunx jugadorx coincide con la búsqueda y los filtros.',
        noMatchFiltered: 'Probá con otro comienzo de nombre o con otro filtro de rol o score.',
        noMatchSorted: 'Probá cambiando la búsqueda, el filtro o el orden.',
        updating: 'Actualizando desde Google Sheets...',
        savedCopyRefresh: 'Copia guardada · Actualizar',
        showing: (shown, total) => `${shown} de ${total} jugadorxs`,
        total: (total) => `Total: ${total} jugadorxs`,
        inactiveTotal: (total) => `Inactivxs: ${total}`,
        selectExactly: (selected) => `Elegí exactamente 10 jugadorxs. Elegidxs: ${selected}`,
        couldNotGenerate: 'No se pudieron armar equipos válidos. Revisá los roles y quién puede atajar.',
    },

    confirm: {
        deleteTitle: '¿Borrar jugadorx?',
        deleteMessage: 'Se borra de la app y de la planilla.',
        deleteLabel: 'Borrar',
        linksTitle: '¿Borrar los links?',
        linksMessage: 'Se borran todos los wants y los avoids de todxs lxs jugadorxs.',
        linksLabel: 'Borrar links',
        wantsTitle: '¿Borrar los wants?',
        wantsMessage: 'Se borran los wants de todxs lxs jugadorxs.',
        wantsLabel: 'Borrar wants',
        avoidsTitle: '¿Borrar los avoids?',
        avoidsMessage: 'Se borran los avoids de todxs lxs jugadorxs.',
        avoidsLabel: 'Borrar avoids',
    },

    controls: {
        search: 'Buscar jugadorxs por apodo o nombre',
        role: 'Rol',
        score: 'Score',
        team: 'Equipo',
        group: 'Grupo',
        sort: 'Orden',
        all: 'Todos',
        // «Partidos» (1/12) is the order on opening, by the matches each one plays; «Creación», the order they were added in. Short, so it fits a third of a 360 px phone.
        sortPlayed: 'Partidos',
        sortDefault: 'Creación',
        sortSelected: 'Elegidxs',
        sortScore: 'Score',
        sortPosition: 'Puesto',
        sortShirt: 'Camiseta',
        sortTeam: 'Equipo',
        inactive: 'Inactivxs',
        noTeam: 'Sin equipo',
        noGroup: 'Sin grupo',
        filterByRole: 'Filtrar por rol',
        filterByScore: 'Filtrar por score',
        filterByTeam: 'Filtrar por equipo',
        filterByGroup: 'Filtrar por grupo',
        sortPlayers: 'Ordenar jugadorxs',
        highToLow: 'Score: de mayor a menor',
        lowToHigh: 'Score: de menor a mayor',
    },

    card: {
        select: (nickname) => `Elegir a ${nickname}`,
        edit: 'Editar',
        editPlayer: (nickname) => `Editar a ${nickname}`,
        delete: 'Borrar',
        deletePlayer: (nickname) => `Borrar a ${nickname}`,
        secondRole: (role) => `Segundo puesto: ${role}`,
        age: (years, exact) => (exact ? `${years} años` : `~${years} años`),
    },

    notices: {
        dismissWarning: 'Cerrar aviso',
        dismissSyncErrors: 'Cerrar errores de guardado',
        manyFailed: (count) => `${count} cambios no se pudieron guardar en Google Sheets.`,
        unsavedOnlyHere: 'Lo que no se guardó vive solo en esta pestaña hasta que un reintento funcione.',
        saving: 'Guardando...',
        loadingSheet: 'Cargando desde Google Sheets',
    },

    gate: {
        title: 'Entrar con código',
        idle: 'Hacé el gol para entrar',
        goal: 'Gol',
        saved: 'Atajada. Ese no es el código.',
        post: 'Palo. No hubo respuesta, probá de nuevo.',
        refused: 'Tu código ya no entra: escribilo de nuevo.',
        unsaved: 'El código está bien, pero este navegador no deja guardarlo.',
        scene: 'Unx arquerx en su línea, esperando un penal',
        keyLabel: 'Código de acceso',
        keyPlaceholder: 'Código',
        shoot: 'Patear',
        close: 'Volver a la demo',
    },

    demo: {
        chip: 'Demo',
        enterLabel: 'Demo con datos inventados. Entrar con código',
        note: 'Demo con jugadorxs, caras y partidos inventados: probá todo, no se guarda nada. La versión real pide código.',
        enter: 'Entrar con código',
        hideNote: 'Ocultar este aviso',
        close: 'Cerrar y volver a la demo',
        closeTitle: '¿Cerrar tu app en este dispositivo?',
        closeText: 'Este dispositivo olvida el código y tu copia, y vuelve a la demo. Para volver a entrar vas a necesitar el código y señal.',
        closeConfirm: 'Cerrar',
        closeBlocked: 'Todavía se está guardando algo, o algo no se pudo guardar. Esperá, o reintentalo, antes de cerrar.',
        ok: 'Entendido',
    },

    form: {
        newPlayer: 'Jugadorx nuevx',
        nickname: 'Apodo',
        nicknameBlank: 'El apodo no puede quedar vacío',
        name: 'Nombre o descripción',
        photoUpload: 'Subir',
        photoChange: 'Cambiar',
        photoAlt: 'Vista previa',
        photoTooHeavy: 'La foto pesa demasiado para Sheets. Probá con otra.',
        photoUnreadable: 'No se puede leer esta imagen. Usá un JPG o un PNG.',
        shirtNumber: 'Camiseta',
        teams: 'Equipos',
        teamsSelected: (count) => (count === 1 ? '1 elegido' : `${count} elegidos`),
        teamsLoading: 'Cargando equipos...',
        teamsEmpty: 'Todavía no hay equipos cargados',
        teamSelected: 'Elegido',
        teamAdd: 'Sumar',
        teamIsMain: (name) => `${name} es el equipo principal`,
        teamSetMain: (name) => `Poner ${name} como equipo principal`,
        position: 'Puesto',
        secondPosition: 'Segundo puesto',
        goalkeeper: '¿Ataja?',
        gkGood: 'Bien',
        gkLow: 'Poco',
        gkNo: 'No',
        rating: 'Rating',
        suggested: 'sugerido',
        attributes: 'Atributos',
        level: { low: 'bajo', mid: 'medio', high: 'alto' },
        wants: 'Quiere jugar con',
        avoids: 'Evita jugar con',
        wantsYou: (nickname) => `${nickname} quiere jugar con ellx`,
        avoidsYou: (nickname) => `${nickname} lx evita`,
        linksSearch: 'Buscar',
        linksNoMatch: 'Nadie con ese nombre',
        extraInfo: 'Más datos',
        save: 'Guardar cambios',
        add: 'Sumar jugadorx',
        active: 'Activx',
        activeHint: 'Apagado: no aparece en la lista ni se puede elegir. No se borra nada.',
        notes: 'Notas',
        notesHint: 'Solo para vos. Privacy mode las oculta.',
        birthDate: 'Nacimiento',
        birthDay: 'Día',
        birthMonth: 'Mes',
        birthYear: 'Año',
        birthPlaceholder: { day: 'DD', month: 'MM', year: 'AAAA' },
        birthDateInvalid: 'Revisá la fecha. Con el año alcanza.',
        age: (years, exact) => (exact ? `${years} años` : `unos ${years} años`),
        groups: 'Grupos',
        groupsEmpty: 'Todavía no hay grupos',
        newItem: '+ Nuevo',
        newTeam: 'Equipo nuevo',
        newGroup: 'Grupo nuevo',
        newTeamName: 'Nombre del equipo',
        newGroupName: 'Nombre del grupo',
        create: 'Crear',
        teamColor1: 'Color principal',
        teamColor2: 'Segundo color',
    },

    result: {
        title: 'Equipos',
        allRulesKept: 'Todas las reglas',
        fallback: 'Fallback',
        power: 'Power',
        copy: 'Copiar equipos',
        copied: 'Copiado',
        balance: 'Parejo',
        balanceLabel: balance,
        balanceRange,
        balanceLevels:
            'El nivel mira solo qué tan parejos son los equipos: no cuenta los wants de un solo lado, quién cubre DEF y ATT, la defensa y el ataque de cada lado ni el margen del owner bias. Los niveles: muy parejo, 70 o más; parejo, 40 a 69; jugable, 0 a 39; desparejo, −1 a −100; muy desparejo, menos de −100.',
        score: (score) => `Score ${signed(score)}`,
        powerDiff: (diff, favors) => `Power +${diff} para ${tok(favors)}`,
        powerEven: 'Power igual',
        social: 'Social',
        wantsKept: (met, total) => `Wants ${met}/${total}`,
        avoidsKept: (met, total) => `Avoids ${met}/${total}`,
        noLinks: 'No hay links entre ellxs',
        noWants: 'No hay wants entre ellxs',
        rules: 'Reglas',
        allKept: 'Todas se cumplen',
        brokenCount: (count) => (count === 1 ? 'Se rompió 1' : `Se rompieron ${count}`),
        strictNote: 'Ninguna regla fuerte se rompe',
        fallbackNote: 'El reparto que menos rompe',

        fallbackTitle: 'Ningún reparto cumple todas las reglas',
        why: 'Por qué',
        broken: 'Se rompió',
        kept: 'Se mantuvo',
        noSingleCause: 'No hay una sola causa: las reglas chocan cuando se combinan.',
        // From the one kept first (2/12): the text said «ceden en este orden», which read backwards.
        relaxOrder: 'Si chocan, se cuidan en este orden (la última es la primera que cede)',
        rule: rules,
        cause: (cause: FallbackCause): string => {
            switch (cause.kind) {
                case 'tooManyGK':
                    return `Hay ${cause.count} GK elegidxs y el máximo es ${cause.maxPerTeam} por equipo.`;
                case 'tooManyDEF':
                    return `Hay ${cause.count} DEF elegidxs y el máximo es ${cause.maxPerTeam} por equipo.`;
                case 'fewKeepers':
                    return `Hay ${cause.gkCount} GK elegidxs y solo ${cause.capable} arquerxs de emergencia: cada equipo sin GK necesita ${cause.neededPerTeam}.`;
                case 'wantsChain':
                    return `Los wants mutuos encadenan a ${cause.nicknames.length} jugadorxs (${cause.nicknames.join(', ')}) y en un equipo entran ${cause.teamSize}.`;
                case 'avoidInChain':
                    return `${cause.from} evita a ${cause.to}, pero los wants mutuos lxs encadenan en el mismo equipo.`;
            }
        },
        issue: (issue: RuleIssue): string => {
            switch (issue.kind) {
                case 'avoidTogether':
                    return issue.link.mutual
                        ? `${issue.link.from} y ${issue.link.to} se evitan y quedaron juntxs.`
                        : `${issue.link.from} evita a ${issue.link.to} y quedaron juntxs.`;
                case 'wantSplit':
                    return `${issue.link.from} y ${issue.link.to} quieren jugar juntxs y quedaron separadxs.`;
                case 'ownerOnStronger':
                    return `${issue.nickname} quedó en el equipo más fuerte (más Power: rating y atributos sumados).`;
                case 'defSplit':
                    return `Lxs 2 DEF van unx por equipo: ${tok('T1')} tiene ${issue.team1} y ${tok('T2')}, ${issue.team2}.`;
                case 'attSplit':
                    return `Lxs ATT pueden diferir en 1 como mucho: ${tok('T1')} tiene ${issue.team1} y ${tok('T2')}, ${issue.team2}.`;
                case 'tooManyGK':
                    return `${tok(issue.team)} quedó con ${issue.count} GK (máximo ${issue.max}).`;
                case 'tooManyDEF':
                    return `${tok(issue.team)} quedó con ${issue.count} DEF (máximo ${issue.max}).`;
                case 'fewKeepers':
                    return `${tok(issue.team)} no tiene GK y tiene ${issue.capable} de lxs ${issue.needed} arquerxs de emergencia que necesita.`;
            }
        },

        showAnalysis: 'Análisis completo',
        hideAnalysis: 'Ocultar análisis',

        inWords: 'En palabras',
        lead: {
            balance: 'Parejo',
            power: 'Power',
            rating: 'Rating',
            attributes: 'Atributos',
            keepers: 'Arquerxs',
            att: 'ATT',
            cover: 'Puestos',
            links: 'Links',
            mates: 'Se conocen',
        },
        balanceSentence: (label, score) => `${BALANCE_SENTENCE[label]} Score ${signed(score)}: cuanto más alto, más parejo.`,
        matesSentence: (sides, each) => {
            const side = (entry: (typeof sides)[number]) =>
                `en ${tok(entry.label)}, ${entry.groups.map((group) => `${list(group.names)}${group.team ? `, de ${group.team}` : ''}`).join(', y ')}${entry.plus ? ` (+${entry.plus} de Power)` : ''}`;
            const text = sides.map(side).join('; ');
            const rule = each ? `Cada par de compañerxs del mismo lado suma ${each} de Power.` : 'Cada par de compañerxs del mismo lado suma un poco de Power.';
            return `${text.charAt(0).toUpperCase()}${text.slice(1)}. ${rule}`;
        },
        mateTitle: (entries) =>
            entries.map((entry, index) => `${index === 0 ? 'Juega' : 'y'} en ${entry.team} con ${list(entry.others)}`).join(', '),
        powerSentence: (diff, favors, totals) => {
            const detail = totals ? ` (${totals[0]} a ${totals[1]})` : '';
            const what = ' El Power es el rating de cada unx, un poco más o menos según sus atributos.';
            if (favors === 'Even') return `Los dos equipos tienen el mismo Power${detail}.${what}`;
            return `${tok(favors)} es más fuerte: ${diff} más de Power${detail}.${what}`;
        },
        ratingSentence: (diff, favors, totals) => {
            const detail = totals ? ` (${totals[0]} a ${totals[1]})` : '';
            if (favors === 'Even') return `Los dos equipos suman el mismo rating${detail}.`;
            return `${tok(favors)} suma ${diff} ${diff === 1 ? 'punto' : 'puntos'} más de rating${detail}.`;
        },
        attributesSentence: (team1, team2, even) => {
            const parts: string[] = [];
            if (team1.length > 0) parts.push(`${tok('T1')} es mejor en ${list(team1)}`);
            if (team2.length > 0) parts.push(team1.length > 0 ? `${tok('T2')}, en ${list(team2)}` : `${tok('T2')} es mejor en ${list(team2)}`);
            if (parts.length === 0) return 'Iguales en todos los atributos.';
            return `${parts.join('; ')}.${even.length > 0 ? ` Iguales en ${list(even)}.` : ''}`;
        },
        keepersEach: 'Cada equipo tiene su GK.',
        keepersTeam: (label, gkCount, good, others, needed) => {
            if (gkCount === 1) return `${tok(label)} tiene su GK.`;
            if (gkCount > 1) return `${tok(label)} tiene ${gkCount} GK.`;
            const capable = good.length + others.length;
            if (capable === 0) return `${tok(label)} no tiene GK ni quien ataje (necesita ${needed}).`;
            if (capable < needed) {
                const can = capable === 1 ? 'puede' : 'pueden';
                return `${tok(label)} no tiene GK y solo ${can} atajar ${list([...good, ...others])} (necesita ${needed}).`;
            }
            if (good.length > 0) {
                const rest = others.length > 0 ? `; si hace falta, pueden ${others.length} más` : '';
                return `${tok(label)} no tiene GK: ${good.length === 1 ? 'ataja bien' : 'atajan bien'} ${list(good)}${rest}.`;
            }
            return capable <= 3
                ? `${tok(label)} no tiene GK: pueden atajar ${list(others)}, ningunx muy bien.`
                : `${tok(label)} no tiene GK: pueden atajar ${capable}, ningunx muy bien.`;
        },
        attSentence: (team1, team2) => `${tok('T1')} tiene ${team1} y ${tok('T2')}, ${team2}.`,
        coverSentence: (label, role, second) => {
            if (second.length === 0) return `${tok(label)} no tiene ${role}, y nadie ahí juega de ${role} como segundo puesto.`;
            const one = second.length === 1;
            const verb = role === 'DEF' ? (one ? 'defiende' : 'defienden') : one ? 'ataca' : 'atacan';
            return `${tok(label)} no tiene ${role}: ${verb} ${list(second)}, que también ${one ? 'juega' : 'juegan'} de ${role}.`;
        },
        rolesSentence: (entries) => {
            const sides = entries.map(({ label, role, more, less }) => `${tok(label)} ${role === 'DEF' ? 'defiende' : 'ataca'} más: ${more} a ${less}.`);
            const roles = [...new Set(entries.map((entry) => entry.role))].join(' o ');
            return `${sides.join(' ')} Cada ${roles} cuenta 1, y quien juega de ${roles} como segundo puesto, ½.`;
        },
        linksSentence: (wantsMet, wantsTotal, avoidsMet, avoidsTotal) => {
            const parts: string[] = [];
            if (wantsTotal > 0) parts.push(`Wants cumplidos: ${wantsMet} de ${wantsTotal}, juegan juntxs.`);
            if (avoidsTotal > 0) parts.push(`Avoids cumplidos: ${avoidsMet} de ${avoidsTotal}, juegan separadxs.`);
            return parts.length > 0 ? parts.join(' ') : 'No hay wants ni avoids entre estxs diez.';
        },
        wantsSentence: (wantsMet, wantsTotal) =>
            wantsTotal > 0 ? `Wants cumplidos: ${wantsMet} de ${wantsTotal}, juegan juntxs.` : 'No hay wants entre estxs diez.',
        avoidInChainPrivate: 'Un avoid choca con los wants mutuos, que ponen a esas dos personas en el mismo equipo.',
        avoidsBrokenPrivate: (count) =>
            count === 1 ? 'Un avoid no se pudo cumplir.' : `${count} avoids no se pudieron cumplir.`,
        oneWaySplit: (penalty) =>
            `Para emparejar, se separaron estos wants de un solo lado (${penalty} puntos menos cada uno):`,
        keptTogether: (cost, penalty, label) =>
            `Juntxs costaba ${cost} puntos (el want vale ${penalty}) y quedaba ${balance[label].toLowerCase()}.`,
        keptTogetherTie: (penalty, label) =>
            `Juntxs costaba lo mismo que el want (${penalty} puntos) y quedaba ${balance[label].toLowerCase()}: este armado ganó en el desempate.`,
        keptTogetherNone: 'Juntxs, ningún armado cumplía las reglas.',
        wantsTogether: 'Juntxs',
        avoidsApart: 'Separadxs',

        comparison: '{T1} vs {T2}',
        comparisonHelp: 'Cada barra se inclina hacia el equipo más fuerte en eso; cuanto más larga, más diferencia.',
        rating: 'Rating',
        even: 'Iguales',

        scoreTitle: 'Cómo se calcula el score',
        scoreHelp:
            'Arranca en 100 y pierde puntos por cada diferencia entre los equipos; algunas reglas suman o restan un poco. Cuanto más alto, más parejo: 70 o más es muy parejo, 40 o más es parejo y 0 o más, jugable.',
        scoreStart: 'Arranca en',
        scorePower: 'Diferencia de Power',
        scoreStyles: 'Estilos',
        scoreStylesHelp: 'la diferencia de cada atributo, por su importancia',
        scoreKeepers: 'Arquerxs de emergencia',
        scoreKeepersHelp: '+4 por cada unx buenx, −12 por cada unx que falta',
        scoreAtt: 'Reparto de ATT',
        scoreAttHelp: 'qué tan parejxs quedan lxs ATT',
        scoreWants: 'Wants de un solo lado separados',
        scoreCover: 'Equipos sin quien cubra DEF o ATT',
        scoreRoles: 'Defensa y ataque desparejos',
        scoreRolesHelp: (excess, points) => `${excess} de diferencia pasado el ½, × ${points}`,
        scoreOwner: 'Margen del owner bias',
        scoreOwnerHelp: (short, wanted, points) => `faltan ${short} de Power para ${wanted}, × ${points}`,
        scoreOwnerNone: (wanted, points) => `sin margen (pide ${wanted} de Power), × ${points}`,
        scoreTimes: (value, weight) => `${value} × ${weight}`,
        scoreShort: {
            power: 'la diferencia de Power',
            styles: 'los estilos',
            keepers: 'lxs arquerxs de emergencia',
            att: 'el reparto de ATT',
            wants: 'los wants de un solo lado',
            cover: 'la cobertura de DEF/ATT',
            roles: 'la defensa y el ataque de cada lado',
            owner: 'el margen del owner bias',
        },
        scoreNoEffect: (items) => `Esta vez no suman ni restan: ${list(items)}.`,
        scoreTotal: 'Score',
        scoreWithPreferences: 'Con preferencias',
        scoreWithPreferencesHelp: 'la app elige el armado más alto',

        showSecond: 'Ver otra opción',
        hideSecond: 'Ocultar otra opción',
        second: 'Otra opción',
        secondReason: 'El siguiente mejor reparto con las mismas reglas. Se ordena por el score con preferencias, después por social y después por diferencia de rating.',
        secondGivesUp: (items) => `Es más parejo, pero ${list(items)}.`,
        givesUp: {
            wants: (count) => (count === 1 ? 'separa 1 want de un solo lado' : `separa ${count} wants de un solo lado`),
            cover: (count) => (count === 1 ? 'deja 1 equipo sin quien cubra DEF o ATT' : `deja ${count} equipos sin quien cubra DEF o ATT`),
            roles: 'deja más desparejos la defensa o el ataque',
            owner: 'deja menos margen en el owner bias',
        },
        noSecond: 'No hay otra opción con estas reglas.',
        scoreDelta: 'Score',
        ratingDiffDelta: 'Dif. de rating',
        socialDelta: 'Social',
        movedTo: (label) => `Pasa a ${tok(label)}`,
        noSwaps: 'Sin cambios',
        copySecond: 'Copiar otra opción',
    },

    // Los partidos como se jugaron (Sprint 9): la lista, y un partido armado o cambiado a mano.
    matches: {
        title: 'Partidos',
        newMatch: '+ Nuevo partido',
        logMatch: 'Anotar partido',
        viewMatch: 'Ver partido',
        loading: 'Trayendo los partidos…',
        opening: 'Abriendo el partido…',
        empty: 'Todavía no hay partidos.',
        emptyHint: 'Anotá uno con + Nuevo partido, o desde los equipos con Anotar partido.',
        unsupported: 'El backend que está andando todavía no guarda partidos.',
        notFound: 'Ese partido ya no está.',
        weekdays: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
        won: (side, winner, loser) => `Ganó ${tok(side)} ${winner} a ${loser}`,
        draw: (goals) => `Empate ${goals} a ${goals}`,
        noResult: 'Sin resultado',
        open: (day) => `Abrir el partido del ${day}`,
        deleteMatch: (day) => `Borrar el partido del ${day}`,
        count: (total) => (total === 1 ? '1 partido' : `${total} partidos`),

        newTitle: 'Partido nuevo',
        origin: {
            app: 'Equipos de la app',
            edited: 'Equipos de la app, cambiados a mano',
            manual: 'Equipos armados a mano',
        },
        date: 'Fecha',
        group: 'Grupo',
        noGroup: 'Sin grupo',
        result: 'Resultado',
        goalsOf: (name) => `Goles de ${name}`,
        addPlayers: 'Sumar jugadorxs',
        search: 'Buscá a quién sumar',
        noOneFound: 'Nadie con ese nombre',
        allIn: 'Ya está en el partido',
        addTo: (name) => `Sumar a ${name}`,
        keeper: 'Al arco',
        rotate: 'Rotan',
        keeperTag: 'al arco',
        nobodyYet: 'Nadie todavía',
        move: (nickname) => `Pasar a ${nickname} al otro equipo`,
        remove: (nickname) => `Sacar a ${nickname}`,
        goals: 'Goles',
        positives: 'Positivos',
        positivesHint: 'Un pase gol, un buen quite, una buena jugada',
        negatives: 'Negativos',
        negativesHint: 'Culpable de un gol, mala onda',
        // Elegir a lxs de un partido guardado (1/12).
        pickThem: 'Elegir a estxs jugadorxs',
        leftGone: (nickname) => `${nickname} (ya no está en la lista)`,
        leftInactive: (nickname) => `${nickname} (inactivx)`,
        leftFull: (nickname) => `${nickname} (ya había 10)`,
        leftOut: (who) => `Quedaron afuera: ${list(who)}.`,
        less: (what, nickname) => `Uno menos: ${what}, ${nickname}`,
        more: (what, nickname) => `Uno más: ${what}, ${nickname}`,
        tally: (kind, nickname, value) =>
            `${kind === 'positives' ? 'Positivos' : 'Negativos'} de ${nickname}: ${value}. Tocá para sumar uno; mantené apretado para sacar uno.`,
        tallyHint: 'Tocá para sumar uno · mantené apretado (o clic derecho) para sacar uno',
        scorers: (named, total) => `Goles con nombre: ${named} de ${total}`,
        ownGoalAsk: '¿En contra?',
        ownGoalWho: (side) => `¿Quién de ${side} lo hizo?`,
        ownGoalPick: (nickname) => `Gol en contra de ${nickname}`,
        ownGoalTag: (count) => (count === 1 ? 'en contra' : `${count} en contra`),
        ownGoalRemove: (nickname) => `Sacar un gol en contra de ${nickname}`,

        // Tipos de partido, y el banco (1/12).
        kind: 'Tipo',
        kinds: { mix: 'Mezcla', friendly: 'Amistoso', tournament: 'Torneo' },
        teams: 'Equipos',
        pickTeam: 'Elegí un equipo',
        teamPick: (side) => (side === 1 ? 'Un equipo' : 'El otro equipo'),
        ourTeam: 'Tu equipo',
        versus: 'vs',
        rival: 'Rival',
        rivalPlaceholder: 'Contra quién',
        tournamentName: 'Torneo',
        tournamentPlaceholder: 'Su nombre, si tiene',
        rivalNote: 'Del rival se anota solo el nombre y sus goles.',
        hiddenSide: (count) =>
            count === 1
                ? 'Lx del otro lado no se guarda: en un torneo se anota solo tu equipo.'
                : `Lxs ${count} del otro lado no se guardan: en un torneo se anota solo tu equipo.`,
        squad: (count) => `Sumar el plantel (${count})`,
        toBench: (nickname) => `Mandar a ${nickname} al banco`,
        toStarters: (nickname) => `Poner a ${nickname} de titular`,
        benchTag: 'banco',

        measureTitle: 'Cuánto mide',
        needsFive: (team1, team2) => `El análisis necesita 5 por equipo: ${tok('T1')} tiene ${team1} y ${tok('T2')}, ${team2}.`,
        needsFiveStarters: (team1, team2) =>
            `El análisis necesita 5 titulares por equipo: ${tok('T1')} tiene ${team1} y ${tok('T2')}, ${team2}.`,
        notMeasured: 'Un torneo no se mide: para eso hacen falta los dos equipos.',
        brokenTitle: (count) => (count === 1 ? 'Este armado rompe una regla' : `Este armado rompe ${count} reglas`),
        manualBrokenNote: 'Las rompe este armado',

        save: 'Guardar partido',
        needsPlayers: 'Sumá al menos unx por equipo.',
        needsDate: 'Elegí el día que se jugó.',
        needsTeams: 'Elegí los dos equipos.',
        needsOtherTeam: 'Elegí dos equipos distintos.',
        needsOurTeam: 'Elegí tu equipo.',
        needsRival: 'Escribí contra quién jugaron.',
        needsOurPlayers: 'Sumá al menos unx a tu equipo.',
        score: (team1, team2) => `${team1} a ${team2}`,
        waits: 'Los partidos esperan a que carguen lxs jugadorxs desde Google Sheets',
        deleteTitle: '¿Borrar el partido?',
        deleteMessage: 'Se borra el partido y sus goles de la app y de la planilla.',
        deleteLabel: 'Borrar',
    },

    stats: {
        title: 'Estadísticas',
        dates: 'Fechas',
        filterByDates: 'Filtrar por fechas',
        filterByKind: 'Filtrar por tipo',
        ranges: { all: 'Todo', month: 'Este mes', year: 'Este año', between: 'Entre fechas' },
        from: 'Desde',
        to: 'Hasta',
        kinds: { all: 'Todos', mix: 'Solo mezclas', friendly: 'Solo amistosos', tournament: 'Solo torneos' },
        span: (matches, players) => `${count(matches, 'partido', 'partidos')} · ${count(players, 'jugadorx', 'jugadorxs')}`,
        partsLabel: 'Qué ver',
        parts: { players: 'Jugadorxs', teams: 'Equipos', app: 'La app' },
        none: 'No hay partidos con resultado en lo que elegiste.',

        sortPlayers: 'Ordenar a lxs jugadorxs',
        sorts: { won: 'Ganados', played: 'Partidos', goals: 'Goles', aporte: 'Aporte', keeper: 'Al arco' },
        fewer: (min) => `Con menos de ${min} partidos`,
        fewerInGoal: (min) => `Con menos de ${min} al arco`,
        noKeepers: 'Nadie atajó fijx en estos partidos.',
        line: (played, won, goals) => `${count(played, 'partido', 'partidos')} · ganó ${won} · ${count(goals, 'gol', 'goles')}`,
        keeperLine: (played, conceded, clean) =>
            `${played} al arco · le hicieron ${conceded} · ${count(clean, 'invicta', 'invictas')}`,
        ofPlayed: (part, whole) => `${part} de ${whole}`,
        perMatch: 'por partido',
        rate: (value) => value.toFixed(1).replace('.', ','),
        aporte: (n) => (n > 0 ? `+${n}` : signed(n)),
        names: (items) => (items.length > 3 ? `${items.slice(0, 3).join(', ')} y ${items.length - 3} más` : list(items)),
        leadWon: (names, many, won, played) =>
            many ? `${names} ganaron más: ${won} de ${played} cada unx.` : `${names} ganó más: ${won} de ${played}.`,
        leadGoals: (names, many, goals, played) =>
            many ? `${names} hicieron más goles: ${goals} cada unx.` : `${names} hizo más goles: ${goals} en ${count(played, 'partido', 'partidos')}.`,
        leadAporte: (names, many, aporte, played) =>
            many ? `${names} aportaron más: ${aporte} cada unx.` : `${names} aportó más: ${aporte} en ${count(played, 'partido', 'partidos')}.`,
        leadKeeper: (names, many, rate, played, clean) =>
            many
                ? `Al arco, a ${names} les hicieron menos: ${rate} por partido en ${played} cada unx.`
                : `Al arco, a ${names} le hicieron menos: ${rate} por partido en ${played}${clean ? `, con ${count(clean, 'valla invicta', 'vallas invictas')}` : ''}.`,

        record: (played, won, drawn, lost) => `Jugó ${played}: ${results(won, drawn, lost)}.`,
        streak: (result: Result, times) =>
            ({ won: `Viene de ganar ${times} seguidos.`, drawn: `Viene de empatar ${times} seguidos.`, lost: `Viene de perder ${times} seguidos.` })[result],
        goals: (goals, ownGoals = 0) => {
            const own = `${count(ownGoals, 'gol', 'goles')} en contra`;
            if (goals === 0) return ownGoals === 0 ? 'No hizo goles.' : `Hizo ${own}.`;
            return `Hizo ${count(goals, 'gol', 'goles')}${ownGoals > 0 ? ` y ${ownGoals} en contra` : ''}.`;
        },
        ownGoalsIn: (ownGoals) => `${ownGoals} en contra`,
        points: (positives, negatives, aporte) =>
            `${count(positives, 'positivo', 'positivos')} y ${count(negatives, 'negativo', 'negativos')}: aporte ${aporte}.`,
        noPoints: 'Sin positivos ni negativos.',
        inGoal: (played, conceded, clean) =>
            `Atajó fijx en ${played}: le hicieron ${conceded}${clean ? `, con ${count(clean, 'valla invicta', 'vallas invictas')}` : ''}.`,
        partners: (names, many, won, together) =>
            many
                ? `Con quienes más ganó: ${names}, ${won} de ${together} juntxs con cada unx.`
                : `Con quien más ganó: ${names}, ${won} de ${together} juntxs.`,
        partnersHint: 'En mezclas, con 3 partidos juntxs o más.',
        matchesTitle: 'Partidos',
        result: (result: Result, own, other) =>
            ({ won: `Ganó ${own} a ${other}`, drawn: `Empató ${own} a ${other}`, lost: `Perdió ${own} a ${other}` })[result],
        goalsIn: (goals) => count(goals, 'gol', 'goles'),

        teamsNone: 'Ningún equipo jugó un amistoso o un torneo en lo que elegiste.',
        tally: (played, won, drawn, lost) => `${count(played, 'partido', 'partidos')}: ${results(won, drawn, lost)}`,
        teamGoals: (goalsFor, goalsAgainst) => `${goalsFor} a favor y ${goalsAgainst} en contra`,
        teamScored: (goalsFor, goalsAgainst) => `Hizo ${count(goalsFor, 'gol', 'goles')} y le hicieron ${goalsAgainst}.`,
        versusTitle: 'Contra quién',
        cupsTitle: 'Torneos',
        noCupName: 'Sin nombre',
        teamPlayersTitle: 'Sus jugadorxs',
        teamPlayerLine: (played, goals) => `${count(played, 'partido', 'partidos')} · ${count(goals, 'gol', 'goles')}`,
        openTeam: (name) => `Ver ${name}`,
        openPlayer: (nickname) => `Ver a ${nickname}`,

        appTitle: '¿Acierta la app?',
        appIntro: 'Lo que medía cada mezcla y cada amistoso, con lxs titulares (el banco no cuenta), y cómo terminó. Lo mide el generador de hoy, con lxs jugadorxs como estaban ese día.',
        appNone: 'No hay mezclas ni amistosos con resultado y con 5 titulares contra 5 en lo que elegiste.',
        appFew: (matches) => `Con ${count(matches, 'partido', 'partidos')} todavía no alcanza para sacar conclusiones: con unos 20 se ve mejor.`,
        appRule: (gap) =>
            `Parejo: empate o hasta ${gap} goles de diferencia. Acierta si dijo parejo (o jugable) y terminó parejo, o si dijo desparejo y ganó el más fuerte por más de ${gap}. El más fuerte es el de más Power: rating y atributos sumados, como en el owner bias.`,
        unmeasured: (times) => `${times === 1 ? '1 partido no se mide' : `${times} partidos no se miden`}: sus titulares no son 5 contra 5.`,
        appTotal: (right, total) => `En total, acertó en ${right} de ${total}.`,
        byGroup: (group, right, total) =>
            `${{ app: 'Con equipos de la app', edited: 'Con los de la app cambiados a mano', manual: 'Con mezclas armadas a mano', friendly: 'En amistosos' }[group]}, acertó en ${right} de ${total}.`,
        byLevel: (label, right, total, uneven, even, upset) => {
            const misses = [
                uneven ? (uneven === 1 ? '1 terminó desparejo' : `${uneven} terminaron desparejos`) : '',
                even ? (even === 1 ? '1 terminó parejo' : `${even} terminaron parejos`) : '',
                upset ? `en ${upset} ganó el otro` : '',
            ].filter(Boolean);
            return `Cuando dijo «${label}», acertó en ${right} de ${total}${misses.length ? `; ${list(misses)}` : ''}.`;
        },
        stronger: (won, drawn, lost) => `El equipo más fuerte ganó ${won}, empató ${drawn} y perdió ${lost}.`,
        samePower: (times) => `En ${times}, los dos tenían el mismo Power.`,
        favoring: 'a favor de',
        verdicts: { right: 'acertó', uneven: 'terminó desparejo', even: 'terminó parejo', upset: 'ganó el otro' },
        openMatch: (day) => `Abrir el partido del ${day}`,
    },

    store: {
        missingUrl: 'Falta VITE_APPS_SCRIPT_URL. Agregala en .env (local) o en las variables de entorno de Vercel.',
        duplicateIds: (list) =>
            `Hay ids de jugadorx repetidos en Google Sheets: ${list}. Se muestra solo la primera fila; dale a cada fila su propio id.`,
        duplicateId: (id, firstRow, row) => `id ${id} (filas ${firstRow} y ${row})`,
        missingIds: (rows) =>
            `Hay jugadorxs sin id en Google Sheets (filas ${rows}). Agregales un id en la planilla antes de editarlxs acá.`,
        httpStatus: (status) => `Apps Script devolvió HTTP ${status}.`,
        keyRefused: 'La clave de acceso fue rechazada. Escribila de nuevo y reintentá.',
        answered: (text) => `Apps Script respondió: ${text || '(respuesta vacía)'}`,
        timeout: (seconds) => `Apps Script no respondió en ${seconds} s.`,
        couldntClear: (label) => `No se pudieron borrar ${CLEARED[label] ?? label} en Google Sheets.`,
        noValidPlayers: 'No hay jugadorxs válidxs en Google Sheets',
        teamsError: 'No se pudieron cargar los equipos desde Google Sheets',
        couldntRefresh: (detail) =>
            `No se pudo actualizar desde Google Sheets. ${detail} Ves la copia guardada en este dispositivo; para editar hace falta una lectura nueva.`,
        couldntLoad: (detail) => `No se pudieron cargar los datos desde Google Sheets. ${detail}`,
        couldntAdd: (nickname) => `No se pudo guardar a lx jugadorx nuevx «${nickname}» en Google Sheets.`,
        couldntUpdate: (nickname) => `No se pudieron guardar los cambios de «${nickname}» en Google Sheets.`,
        couldntDelete: (label) => `No se pudo borrar a «${label}» en Google Sheets.`,
        rowWithoutId: 'Esta fila no tiene id en Google Sheets. Borrala ahí, o agregale un id primero.',
        groupsError: 'No se pudieron cargar los grupos desde Google Sheets',
        couldntAddTeam: (name) => `No se pudo guardar el equipo nuevo «${name}» en Google Sheets.`,
        couldntAddGroup: (name) => `No se pudo guardar el grupo nuevo «${name}» en Google Sheets.`,
        couldntLoadMatches: (detail) => `No se pudieron cargar los partidos desde Google Sheets. ${detail}`,
        couldntSaveMatch: (day) => `No se pudo guardar el partido del ${day} en Google Sheets.`,
        couldntDeleteMatch: (day) => `No se pudo borrar el partido del ${day} en Google Sheets.`,
    },
};
