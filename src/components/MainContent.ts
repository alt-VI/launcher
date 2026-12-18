// MainContent component
import { createElement } from '../utils/dom';
import { PlayPage } from '../pages/PlayPage';
import { ServersPage } from '../pages/ServersPage';
import { CharacterPage } from '../pages/CharacterPage';
import { VimpPage } from '../pages/VimpPage';
import { ModsPage } from '../pages/ModsPage';
import { SavesPage } from '../pages/SavesPage';
import { SettingsPage } from '../pages/SettingsPage';

export function MainContent() {
  const main = createElement('main', { class: 'main-content' }, [
    PlayPage(),
    ServersPage(),
    CharacterPage(),
    VimpPage(),
    ModsPage(),
    SavesPage(),
    SettingsPage(),
  ]);
  
  return main;
}