// First-run setup wizard.
//
// Shown automatically exactly once (until `first_run_complete` is saved) and
// reopenable from Settings > Build & Performance. Guides the user through:
//   1. Locating the GTA VI installation folder.
//   2. Choosing recommended (maximum resources) or custom build settings.
import { createElement, createSVG } from '../utils/dom';
import { useSettingsStore } from '../stores/settings';
import { useGameStore } from '../stores/game';
import { useNotificationStore } from '../stores/notifications';

interface SystemResources {
  cpu_threads: number;
  recommended_jobs: number;
  recommended_worker_threads: number;
}

let overlay: HTMLElement | null = null;
let resourcesPromise: Promise<SystemResources> | null = null;

function fallbackResources(): SystemResources {
  const cores = Math.max(1, navigator.hardwareConcurrency || 4);
  return {
    cpu_threads: cores,
    recommended_jobs: cores,
    recommended_worker_threads: Math.min(cores, 24),
  };
}

function invoke<T = any>(command: string, args?: any): Promise<T> {
  return window.__TAURI__.invoke(command, args) as Promise<T>;
}

async function getSystemResources(): Promise<SystemResources> {
  if (!resourcesPromise) {
    resourcesPromise = window.__TAURI__?.invoke
      ? invoke<SystemResources>('get_system_resources').catch(() => fallbackResources())
      : Promise.resolve(fallbackResources());
  }
  return resourcesPromise ?? Promise.resolve(fallbackResources());
}

/** Opens the wizard automatically only when setup has not been completed. */
export function initFirstRunSetup() {
  window.addEventListener('open-first-run-setup', () => {
    void openFirstRunSetup();
  });
  if (!useSettingsStore.state.settings.first_run_complete) {
    void openFirstRunSetup();
  }
}

function updateGameStatusUI(pathEl: HTMLElement, statusEl: HTMLElement, dotEl: HTMLElement) {
  const status = useGameStore.state.status;
  const found = !!status.installed && !!status.path;
  pathEl.textContent = status.path || 'Not detected yet - browse to locate your GTA VI folder.';
  statusEl.textContent = found ? 'GTA VI found' : 'GTA VI not found';
  dotEl.classList.toggle('online', found);
  dotEl.classList.toggle('offline', !found);
}

