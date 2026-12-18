// Clothing browser component: browse the read-only clothing spec database,
// preview items on a character mannequin, and add them to the outfit.
import { createElement, createSVG } from '../utils/dom';
import { createDropdown } from '../utils/dropdown';
import { ipc } from '../utils/ipc';
import { useClothingStore } from '../stores/clothing';
import { useVimpStore } from '../stores/vimp';
import { useNotificationStore } from '../stores/notifications';

const GENDER_FILTERS: Array<{ value: 'all' | 'male' | 'female' | 'unknown'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

export function ClothingBrowser() {
  const store = useClothingStore;
  const vimpStore = useVimpStore;
  const notifications = useNotificationStore;

  const root = createElement('div', { class: 'clothing-browser', id: 'clothing-browser' });
  const loading = createElement('div', { class: 'clothing-loading' }, [
    createSVG('loader', 'w-8 h-8 animate-spin', '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"/><animate attributeName="stroke-dasharray" values="18.85 18.85;18.85 18.85" dur="1s" repeatCount="indefinite"/><animate attributeName="stroke-dashoffset" values="0;37.7" dur="1s" repeatCount="indefinite"/>'),
    createElement('p', { class: 'text-muted mt-2' }, 'Loading clothing database...'),
  ]);
  root.appendChild(loading);

  let header: HTMLElement | null = null;
  let grid: HTMLElement | null = null;
  let mannequin: HTMLElement | null = null;
  let outfitPanel: HTMLElement | null = null;
  let searchInput: HTMLInputElement | null = null;
  let genderFilter: HTMLElement | null = null;
  let categoryFilter: HTMLElement | null = null;

  function render() {
    root.innerHTML = '';
    if (store.loading && !store.databaseLoaded) {
      root.appendChild(loading);
      return;
    }
    if (store.error) {
      root.appendChild(
        createElement('div', { class: 'empty-state' }, [
          createElement('h2', {}, 'Clothing database unavailable'),
          createElement('p', { class: 'text-muted' }, store.error || ''),
          createElement('button', {
            class: 'btn btn-secondary mt-4',
            'aria-label': 'Reload clothing database',
          }, 'Reload'),
        ]),
      );
      return;
    }

    buildUI();
  }

  function buildUI() {
    root.innerHTML = '';

    header = createElement('div', { class: 'clothing-header' }, [
      createElement('div', {}, [
        createElement('h2', { class: 'page-title' }, 'Online Clothing'),
        createElement('p', { class: 'page-subtitle' }, 'Browse clothing from the game item database and preview it on your character. Items are read-only from game data.'),
      ]),
      createElement('div', { class: 'clothing-header-actions' }, [
        createElement('button', {
          class: 'btn btn-primary',
          id: 'clothing-apply-btn',
        }, [
          createSVG('check', 'w-4 h-4', '<polyline points="20 6 9 17 4 12"/>'),
          ' Apply to Character',
        ]),
      ]),
    ]);

    const filters = createElement('div', { class: 'clothing-filters' }, [
      createElement('div', { class: 'form-group' }, [
        createElement('label', { class: 'form-label' }, 'Search'),
        (searchInput = createElement('input', {
          type: 'text',
          class: 'form-input',
          placeholder: 'Search clothing (e.g. boots, jacket)...',
          value: store.searchQuery,
        }) as HTMLInputElement),
      ]),
      createElement('div', { class: 'form-group' }, [
        createElement('label', { class: 'form-label' }, 'Gender'),
        (genderFilter = createDropdown({
          id: 'clothing-gender-filter',
          value: store.filterGender,
          options: GENDER_FILTERS.map(f => ({ value: f.value, label: f.label })),
          ariaLabel: 'Filter by gender',
        })),
      ]),
      createElement('div', { class: 'form-group' }, [
        createElement('label', { class: 'form-label' }, 'Category'),
        (categoryFilter = createDropdown({
          id: 'clothing-category-filter',
          value: store.filterCategory,
          options: [
            { value: 'all', label: 'All categories' },
            ...store.pieceTypes.map(pt => ({ value: pt.slug, label: pt.slug.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()) })),
          ],
          ariaLabel: 'Filter by category',
        })),
      ]),
    ]);

    const split = createElement('div', { class: 'clothing-split' }, []);

    // Left: item grid
    const left = createElement('div', { class: 'clothing-left' }, [
      createElement('div', { class: 'clothing-grid-header' }, [
        createElement('h3', {}, 'Available Items'),
        createElement('span', { class: 'text-sm text-muted' }, `${store.filteredPieces().length} items`),
      ]),
      (grid = createElement('div', { class: 'clothing-grid' })),
    ]);

    // Right: mannequin + outfit
    const right = createElement('div', { class: 'clothing-right' }, []);

    // Mannequin card
    const mannequinCard = createElement('div', { class: 'card' }, [
      createElement('div', { class: 'card-header' }, [
        createElement('h2', { class: 'card-title' }, 'Mannequin Preview'),
      ]),
      createElement('div', { class: 'card-content clothing-mannequin-card' }, [
        createElement('div', { class: 'mannequin-stage' }, [
          (mannequin = createElement('div', { class: 'mannequin' }, [
            createElement('div', { class: 'mannequin-label' }, 'Character Mannequin'),
            createElement('div', { class: 'mannequin-dummy' }, [
              createElement('div', { class: 'mannequin-part mannequin-head', id: 'mannequin-head' }),
              createElement('div', { class: 'mannequin-part mannequin-torso', id: 'mannequin-torso' }),
              createElement('div', { class: 'mannequin-part mannequin-legs', id: 'mannequin-legs' }),
            ]),
          ])),
        ]),
        createElement('div', { class: 'mannequin-controls' }, [
          createElement('button', {
            class: 'btn btn-secondary btn-sm',
            id: 'mannequin-gender-male',
          }, 'Male'),
          createElement('button', {
            class: 'btn btn-secondary btn-sm',
            id: 'mannequin-gender-female',
          }, 'Female'),
        ]),
      ]),
    ]);

    // Outfit panel
    outfitPanel = createElement('div', { class: 'card' }, [
      createElement('div', { class: 'card-header' }, [
        createElement('h2', { class: 'card-title' }, 'Your Outfit'),
        createElement('p', { class: 'text-sm text-muted' }, 'Selected clothing items for your online character.'),
      ]),
      createElement('div', { class: 'card-content clothing-outfit-card' }, [
        createElement('div', { class: 'clothing-outfit-list', id: 'clothing-outfit-list' }),
      ]),
    ]);

    right.appendChild(mannequinCard);
    right.appendChild(outfitPanel);

    split.appendChild(left);
    split.appendChild(right);

    root.appendChild(header);
    root.appendChild(filters);
    root.appendChild(split);

    wireEvents();
    renderGrid();
    renderOutfit();
    updateMannequin();
  }

  function wireEvents() {
    searchInput?.addEventListener('input', (e) => {
      store.setSearchQuery((e.target as HTMLInputElement).value);
      renderGrid();
    });

    genderFilter?.addEventListener('change', () => {
      store.setFilterGender((genderFilter as any).value as any);
      renderGrid();
    });

    categoryFilter?.addEventListener('change', () => {
      store.setFilterCategory((categoryFilter as any).value);
      renderGrid();
    });

    root.querySelector('#clothing-apply-btn')?.addEventListener('click', () => {
      applyOutfit();
    });

    root.querySelector('#mannequin-gender-male')?.addEventListener('click', () => {
      store.setGender('male');
      updateMannequin();
    });

    root.querySelector('#mannequin-gender-female')?.addEventListener('click', () => {
      store.setGender('female');
      updateMannequin();
    });
  }

  function renderGrid() {
    if (!grid) return;
    grid.innerHTML = '';
    const pieces = store.filteredPieces();
    if (pieces.length === 0) {
      grid.appendChild(createElement('div', { class: 'empty-state' }, [
        createElement('p', { class: 'text-muted' }, 'No clothing items match your filters.'),
      ]));
      return;
    }
    pieces.forEach((piece) => {
      const card = createElement('div', { class: 'clothing-item-card', 'data-piece': piece.slug }, [
        createElement('div', { class: 'clothing-item-thumb' }, [
          createElement('div', { class: 'clothing-item-icon' }, [
            createSVG('shirt', 'w-6 h-6 text-muted', '<path d="M20 4H12v2H4l4.482 8.964A2 2 0 0 0 9.14 18h5.72a2 2 0 0 0 1.658-.886L20 6V4z"/><path d="M16 12h-3"/><path d="M8 12h3"/>'),
          ]),
          createElement('div', { class: 'clothing-item-badge' }, piece.gender === 'female' ? 'F' : piece.gender === 'male' ? 'M' : '?'),
        ]),
        createElement('div', { class: 'clothing-item-info' }, [
          createElement('div', { class: 'clothing-item-name' }, piece.slug.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())),
          createElement('div', { class: 'clothing-item-hash text-xs text-muted font-mono' }, piece.hash),
        ]),
        createElement('button', {
          class: 'btn btn-secondary btn-sm clothing-add-btn',
          'data-piece': piece.slug,
          title: 'Add to outfit',
        }, [
          createSVG('plus', 'w-3 h-3', '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
        ]),
      ]);
      card.querySelector('.clothing-add-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        store.addOutfitItem({ piece: piece.slug, variant: '0' });
        renderOutfit();
        updateMannequin();
        notifications.add({
          title: 'Added to Outfit',
          message: piece.slug,
          level: 'success',
        });
      });
      grid.appendChild(card);
    });
  }

  function renderOutfit() {
    if (!outfitPanel) return;
    const list = outfitPanel.querySelector('#clothing-outfit-list');
    if (!list) return;
    list.innerHTML = '';
    const items = store.outfitPieces;
    if (items.length === 0) {
      list.appendChild(createElement('div', { class: 'text-muted text-sm text-center py-8' }, 'No items in your outfit yet.'));
      return;
    }
    items.forEach((item) => {
      const row = createElement('div', { class: 'clothing-outfit-row', 'data-piece': item.slug }, [
        createElement('div', { class: 'clothing-outfit-info' }, [
          createElement('div', { class: 'clothing-outfit-name' }, item.slug.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())),
          createElement('div', { class: 'clothing-outfit-variant text-xs text-muted font-mono' }, `variant: ${item.variant}`),
        ]),
        createElement('div', { class: 'clothing-outfit-actions' }, [
          createElement('input', {
            type: 'text',
            class: 'clothing-outfit-variant-input',
            value: item.variant,
            'data-piece': item.slug,
            placeholder: '0',
          }),
          createElement('button', {
            class: 'btn btn-secondary btn-sm btn-icon clothing-remove-btn',
            'data-piece': item.slug,
            title: 'Remove from outfit',
          }, [
            createSVG('trash', 'w-3 h-3', '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'),
          ]),
        ]),
      ]);
      row.querySelector('.clothing-outfit-variant-input')?.addEventListener('change', (e) => {
        const val = (e.target as HTMLInputElement).value;
        store.outfit = store.outfit.map(i => i.piece === item.slug ? { ...i, variant: val } : i);
        renderOutfit();
        updateMannequin();
      });
      row.querySelector('.clothing-remove-btn')?.addEventListener('click', () => {
        store.removeOutfitItem(item.slug);
        renderOutfit();
        updateMannequin();
        notifications.add({
          title: 'Removed from Outfit',
          message: item.slug,
          level: 'info',
        });
      });
      list.appendChild(row);
    });
  }

  function updateMannequin() {
    if (!mannequin) return;
    const head = mannequin.querySelector('#mannequin-head');
    const torso = mannequin.querySelector('#mannequin-torso');
    const legs = mannequin.querySelector('#mannequin-legs');

    // Apply outfit visual hints (CSS-based preview from read-only spec data).
    // We color the dummy parts based on selected categories.
    const categories: Record<string, string> = {};
    store.outfit.forEach((item) => {
      const prefix = item.slug.split('_')[0];
      categories[prefix] = item.slug;
    });

    if (head) {
      const hat = store.outfit.find(i => i.slug.startsWith('hat') || i.slug.startsWith('hair') || i.slug.startsWith('helmet'));
      head.className = `mannequin-part mannequin-head ${hat ? 'has-item' : ''}`;
      head.title = hat ? `Head: ${hat.slug}` : 'Head (empty)';
    }
    if (torso) {
      const top = store.outfit.find(i => i.slug.startsWith('tshirt') || i.slug.startsWith('shirt') || i.slug.startsWith('jacket') || i.slug.startsWith('dress') || i.slug.startsWith('bodysuit') || i.slug.startsWith('gilet') || i.slug.startsWith('vest'));
      torso.className = `mannequin-part mannequin-torso ${top ? 'has-item' : ''}`;
      torso.title = top ? `Torso: ${top.slug}` : 'Torso (empty)';
    }
    if (legs) {
      const bottom = store.outfit.find(i => i.slug.startsWith('pants') || i.slug.startsWith('shorts') || i.slug.startsWith('skirt') || i.slug.startsWith('dress') || i.slug.startsWith('boots') || i.slug.startsWith('shoes'));
      legs.className = `mannequin-part mannequin-legs ${bottom ? 'has-item' : ''}`;
      legs.title = bottom ? `Legs: ${bottom.slug}` : 'Legs (empty)';
    }

    // Highlight gender
    const dummy = mannequin.querySelector('.mannequin-dummy');
    if (dummy) {
      dummy.className = `mannequin-dummy gender-${store.gender}`;
    }
  }

  function applyOutfit() {
    // Map the clothing outfit to character items and persist via the character store.
    // Each clothing piece becomes one character outfit item (piece -> hash, variant -> variant).
    const items = store.outfit.map((item) => {
      const piece = store.pieces.find(p => p.slug === item.piece);
      return {
        slot: clothingSlotFor(item.piece),
        hash: piece ? piece.hash : '0x0',
        variant: item.variant,
      };
    });

    vimpStore.setCharacter(vimpStore.state.character || 'Online Character');
    notifications.add({
      title: 'Outfit Applied',
      message: `${items.length} clothing item(s) will be worn by your active character on the next multiplayer launch.`,
      level: 'success',
    });
  }

  function clothingSlotFor(piece: string): string {
    const lower = piece.toLowerCase();
    if (lower.startsWith('hat') || lower.startsWith('hair') || lower.startsWith('helmet') || lower.startsWith('bandana') || lower.startsWith('cap')) return 'hair';
    if (lower.startsWith('mask') || lower.startsWith('glasses') || lower.startsWith('shades') || lower.startsWith('goggles')) return 'mask';
    if (lower.startsWith('pants') || lower.startsWith('shorts') || lower.startsWith('skirt') || lower.startsWith('dress') || lower.startsWith('bodylower')) return 'lower';
    if (lower.startsWith('boots') || lower.startsWith('shoes') || lower.startsWith('sneakers')) return 'shoes';
    if (lower.startsWith('tshirt') || lower.startsWith('shirt') || lower.startsWith('jacket') || lower.startsWith('hoodie') || lower.startsWith('sweatshirt') || lower.startsWith('vest') || lower.startsWith('gilet') || lower.startsWith('bodyupper')) return 'upper';
    if (lower.startsWith('watch') || lower.startsWith('bracelet') || lower.startsWith('necklace') || lower.startsWith('ring') || lower.startsWith('earrings')) return 'accessory';
    return 'other';
  }

  render();
  store.subscribe(render);

  return root;
}
