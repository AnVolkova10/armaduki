import { useT } from '../i18n';
import './SheetLoader.css';

interface SheetLoaderProps {
    /** A short phrase under the ball, about what is coming («Trayendo el plantel…»). */
    label?: string;
    /** Only for screen readers, when there is no phrase on screen. */
    ariaLabel?: string;
}

/**
 * The app's loader (Ángela, 1/12: like the orange of VolkosFood, with armaduki's ball): the ball
 * bounces on the floor while the sheet comes, squashed as it lands and stretched as it leaves,
 * and its shadow shrinks while it is up. It shows a moment late, so a quick read never flashes it.
 */
export function SheetLoader({ label, ariaLabel }: SheetLoaderProps) {
    const t = useT();

    return (
        <div className="sheet-loader" role="status" aria-label={label ?? ariaLabel ?? t.notices.loadingSheet}>
            <span className="sheet-loader-ball" aria-hidden="true">
                <span className="sheet-loader-shadow" />
                <img className="sheet-loader-img" src="/ball.svg" alt="" draggable={false} />
            </span>
            {label && <p className="sheet-loader-label">{label}</p>}
        </div>
    );
}
