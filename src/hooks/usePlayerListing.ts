import { useCallback, useMemo, useState } from 'react';
import type { MatchLogEntry, Person } from '../types';
import { localDay } from '../utils/matches';
import { playedWeights } from '../utils/playedOrder';
import {
    applyCatalogs,
    applyPrivacyMode,
    DEFAULT_LISTING_CONTROLS,
    filterAndSortPeople,
    hasActiveFilters,
    sortAfterSelectionChange,
    type ListingCatalogs,
    type ListingControls,
    type SortMode,
} from '../utils/playerListing';

export type ListingControlsUpdate =
    | Partial<ListingControls>
    | ((current: ListingControls) => Partial<ListingControls>);

interface ListingState {
    controls: ListingControls;
    /** The sort the full selection replaced, to give back when the selection empties. */
    restoreSort: SortMode | null;
    /** The selection size this state was worked out for. */
    seenCount: number;
}

/**
 * Search, filters and sort for the player list. `controls` already has privacy mode and the
 * catalogs applied (see applyCatalogs). With `matchSize` picks the list sorts itself to
 * "selected" (see sortAfterSelectionChange). `catalogs` should keep its identity between renders.
 * `matchLog` gives the order «Plays most» (1/12); with a group filter, only that group's matches
 * count. `picksFirst` opens the list with the picks on top, as after the tenth pick: the players of
 * a saved match were just picked (1/12).
 */
export function usePlayerListing(
    people: Person[],
    selectedIds: ReadonlySet<string>,
    privacyMode: boolean,
    matchSize: number,
    catalogs: ListingCatalogs,
    matchLog: readonly MatchLogEntry[] | null = null,
    picksFirst = false,
) {
    const [listing, setListing] = useState<ListingState>(() => ({
        controls: picksFirst && selectedIds.size > 0 ? { ...DEFAULT_LISTING_CONTROLS, sort: 'selected' } : DEFAULT_LISTING_CONTROLS,
        restoreSort: picksFirst && selectedIds.size > 0 ? DEFAULT_LISTING_CONTROLS.sort : null,
        seenCount: selectedIds.size,
    }));

    // The selection changed since the last render: maybe the sort follows it. Only a real change
    // counts, so opening the page with picks already made moves nothing.
    let current = listing;
    if (selectedIds.size !== listing.seenCount) {
        const next = sortAfterSelectionChange(listing.seenCount, selectedIds.size, matchSize, {
            sort: listing.controls.sort,
            restore: listing.restoreSort,
        });
        current = {
            controls: next.sort === listing.controls.sort ? listing.controls : { ...listing.controls, sort: next.sort },
            restoreSort: next.restore,
            seenCount: selectedIds.size,
        };
        setListing(current);
    }

    const chosenControls = current.controls;
    const controls = useMemo(
        () => applyCatalogs(applyPrivacyMode(chosenControls, privacyMode), catalogs),
        [chosenControls, privacyMode, catalogs],
    );

    const groupId = controls.group.startsWith('id:') ? controls.group.slice(3) : null;
    const today = localDay();
    const played = useMemo(() => playedWeights(matchLog ?? [], groupId, today), [matchLog, groupId, today]);

    const visiblePeople = useMemo(
        () => filterAndSortPeople(people, controls, selectedIds, catalogs, played),
        [people, controls, selectedIds, catalogs, played],
    );

    const updateControls = useCallback((update: ListingControlsUpdate) => {
        setListing((state) => {
            const changes = typeof update === 'function' ? update(state.controls) : update;
            return {
                ...state,
                controls: { ...state.controls, ...changes },
                // A sort picked by hand is the one that stays.
                restoreSort: 'sort' in changes ? null : state.restoreSort,
            };
        });
    }, []);

    const resetControls = useCallback(
        () => setListing((state) => ({ ...state, controls: DEFAULT_LISTING_CONTROLS, restoreSort: null })),
        [],
    );

    return {
        controls,
        updateControls,
        resetControls,
        visiblePeople,
        isFiltered: hasActiveFilters(controls),
    };
}
