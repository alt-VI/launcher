// Character Page - online character profiles and clothing/outfit editor.
// Profiles are stored by the launcher backend in characters.json. The active
// profile is written to the multiplayer client configuration on launch, and
// the server persists and broadcasts the resulting outfit to other players.
import { createElement, createSVG } from '../utils/dom';
import { createDropdown } from '../utils/dropdown';
import { useSettingsStore } from '../stores/settings';
import { useVimpStore } from '../stores/vimp';
import { useNotificationStore } from '../stores/notifications';
import { ClothingBrowser } from '../components/ClothingBrowser';
import { ipc } from '../utils/ipc';

interface CharacterItem {
  slot: string;
  hash: string;
  variant: string;
}

interface CharacterProfile {
  id: string;
  name: string;
  gender: string;
  items: CharacterItem[];
  updated_at: number;
}

interface CharacterStore {
  active_id: string | null;
  characters: CharacterProfile[];
}

const SLOT_OPTIONS = [
  { value: 'hair', label: 'Hair' },
  { value: 'face', label: 'Face' },
  { value: 'mask', label: 'Mask' },
  { value: 'upper', label: 'Upper Body' },
  { value: 'lower', label: 'Lower Body' },
  { value: 'shoes', label: 'Shoes' },
  { value: 'accessory', label: 'Accessory' },
  { value: 'other', label: 'Other' },
];

const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

function cloneProfile(profile: CharacterProfile): CharacterProfile {
  return {
    ...profile,
    items: (profile.items || []).map((item) => ({ ...item })),
  };
}

function newProfile(): CharacterProfile {
  return {
    id: '',
    name: '',
    gender: 'male',
    items: [],
    updated_at: 0,
  };
}