export async function openFirstRunSetup(): Promise<void> {
  if (overlay) return;

  const settingsStore = useSettingsStore;
  const gameStore = useGameStore;
  const notifications = useNotificationStore;
  const settings = settingsStore.state.settings;

  let currentProfile: string = settings.build_profile === 'custom' ? 'custom' : 'recommended';

  const resources = await getSystemResources();

  const gamePathEl = createElement('div', { class: 'setup-game-path', id: 'first-run-game-path' },
    gameStore.state.status.path || 'Checking for GTA VI...');
  const gameStatusEl = createElement('div', { class: 'text-sm text-muted', id: 'first-run-game-status' }, '');
  const gameDotEl = createElement('div', {
    class: `status-indicator ${gameStore.state.status.installed ? 'online' : 'offline'}`,
    id: 'first-run-game-dot',
  }, []);

  const recommendedRadio = createElement('input', {
    type: 'radio', name: 'first-run-profile', id: 'first-run-profile-recommended', value: 'recommended',
  }) as HTMLInputElement;
  const customRadio = createElement('input', {
    type: 'radio', name: 'first-run-profile', id: 'first-run-profile-custom', value: 'custom',
  }) as HTMLInputElement;
  recommendedRadio.checked = currentProfile === 'recommended';
  customRadio.checked = currentProfile === 'custom';

  const workerInput = createElement('input', {
    type: 'number', class: 'form-input', id: 'first-run-worker-threads',
    min: '0', max: String(Math.max(resources.cpu_threads * 2, 24)),
    value: settings.build_worker_threads > 0 ? String(settings.build_worker_threads) : '',
    placeholder: `Auto (${resources.recommended_worker_threads})`,
  }) as HTMLInputElement;
  const jobsInput = createElement('input', {
    type: 'number', class: 'form-input', id: 'first-run-parallel-jobs',
    min: '0', max: String(Math.max(resources.cpu_threads * 2, 24)),
    value: settings.build_parallel_jobs > 0 ? String(settings.build_parallel_jobs) : '',
    placeholder: `Auto (${resources.recommended_jobs})`,
  }) as HTMLInputElement;
  const memoryInput = createElement('input', {
    type: 'number', class: 'form-input', id: 'first-run-memory-mb',
    min: '0', step: '256',
    value: settings.build_memory_mb > 0 ? String(settings.build_memory_mb) : '',
    placeholder: 'Auto',
  }) as HTMLInputElement;

  const customFields = createElement('div', { class: 'setup-custom-grid', id: 'first-run-custom-fields' }, [
    createElement('div', { class: 'form-group' }, [
      createElement('label', { class: 'form-label', for: 'first-run-worker-threads' }, 'Shader worker threads'),
      workerInput,
      createElement('div', { class: 'text-sm text-muted' }, '0 = automatic (all detected threads, max 24).'),
    ]),
    createElement('div', { class: 'form-group' }, [
      createElement('label', { class: 'form-label', for: 'first-run-parallel-jobs' }, 'Parallel build jobs'),
      jobsInput,
      createElement('div', { class: 'text-sm text-muted' }, '0 = automatic (all detected CPU threads).'),
    ]),
    createElement('div', { class: 'form-group' }, [
      createElement('label', { class: 'form-label', for: 'first-run-memory-mb' }, 'Memory budget (MiB)'),
      memoryInput,
      createElement('div', { class: 'text-sm text-muted' }, '0 = automatic.'),
    ]),
  ]);

  function syncProfileUI() {
    recommendedRadio.checked = currentProfile === 'recommended';
    customRadio.checked = currentProfile === 'custom';
    customFields.classList.toggle('is-disabled', currentProfile !== 'custom');
    workerInput.disabled = currentProfile !== 'custom';
    jobsInput.disabled = currentProfile !== 'custom';
    memoryInput.disabled = currentProfile !== 'custom';
    modal.querySelector('#setup-option-recommended')?.classList.toggle('is-selected', currentProfile === 'recommended');
    modal.querySelector('#setup-option-custom')?.classList.toggle('is-selected', currentProfile === 'custom');
  }

  const recommendedCard = createElement('label', {
    class: 'setup-option', id: 'setup-option-recommended', for: 'first-run-profile-recommended',
  }, [
    recommendedRadio,
    createElement('div', { class: 'setup-option-content' }, [
      createElement('div', { class: 'setup-option-title' }, [
        'Recommended',
        createElement('span', { class: 'badge badge-accent' }, 'Maximum resources'),
      ]),
      createElement('div', { class: 'text-sm text-muted', id: 'first-run-recommended-desc' },
        `Uses all ${resources.cpu_threads} detected CPU thread${resources.cpu_threads === 1 ? '' : 's'} ` +
        `and ${resources.recommended_jobs} parallel job${resources.recommended_jobs === 1 ? '' : 's'} ` +
        'for the fastest shader preparation and runtime builds.'),
    ]),
  ]);
  const customCard = createElement('label', {
    class: 'setup-option', id: 'setup-option-custom', for: 'first-run-profile-custom',
  }, [
    customRadio,
    createElement('div', { class: 'setup-option-content' }, [
      createElement('div', { class: 'setup-option-title' }, 'Custom'),
      createElement('div', { class: 'text-sm text-muted' },
        'Set your own worker thread count, parallel build jobs and memory budget.'),
    ]),
  ]);

  const detectBtn = createElement('button', {
    type: 'button', class: 'btn btn-primary', id: 'first-run-detect-game',
  }, [
    createSVG('search', 'w-5 h-5', '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>'),
    'Auto-Detect',
  ]);

  const browseBtn = createElement('button', {
    type: 'button', class: 'btn btn-secondary', id: 'first-run-browse-game',
  }, [
    createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
    'Browse...',
  ]);

  const skipBtn = createElement('button', {
    type: 'button', class: 'btn btn-secondary', id: 'first-run-skip',
  }, 'Skip for now');

  const finishBtn = createElement('button', {
    type: 'button', class: 'btn btn-primary', id: 'first-run-finish',
  }, 'Finish Setup');

  const closeBtn = createElement('button', {
    type: 'button', class: 'modal-close', id: 'first-run-close', 'aria-label': 'Close setup',
  }, '×');

  const modal = createElement('div', {
    class: 'modal first-run-modal', role: 'dialog', 'aria-modal': 'true',
    'aria-labelledby': 'first-run-title',
  }, [
    createElement('div', { class: 'modal-header' }, [
      createElement('div', {}, [
        createElement('h2', { class: 'modal-title', id: 'first-run-title' }, 'Welcome to alt:VI'),
        createElement('p', { class: 'text-sm text-muted' }, 'A quick setup so the launcher uses your game folder and full PC resources.'),
      ]),
      closeBtn,
    ]),
    createElement('div', { class: 'modal-body' }, [
      createElement('div', { class: 'setup-section' }, [
        createElement('h3', { class: 'setup-section-title' }, '1. GTA VI game folder'),
        createElement('div', { class: 'setup-game-card' }, [
          createElement('div', { class: 'flex items-start gap-3' }, [
            gameDotEl,
            createElement('div', { class: 'min-w-0' }, [
              gamePathEl,
              gameStatusEl,
            ]),
          ]),
          createElement('div', { class: 'flex gap-3 flex-wrap mt-4' }, [detectBtn, browseBtn]),
        ]),
      ]),
      createElement('div', { class: 'setup-section' }, [
        createElement('h3', { class: 'setup-section-title' }, '2. Build & performance resources'),
        createElement('p', { class: 'text-sm text-muted mb-4' },
          'Choose how much of your PC the launcher may use for shader preparation and local runtime builds.'),
        createElement('div', { class: 'setup-option-grid' }, [recommendedCard, customCard]),
        customFields,
      ]),
    ]),
    createElement('div', { class: 'modal-footer' }, [
      createElement('div', { class: 'text-sm text-muted' }, 'You can change these any time in Settings.'),
      createElement('div', { class: 'flex gap-3' }, [skipBtn, finishBtn]),
    ]),
  ]);

  overlay = createElement('div', { class: 'modal-overlay first-run-overlay', id: 'first-run-modal' }, [modal]);
  document.body.appendChild(overlay);

  recommendedRadio.addEventListener('change', () => {
    if (recommendedRadio.checked) {
      currentProfile = 'recommended';
      syncProfileUI();
    }
  });
  customRadio.addEventListener('change', () => {
    if (customRadio.checked) {
      currentProfile = 'custom';
      syncProfileUI();
    }
  });

  function updateGameStatus() {
    updateGameStatusUI(gamePathEl, gameStatusEl, gameDotEl);
  }
  updateGameStatus();

  async function refreshGameStatus(fromBackend = true) {
    if (fromBackend) {
      try {
        const status = await invoke<any>('get_game_status');
        gameStore.updateStatus(status);
        if (status?.path) {
          useSettingsStore.state.settings.game_install_path = status.path;
        }
      } catch (e) {
        console.error('Failed to refresh game status:', e);
      }
    }
    updateGameStatus();
  }

  // Refresh status in case startup detection finished after the modal opened.
  void refreshGameStatus(true);

  function setGameButtonsBusy(busy: boolean) {
    (detectBtn as HTMLButtonElement).disabled = busy;
    (browseBtn as HTMLButtonElement).disabled = busy;
  }

  detectBtn.addEventListener('click', async () => {
    setGameButtonsBusy(true);
    gameStatusEl.textContent = 'Searching for GTA VI...';
    try {
      const status = await invoke<any>('detect_game_installation');
      gameStore.updateStatus(status);
      if (status?.path) {
        settingsStore.state.settings.game_install_path = status.path;
      }
    } catch (e: any) {
      gameStatusEl.textContent = String(e?.message || e);
      notifications.add({
        title: 'Game Not Found',
        message: String(e?.message || e),
        level: 'warning',
      });
    } finally {
      setGameButtonsBusy(false);
      updateGameStatus();
    }
  });

  browseBtn.addEventListener('click', async () => {
    setGameButtonsBusy(true);
    try {
      const selected = await invoke<string | null>('select_game_directory');
      if (selected) {
        settingsStore.state.settings.game_install_path = selected;
        await settingsStore.save();
        const status = await invoke<any>('detect_game_installation');
        gameStore.updateStatus(status);
        if (status?.path) {
          settingsStore.state.settings.game_install_path = status.path;
        }
      }
    } catch (e: any) {
      gameStatusEl.textContent = String(e?.message || e);
      notifications.add({
        title: 'Invalid Game Folder',
        message: String(e?.message || e),
        level: 'error',
      });
    } finally {
      setGameButtonsBusy(false);
      updateGameStatus();
    }
  });

  function closeOverlay() {
    overlay?.remove();
    overlay = null;
    window.removeEventListener('keydown', onKeyDown);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      void completeSetup(false);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  async function completeSetup(applyChanges: boolean) {
    try {
      const current = settingsStore.state.settings;
      if (applyChanges) {
        current.build_profile = currentProfile;
        if (currentProfile === 'custom') {
          current.build_worker_threads = Math.max(0, Math.round(Number(workerInput.value) || 0));
          current.build_parallel_jobs = Math.max(0, Math.round(Number(jobsInput.value) || 0));
          current.build_memory_mb = Math.max(0, Math.round(Number(memoryInput.value) || 0));
        } else {
          current.build_worker_threads = 0;
          current.build_parallel_jobs = 0;
          current.build_memory_mb = 0;
        }
      }
      current.first_run_complete = true;
      await settingsStore.save();
      if (applyChanges) {
        notifications.add({
          title: 'Setup Complete',
          message: currentProfile === 'recommended'
            ? `Using the recommended profile with all ${resources.cpu_threads} CPU threads.`
            : 'Custom build resource settings saved.',
          level: 'success',
        });
      }
      closeOverlay();
    } catch (e: any) {
      notifications.add({
        title: 'Could Not Save Setup',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  }

  skipBtn.addEventListener('click', () => { void completeSetup(false); });
  finishBtn.addEventListener('click', () => { void completeSetup(true); });
  closeBtn.addEventListener('click', () => { void completeSetup(false); });

  syncProfileUI();
  finishBtn.focus();
}
