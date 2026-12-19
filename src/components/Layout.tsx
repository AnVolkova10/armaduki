import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import './Layout.css';

import { useT } from '../i18n';
import { hideDemoNote, readDemoNoteHidden, takeCodeRefused } from '../services/deviceStorage';
import useAppStore from '../store/useAppStore';
import { AppNotices } from './AppNotices';
import { ConfirmDialog } from './ConfirmDialog';
import { Gate } from './Gate';
import { Icon } from './Icon';
import { LangSwitch } from './LangSwitch';

// Read once when the app starts: the code this device had was refused, and the demo opens with the
// penal saying so (see useAppStore's lock).
const refusedAtStart = takeCodeRefused();

/** Starts the app again from its first screen, the only way between the demo and her app. */
function restartApp() {
    window.location.assign('/');
}

export function Layout() {
    const demo = useAppStore((state) => state.demo);
    const closeApp = useAppStore((state) => state.closeApp);
    const busySaving = useAppStore((state) => state.pendingSyncCount > 0 || state.syncErrors.length > 0);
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

    // The demo (18/12): its padlock opens the penal, and the right code starts her app. The penal
    // also opens by itself when the code this device had stopped working.
    const [gate, setGate] = useState<{ refused: boolean } | null>(demo && refusedAtStart ? { refused: true } : null);
    const [noteHidden, setNoteHidden] = useState(readDemoNoteHidden);
    // Her app: the open padlock asks before forgetting the code on this device.
    const [closing, setClosing] = useState(false);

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
                    {demo ? (
                        <button
                            type="button"
                            className="demo-chip"
                            aria-label={t.demo.enterLabel}
                            title={t.demo.enterLabel}
                            onClick={() => setGate({ refused: false })}
                        >
                            <Icon name="lock" size={14} />
                            {t.demo.chip}
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="app-lock"
                            aria-label={t.demo.close}
                            title={t.demo.close}
                            onClick={() => setClosing(true)}
                        >
                            <Icon name="unlock" size={16} />
                        </button>
                    )}
                    <LangSwitch />
                </div>
            </header>
            {demo && !noteHidden && (
                <div className="demo-note" role="note">
                    <p className="demo-note-text">{t.demo.note}</p>
                    <button type="button" className="demo-note-enter" onClick={() => setGate({ refused: false })}>
                        {t.demo.enter}
                    </button>
                    <button
                        type="button"
                        className="demo-note-hide"
                        aria-label={t.demo.hideNote}
                        title={t.demo.hideNote}
                        onClick={() => {
                            hideDemoNote();
                            setNoteHidden(true);
                        }}
                    >
                        <Icon name="x" size={14} />
                    </button>
                </div>
            )}
            <main className="main">
                {/* Locked: nothing of the roster is on screen, and nothing asks the backend. */}
                {access !== 'locked' && <Outlet />}
            </main>
            <AppNotices />
            {gate && <Gate refused={gate.refused} onClose={() => setGate(null)} onGone={restartApp} />}
            <ConfirmDialog
                open={closing}
                title={t.demo.closeTitle}
                message={busySaving ? t.demo.closeBlocked : t.demo.closeText}
                confirmLabel={busySaving ? t.demo.ok : t.demo.closeConfirm}
                tone={busySaving ? 'default' : 'danger'}
                onConfirm={() => {
                    if (busySaving || !closeApp()) setClosing(false);
                }}
                onCancel={() => setClosing(false)}
            />
            <footer className="footer">
                <div className="footer-signature">
                    Ángela Curzi 2026
                </div>
                <img className="footer-ball" src="/ball.svg" alt="" aria-hidden="true" />
            </footer>
        </div>
    );
}
