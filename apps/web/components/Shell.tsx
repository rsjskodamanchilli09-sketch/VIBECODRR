'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type MouseEvent } from 'react';
import {
  Menu,
  X,
  Sun,
  Moon,
  AudioLines,
  Pause,
  ScanLine,
  Layers3,
  Blocks,
  BookOpen,
} from 'lucide-react';
import { Aurora } from './Aurora';

export function Intro() {
  return (
    <div className="jas-intro" aria-hidden="true">
      <div>
        <i>J</i>
        <i>A</i>
        <i>S</i>
      </div>
    </div>
  );
}
const routes = [
  ['/', 'Inspector', ScanLine],
  ['/workspace', 'Release desk', Layers3],
  ['/tools', 'Tools', Blocks],
  ['/guide', 'Docs', BookOpen],
] as const;
export function Appearance() {
  const [light, setLight] = useState(false),
    [still, setStill] = useState(false),
    [reduced, setReduced] = useState(false);
  useEffect(() => {
    const html = document.documentElement,
      query = matchMedia('(prefers-reduced-motion: reduce)');
    setLight(html.dataset.theme === 'light');
    setStill(html.dataset.motion === 'off');
    function sync() {
      setReduced(query.matches);
    }
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  function flip(e: MouseEvent<HTMLButtonElement>) {
    const html = document.documentElement,
      next = light ? 'dark' : 'light';
    const apply = () => {
      html.dataset.theme = next;
      setLight(!light);
      try {
        localStorage.setItem('vibecodrr.theme', next);
      } catch {}
    };
    const pos = e.currentTarget.getBoundingClientRect();
    html.style.setProperty('--revealX', pos.left + pos.width / 2 + 'px');
    html.style.setProperty('--revealY', pos.top + pos.height / 2 + 'px');
    if (!still && !reduced && document.startViewTransition) document.startViewTransition(apply);
    else apply();
  }
  function motion() {
    const value = still ? 'on' : 'off';
    document.documentElement.dataset.motion = value;
    setStill(!still);
    try {
      localStorage.setItem('vibecodrr.motion', value);
    } catch {}
  }
  const themeLabel = light ? 'Switch to dark mode' : 'Switch to light mode';
  const motionLabel = reduced
    ? 'Reduced motion is on in your system'
    : still
      ? 'Play background animation'
      : 'Pause background animation';
  return (
    <>
      <Aurora light={light} paused={still || reduced} />
      <button
        type="button"
        className="appearance"
        onClick={motion}
        title={motionLabel}
        aria-label={motionLabel}
        disabled={reduced}
      >
        {still || reduced ? <Pause size={18} /> : <AudioLines size={19} />}
      </button>
      <button
        type="button"
        className="appearance"
        onClick={flip}
        aria-label={themeLabel}
        title={themeLabel}
      >
        {light ? <Moon size={19} /> : <Sun size={19} />}
      </button>
    </>
  );
}
export function Nav() {
  const path = usePathname(),
    [open, setOpen] = useState(false);
  return (
    <header className="mast">
      <div className="wrap topbar">
        <Link href="/" className="brand" aria-label="VIBECODRR home" onClick={() => setOpen(false)}>
          <svg width="43" height="37" viewBox="0 0 64 54" aria-hidden>
            <path fill="currentColor" d="M1 3H16L18.5 5 34 36 25 50Z" />
            <path fill="#03c968" d="m22 45 8.6-14.5L35 39 25 50Z" />
            <path fill="#039953" d="M25 50 40.7 23H53L38 48 36 50Z" />
            <path fill="currentColor" d="M42 21 52.7 3H63L53.2 19.5 51 21Z" />
          </svg>
          <span>
            VIBECOD<span>RR</span>
          </span>
        </Link>
        <nav
          aria-label="Main"
          id="mainNav"
          className={open ? 'links open' : 'links'}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
        >
          {routes.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="topActions">
          <Appearance />
          <button
            className="iconBtn mobileMenu"
            aria-expanded={open}
            aria-controls="mainNav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer>
      <div className="wrap footInner">
        <Link className="studio" href="/about">
          <span className="studio-mark" aria-hidden>
            ///
          </span>
          JAS STUDIOS
        </Link>
        <nav aria-label="Footer">
          <Link href="/guide#privacy">Privacy</Link>
          <Link href="/guide#terms">Terms</Link>
          <Link href="/guide#contribute">Contribute</Link>
        </nav>
      </div>
    </footer>
  );
}