export function CharacterPage() {
  const settingsStore = useSettingsStore;
  const vimpStore = useVimpStore;
  const notifications = useNotificationStore;

  const page = createElement('div', { id: 'page-character', class: 'page' });
  const listContainer = createElement('div', { class: 'character-list', id: 'character-list' });
  const editorContainer = createElement('div', { class: 'character-editor', id: 'character-editor' });

  const newBtn = createElement('button', { class: 'btn btn-primary', id: 'new-character-btn' }, [
    createSVG('plus', 'w-5 h-5', '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
    'New Character',
  ]);

  page.appendChild(
    createElement('div', { class: 'page-header' }, [
      createElement('div', {}, [
        createElement('h1', { class: 'page-title' }, 'Characters'),
        createElement('p', { class: 'page-subtitle' }, 'Create your online characters and customize their outfit. The active character is sent to the server when you join a game.'),
      ]),
      createElement('div', { class: 'page-actions' }, [newBtn]),
    ]),
  );
  page.appendChild(
    createElement('div', { class: 'character-layout' }, [
      createElement('div', { class: 'card character-list-card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'Profiles'),
        ]),
        createElement('div', { class: 'card-content' }, [listContainer]),
      ]),
      editorContainer,
    ]),
  );

  let store: CharacterStore | null = null;
  let selectedId: string | null = null;
  let draft: CharacterProfile | null = null;
  let dirty = false;
  let loading = false;
  let saving = false;
  let editorTab: 'items' | 'clothing' = 'items';
  let clothingBrowser: HTMLElement | null = null;

  function notify(title: string, message: string, level: 'success' | 'error' | 'warning' | 'info') {
    notifications.add({ title, message, level });
  }

  function isActive(profile: CharacterProfile): boolean {
    return !!store && !!profile.id && store.active_id === profile.id;
  }

  function renderList() {
    listContainer.innerHTML = '';
    if (loading && !store) {
      listContainer.appendChild(createElement('div', { class: 'text-muted' }, 'Loading characters...'));
      return;
    }
    const characters = store?.characters || [];
    if (characters.length === 0) {
      listContainer.appendChild(createElement('div', { class: 'text-muted' }, 'No characters yet. Create one to get started.'));
      return;
    }
    characters.forEach((character) => {
      const active = isActive(character);
      const selected = selectedId === character.id;
      const item = createElement(
        'div',
        {
          class: `character-list-item${selected ? ' is-selected' : ''}${active ? ' is-active' : ''}`,
          'data-character-id': character.id,
          role: 'button',
          tabindex: '0',
        },
        [
          createElement('div', { class: 'character-list-main' }, [
            createElement('div', { class: 'character-list-name' }, [
              character.name || 'Unnamed',
              active ? createElement('span', { class: 'badge badge-accent' }, 'Active') : null,
            ]),
            createElement(
              'div',
              { class: 'text-sm text-muted' },
              `${character.items.length} item${character.items.length === 1 ? '' : 's'} - ${character.gender === 'female' ? 'Female' : 'Male'}`,
            ),
          ]),
          createElement('div', { class: 'character-list-actions' }, [
            active
              ? null
              : createElement(
                  'button',
                  {
                    class: 'btn btn-secondary btn-sm',
                    'data-action': 'activate',
                    title: 'Use this character when joining a game',
                  },
                  'Set Active',
                ),
            createElement(
              'button',
              {
                class: 'btn btn-secondary btn-sm btn-danger-ghost',
                'data-action': 'delete',
                title: 'Delete this character',
              },
              'Delete',
            ),
          ]),
        ],
      );

      item.addEventListener('click', (event) => {
        const target = event.target as HTMLElement;
        const actionBtn = target.closest('button[data-action]') as HTMLButtonElement | null;
        if (actionBtn) {
          event.stopPropagation();
          if (actionBtn.dataset.action === 'activate') activate(character.id);
          else if (actionBtn.dataset.action === 'delete') remove(character);
          return;
        }
        select(character.id);
      });
      item.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          select(character.id);
        }
      });
      listContainer.appendChild(item);
    });
  }

  function itemRow(item: CharacterItem, index: number): HTMLElement {
    const slotDropdown = createDropdown({
      id: `char-item-slot-${index}`,
      value: item.slot || 'other',
      options: SLOT_OPTIONS,
      ariaLabel: 'Clothing slot',
      onChange: (value) => {
        item.slot = value;
        dirty = true;
      },
    });

    const hashInput = createElement('input', {
      type: 'text',
      class: 'form-input character-hash-input',
      placeholder: '0x00000000',
      value: item.hash || '',
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-label': 'Item hash',
    }) as HTMLInputElement;
    hashInput.addEventListener('input', () => {
      item.hash = hashInput.value;
      dirty = true;
    });

    const variantInput = createElement('input', {
      type: 'text',
      class: 'form-input character-variant-input',
      placeholder: '0',
      value: item.variant || '',
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-label': 'Item variant',
    }) as HTMLInputElement;
    variantInput.addEventListener('input', () => {
      item.variant = variantInput.value;
      dirty = true;
    });

    const removeBtn = createElement(
      'button',
      {
        type: 'button',
        class: 'btn btn-secondary btn-sm btn-icon character-remove-item',
        title: 'Remove item',
        'aria-label': 'Remove item',
      },
      [createSVG('trash', 'w-4 h-4', '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>')],
    ) as HTMLButtonElement;
    removeBtn.addEventListener('click', () => {
      if (!draft) return;
      draft.items.splice(index, 1);
      dirty = true;
      renderEditor();
    });

    return createElement('div', { class: 'character-item-row' }, [
      createElement('div', { class: 'character-slot-cell' }, [slotDropdown]),
      hashInput,
      variantInput,
      removeBtn,
    ]);
  }

  function renderEditor() {
    editorContainer.innerHTML = '';
    if (!draft) {
      editorContainer.appendChild(
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content character-empty' }, [
            createElement('div', { class: 'font-medium mb-2' }, 'No character selected'),
            createElement('p', { class: 'text-muted' }, 'Select a profile on the left, or create a new character to customize its outfit.'),
          ]),
        ]),
      );
      return;
    }

    const current = draft;

    // Tabs: manual outfit editor vs visual clothing browser.
    const tabsBar = createElement('div', { class: 'tabs clothing-editor-tabs mb-4' }, [
      createElement('button', {
        class: `tab ${editorTab === 'items' ? 'active' : ''}`,
        'data-tab': 'items',
      }, 'Outfit Items'),
      createElement('button', {
        class: `tab ${editorTab === 'clothing' ? 'active' : ''}`,
        'data-tab': 'clothing',
      }, 'Clothing Browser'),
    ]);
    editorContainer.appendChild(tabsBar);

    const tabContent = createElement('div', { class: 'clothing-editor-tab-content' });
    editorContainer.appendChild(tabContent);

    if (editorTab === 'clothing') {
      if (!clothingBrowser) {
        const browser = ClothingBrowser();
        clothingBrowser = browser.element;
        // Clean up when the editor is re-rendered (tab switched away).
        const origDestroy = browser.destroy.bind(browser);
        editorContainer.addEventListener('_clothing_destroy', () => origDestroy());
      }
      tabContent.appendChild(clothingBrowser as HTMLElement);
    }

    tabsBar.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const target = (tab as HTMLElement).dataset?.tab;
        if (target === 'items' || target === 'clothing') {
          // Tear down the clothing browser when leaving the tab.
          if (editorTab === 'clothing' && target !== 'clothing') {
            editorContainer.dispatchEvent(new CustomEvent('_clothing_destroy'));
          }
          editorTab = target;
          renderEditor();
        }
      });
    });

    if (editorTab === 'clothing') {
      return;
    }
    const nameInput = createElement('input', {
      type: 'text',
      class: 'form-input',
      id: 'character-name-input',
      placeholder: 'Character name',
      value: current.name || '',
      autocomplete: 'off',
      maxlength: '32',
    }) as HTMLInputElement;
    nameInput.addEventListener('input', () => {
      current.name = nameInput.value;
      dirty = true;
    });

    const genderDropdown = createDropdown({
      id: 'character-gender',
      value: current.gender || 'male',
      options: GENDER_OPTIONS,
      onChange: (value) => {
        current.gender = value;
        dirty = true;
      },
    });

    const addItemBtn = createElement(
      'button',
      { type: 'button', class: 'btn btn-secondary btn-sm', id: 'add-character-item-btn' },
      [
        createSVG('plus', 'w-4 h-4', '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
        'Add Item',
      ],
    ) as HTMLButtonElement;
    addItemBtn.addEventListener('click', () => {
      if (!draft) return;
      if (draft.items.length >= 64) {
        notify('Item Limit Reached', 'A character can hold at most 64 items.', 'warning');
        return;
      }
      draft.items.push({ slot: 'upper', hash: '', variant: '0' });
      dirty = true;
      renderEditor();
      const inputs = editorContainer.querySelectorAll('.character-hash-input');
      (inputs[inputs.length - 1] as HTMLInputElement | undefined)?.focus();
    });

    const items = current.items.length
      ? current.items.map((item, index) => itemRow(item, index))
      : [createElement('div', { class: 'character-items-empty text-muted text-sm' }, 'No items yet. Add clothing or appearance items using their game item hash and variant.')];

    const saveBtn = createElement('button', { type: 'button', class: 'btn btn-primary', id: 'save-character-btn' }, [
      createSVG('save', 'w-4 h-4', '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>'),
      saving ? 'Saving...' : 'Save Character',
    ]) as HTMLButtonElement;
    saveBtn.disabled = saving;
    saveBtn.addEventListener('click', save);

    const prepareCacheBtn = createElement('button', {
      type: 'button', class: 'btn btn-secondary', id: 'prepare-clothing-cache-btn',
      title: 'Prepare a compressed on-demand preview cache for this outfit',
    }, [
      createSVG('cpu', 'w-4 h-4', `<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>`),
      'Prepare Preview Cache',
    ]) as HTMLButtonElement;
    prepareCacheBtn.disabled = saving || current.items.length === 0;
    let preparingCache = false;
    prepareCacheBtn.addEventListener('click', async () => {
      if (preparingCache || current.items.length === 0) return;
      preparingCache = true;
      prepareCacheBtn.disabled = true;
      prepareCacheBtn.innerHTML = '';
      prepareCacheBtn.appendChild(createSVG('loader', 'w-4 h-4 animate-spin', `<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"/>`));
      prepareCacheBtn.appendChild(document.createTextNode(' Preparing...'));
      try {
        const items = current.items.map(item => ({ piece: item.hash || item.slot, variant: item.variant || '0' }));
        const result = await ipc.prepareClothingOutfitCache(items);
        notify(
          'Preview Cache Ready',
          `Compressed ${result.items} item(s) to ${Math.round(result.compressed_bytes / 1024)} KiB. Game files were never modified.`,
          'success'
        );
      } catch (e: any) {
        notify('Cache Preparation Failed', String(e?.message || e), 'error');
      } finally {
        preparingCache = false;
        prepareCacheBtn.innerHTML = '';
        const cpuSvg = `<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>`;
        prepareCacheBtn.appendChild(createSVG('cpu', 'w-4 h-4', cpuSvg));
        prepareCacheBtn.appendChild(document.createTextNode(' Prepare Preview Cache'));
        prepareCacheBtn.disabled = saving || current.items.length === 0;
      }
    });

    const activeBadge = isActive(current)
      ? createElement('span', { class: 'badge badge-accent' }, 'Active')
      : null;

    const headerChildren: HTMLElement[] = [
      createElement('h2', { class: 'card-title' }, current.name ? current.name : 'New Character'),
      activeBadge || createElement('span', { class: 'text-sm text-muted' }, current.id ? 'Inactive' : 'Unsaved'),
    ];

    editorContainer.appendChild(
      createElement('div', { class: 'card' }, [
        createElement('div', { class: 'card-header character-editor-header' }, headerChildren),
        createElement('div', { class: 'card-content' }, [
          createElement('div', { class: 'form-row' }, [
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'character-name-input' }, 'Character Name'),
              nameInput,
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'character-gender' }, 'Body Type'),
              genderDropdown,
            ]),
          ]),
          createElement('div', { class: 'character-items-head' }, [
            createElement('div', {}, [
              createElement('div', { class: 'font-medium' }, 'Outfit Items'),
              createElement('div', { class: 'text-sm text-muted' }, 'Hashes and variants are the values from the game item data. Items are sent in order and stored per slot label.'),
            ]),
            addItemBtn,
          ]),
          createElement('div', { class: 'character-item-labels text-sm text-muted' }, [
            createElement('span', {}, 'Slot'),
            createElement('span', {}, 'Item Hash'),
            createElement('span', {}, 'Variant'),
            createElement('span', {}, ''),
          ]),
          createElement('div', { class: 'character-items' }, items),
          createElement('div', { class: 'character-hint text-sm text-muted' }, [
            createElement('strong', {}, 'How it works: '),
            'The active character is applied when you launch into a multiplayer server. The server saves your outfit with your character and sends it to other players automatically. Changes apply on your next launch.',
          ]),
          createElement('div', { class: 'character-editor-actions' }, [saveBtn, prepareCacheBtn]),
        ]),
      ]),
    );
  }

  function renderAll() {
    renderList();
    renderEditor();
  }

  function select(id: string) {
    const found = store?.characters.find((c) => c.id === id);
    if (!found) return;
    if (dirty && draft && draft.id !== id) {
      if (!confirm('Discard unsaved changes to the current character?')) return;
    }
    selectedId = id;
    draft = cloneProfile(found);
    dirty = false;
    renderAll();
  }

  async function load(force = false) {
    if (loading) return;
    if (dirty && !force) return;
    loading = true;
    renderList();
    try {
      const result = await window.__TAURI__.invoke('get_characters') as CharacterStore;
      store = result;
      const characters = store.characters || [];
      if (!selectedId || !characters.some((c) => c.id === selectedId)) {
        const active = characters.find((c) => c.id === store?.active_id);
        selectedId = active?.id ?? characters[0]?.id ?? null;
      }
      const selected = characters.find((c) => c.id === selectedId);
      draft = selected ? cloneProfile(selected) : null;
      dirty = false;
    } catch (err: any) {
      console.error('Failed to load characters:', err);
      notify('Characters Unavailable', String(err?.message || err), 'error');
    } finally {
      loading = false;
      renderAll();
    }
  }

  async function save() {
    if (!draft || saving) return;
    const name = (draft.name || '').trim();
    if (!name) {
      notify('Name Required', 'Enter a name for this character.', 'warning');
      const input = editorContainer.querySelector('#character-name-input') as HTMLInputElement | null;
      input?.focus();
      return;
    }
    const profile: CharacterProfile = {
      id: draft.id,
      name,
      gender: draft.gender === 'female' ? 'female' : 'male',
      items: draft.items.map((item) => ({
        slot: item.slot || 'other',
        hash: (item.hash || '').trim(),
        variant: (item.variant || '').trim(),
      })),
      updated_at: draft.updated_at || 0,
    };
    const wasNew = !profile.id;
    saving = true;
    renderEditor();
    try {
      const result = await window.__TAURI__.invoke('save_character', { profile }) as CharacterStore;
      store = result;
      const saved = wasNew
        ? [...result.characters].reverse().find((c) => c.name === name)
        : result.characters.find((c) => c.id === profile.id);
      const chosen = saved || result.characters[result.characters.length - 1];
      if (chosen) {
        selectedId = chosen.id;
        draft = cloneProfile(chosen);
      }
      dirty = false;
      notify('Character Saved', `"${name}" was saved. It will be applied on your next multiplayer launch.`, 'success');
    } catch (err: any) {
      console.error('Failed to save character:', err);
      notify('Save Failed', String(err?.message || err), 'error');
    } finally {
      saving = false;
      renderAll();
    }
  }

  async function activate(id: string) {
    try {
      const result = await window.__TAURI__.invoke('set_active_character', { id }) as CharacterStore;
      store = result;
      const active = result.characters.find((c) => c.id === result.active_id);
      if (active) {
        vimpStore.setCharacter(active.name);
        await settingsStore.load();
        notify('Active Character Set', `"${active.name}" will be used when you join a server.`, 'success');
      }
      renderAll();
    } catch (err: any) {
      console.error('Failed to set active character:', err);
      notify('Could Not Set Active Character', String(err?.message || err), 'error');
    }
  }

  async function remove(character: CharacterProfile) {
    if (!character.id) return;
    if (!confirm(`Delete character "${character.name || 'Unnamed'}"? This cannot be undone.`)) return;
    try {
      const result = await window.__TAURI__.invoke('delete_character', { id: character.id }) as CharacterStore;
      store = result;
      if (selectedId === character.id) {
        const active = result.characters.find((c) => c.id === result.active_id);
        selectedId = active?.id ?? result.characters[0]?.id ?? null;
        const next = result.characters.find((c) => c.id === selectedId);
        draft = next ? cloneProfile(next) : null;
        dirty = false;
      }
      notify('Character Deleted', `"${character.name || 'Unnamed'}" was removed.`, 'success');
      renderAll();
    } catch (err: any) {
      console.error('Failed to delete character:', err);
      notify('Delete Failed', String(err?.message || err), 'error');
    }
  }

  newBtn.addEventListener('click', () => {
    if (dirty && draft && !confirm('Discard unsaved changes to the current character?')) return;
    selectedId = '';
    draft = newProfile();
    dirty = false;
    renderAll();
    (editorContainer.querySelector('#character-name-input') as HTMLInputElement | null)?.focus();
  });

  window.addEventListener('navigate', ((event: CustomEvent) => {
    if (event.detail === 'character') {
      // Refresh from disk when returning to the page unless there is unsaved editing.
      if (!dirty) load(false);
      else renderAll();
    }
  }) as EventListener);

  window.addEventListener('beforeunload', (event) => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  renderAll();
  load();

  return page;
}
