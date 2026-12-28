// The home: the posters' deadlines and seats, the header, the hero and the
// phone demos, the only things that move.
import { initDemo } from './demo';
import { initHeroScroll } from './hero-scroll';
import { initNavGround } from './nav-ground';
import { initPosters } from './posters';

const one = (selector: string) => document.querySelector<HTMLElement>(selector);

// Layout.astro stops waiting for this script after a few seconds.
document.documentElement.dataset.homeReady = 'true';
const story = one('.moves .story');
if (story) initHeroScroll(story);

document.querySelectorAll<HTMLElement>('.moves [data-demo]').forEach(initDemo);

const wall = one('[data-wall]');
if (wall) initPosters(wall);
const nav = one('[data-site-nav]');
if (nav) initNavGround(nav);
