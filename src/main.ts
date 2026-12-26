// Entry point: reads URL parameters and starts the game.
import { Game } from './game/Game';
import { parseParams } from './game/urlParams';
import { isWebGL2Available } from './render/Renderer';
import { rehearse } from './story/story';
import { chooseHelp, chooseLanguage } from './text/choice';
import { type UiText, setLanguage, t } from './text/text';
import { browserStorage, loadSettings } from './ui/settings';
import './ui/ui.css';

const NO_WEBGL: UiText = {
  en:
    'MarkusCraft needs WebGL2, which this browser or device does not provide. ' +
    'Please try a current version of Chrome, Edge or Firefox.',
  de:
    'MarkusCraft braucht WebGL2. Dieser Browser oder dieses Gerät hat es nicht. ' +
    'Bitte nimm eine aktuelle Version von Chrome, Edge oder Firefox.',
};

function randomSeed(): number {
  return Math.floor(Math.random() * 0x100000000);
}

function main(): void {
  const container = document.getElementById('app');
  if (!container) throw new Error('Missing #app element');
  // Before anything is built: every screen writes its texts once.
  const { search } = window.location;
  const stored = loadSettings(browserStorage());
  const language = chooseLanguage(search, stored.language, navigator.languages);
  const help = chooseHelp(search, stored.helpLanguage) ?? language;
  setLanguage(language, help);
  // For `:lang(de)` and `[data-help='de']` at the end of `ui.css`.
  document.documentElement.lang = language;
  document.documentElement.dataset.help = help;
  if (!isWebGL2Available()) {
    const message = document.createElement('div');
    message.className = 'fatal-message';
    message.textContent = t(NO_WEBGL);
    container.appendChild(message);
    return;
  }
  const game = new Game(container, parseParams(window.location.search, randomSeed));
  game.start();
}

/**
 * Test tool (Story 3 A5): `rehearse=1` plays `story-3` as a build with more chapters would. Only for
 * a page a test drives: the worlds of a real player are never saved by it.
 */
function rehearsing(): boolean {
  return navigator.webdriver && new URLSearchParams(window.location.search).get('rehearse') === '1';
}

if (rehearsing()) {
  void import('./testing/nextHalf').then(({ NEXT_HALF }) => {
    rehearse(NEXT_HALF);
    main();
  });
} else main();
