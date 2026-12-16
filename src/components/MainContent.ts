// MainContent component
import { createElement, createSVG } from '../utils/dom';
import { PlayPage } from '../pages/PlayPage';
import { ServersPage } from '../pages/ServersPage';
import { VimpPage } from '../pages/VimpPage';
import { ModsPage } from '../pages/ModsPage';
import { SavesPage } from '../pages/SavesPage';
import { SettingsPage } from '../pages/SettingsPage';

export function MainContent() {
    const main = createElement('main', { class: 'main-content' }, [
        PlayPage(),
        ServersPage(),
        VimpPage(),
        ModsPage(),
        SavesPage(),
        SettingsPage(),
    ]);
    
    return main;
}