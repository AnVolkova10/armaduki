import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import './Layout.css';

import { useT } from '../i18n';
import useAppStore from '../store/useAppStore';
import { AppNotices } from './AppNotices';
import { Gate } from './Gate';
import { LangSwitch } from './LangSwitch';

export function Layout() {
    const privacyMode = useAppStore((state) => state.privacyMode);
    const togglePrivacyMode = useAppStore((state) => state.togglePrivacyMode);
    const access = useAppStore((state) => state.access);
    const isFresh = useAppStore((state) => state.isFresh);
    const matchesSupported = useAppStore((state) => state.matchesSupported);
    // The sheet is being read behind what the device saved last time (1/12): the list is on
    // screen, so the logo's ball bounces to say it, on any screen and without moving anything.
    // When the read ends the ball finishes its bounce and lands.
    const refreshing = useAppStore((state) => state.isReading && state.peopleStatus === 'loaded');
    const [bouncing, setBouncing] = useState(refreshing);
    if (refreshing && !bouncing) setBouncing(true);
    const t = useT();
    // The three screens (2/12), as tabs: in the header on a computer, in a row of their own under
    // it on the phone, where they do not fit by the language. The row is there from the first
    // paint, whatever the read says, so nothing moves when the sheet answers. Only a backend that
    // keeps no matches takes «Matches» and «Stats» away, and the row stays with «Players».
    const showTabs = access === 'open';
    const withMatches = !isFresh || matchesSupported;
    const tabClass = ({ isActive }: { isActive: boolean }) => `screen-tab${isActive ? ' is-active' : ''}`;

    // The gate covers the app while the backend has not let this device in, and stays up
    // until its own exit (the goal) has played. It comes back if the device is locked again.
    const [gateUp, setGateUp] = useState(access !== 'open');
    const [seenAccess, setSeenAccess] = useState(access);
    if (access !== seenAccess) {
        setSeenAccess(access);
        if (access !== 'open') setGateUp(true);
    }

    return (
        <div className="layout">
            <header className={`header${showTabs ? ' header--tabs' : ''}`}>
                <div className="brand">
                    <h1 className="logo">armaduki</h1>
                    <img
                        className={`brand-ball${bouncing ? ' is-bouncing' : ''}`}
                        src="/ball.svg"
                        alt=""
                        aria-hidden="true"
                        onAnimationIteration={() => {
                            if (!refreshing) setBouncing(false);
                        }}
                    />
                </div>
                {showTabs && (
                    <nav className="screen-tabs" aria-label={t.nav.label}>
                        <NavLink to="/" end className={tabClass} data-screen="players">
                            {t.nav.players}
                        </NavLink>
                        {withMatches && (
                            <NavLink to="/matches" className={tabClass} data-screen="matches">
                                {t.nav.matches}
                            </NavLink>
                        )}
                        {withMatches && (
                            <NavLink to="/stats" className={tabClass} data-screen="stats">
                                {t.nav.stats}
                            </NavLink>
                        )}
                    </nav>
                )}
                <div className="header-end">
                    <LangSwitch />
                </div>
            </header>
            <main className="main">
                {/* Locked: nothing of the roster is on screen, and nothing asks the backend. */}
                {access !== 'locked' && <Outlet />}
            </main>
            <AppNotices />
            {gateUp && <Gate onGone={() => setGateUp(false)} />}
            <footer className="footer">
                <div className="footer-signature">
                    Ángela Curzi 2026
                </div>
                <img className="footer-ball" src="/ball.svg" alt="" aria-hidden="true" />
                <div className="footer-actions">
                    {/* Privacy mode stays hidden on purpose: three quick taps on the eye. */}
                    <button
                        className="privacy-toggle-mini"
                        onClick={(e) => { if (e.detail === 3) togglePrivacyMode(); }}
                    >
                        {privacyMode ? (
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                                <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                                <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                                <line x1="2" x2="22" y1="2" y2="22" />
                            </svg>
                        ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                                <circle cx="12" cy="12" r="3" />
                            </svg>
                        )}
                    </button>
                </div>
            </footer>
        </div>
    );
}
