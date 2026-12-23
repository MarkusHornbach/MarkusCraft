// Entry point: reads URL parameters and starts the game.
import { Game } from './game/Game';
import { parseParams } from './game/urlParams';
import { isWebGL2Available } from './render/Renderer';
import { chooseLanguage } from './text/choice';
import { type Text, setLanguage, t } from './text/text';
import { browserStorage, loadSettings } from './ui/settings';
import './ui/ui.css';

const NO_WEBGL: Text = {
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
  const language = chooseLanguage(
    window.location.search,
    loadSettings(browserStorage()).language,
    navigator.languages,
  );
  setLanguage(language);
  document.documentElement.lang = language;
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

main();
