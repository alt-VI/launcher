// Play Page - the alt:VI 3-click flow:
//   1. Get Runtimes    -> runs the bundled get-runtimes.ps1 with live progress
//   2. Prepare Shaders -> prepares the shader cache through the bundled runtime
//   3. Play / Multiplayer -> singleplayer launch or alt:VI masterlist browser
import { createElement, createSVG } from '../utils/dom';
import { useGameStore } from '../stores/game';
import { useVimpStore } from '../stores/vimp';
import { useSettingsStore } from '../stores/settings';
import { useNotificationStore } from '../stores/notifications';

export function PlayPage() {
  const gameStore = useGameStore;
  const vimpStore = useVimpStore;
  const settingsStore = useSettingsStore;
  const notifications = useNotificationStore;

  const initialUsername =
    settingsStore.state.settings.vimp_username || vimpStore.state.username || '';
  const initialCharacter =
    settingsStore.state.settings.character_name || vimpStore.state.character || '';

  const page = createElement('div', { id: 'page-play', class: 'page active altvi-flow' });

  // Hero header
  page.appendChild(
    createElement('div', { class: 'page-header' }, [
      createElement('div', {}, [
        createElement('h1', { class: 'page-title' }, 'alt:VI'),
        createElement('p', { class: 'page-subtitle' }, 'GTA VI multiplayer - everything is bundled. Three clicks and you are in.'),
      ]),
    ]),
  );

  // ---------------- Step 1: Get Runtimes ----------------
  const runtimesLog = createElement('pre', { class: 'task-log hidden', id: 'get-runtimes-log' }, '');
  const runtimesProgressFill = createElement('div', {
    class: 'flow-progress-fill',
    id: 'get-runtimes-progress-bar',
  });
  const runtimesProgressPercent = createElement('span', {
    class: 'flow-progress-percent',
    id: 'get-runtimes-progress-percent',
  }, '0%');
  const runtimesProgressMessage = createElement('span', {
    class: 'flow-progress-message',
    id: 'get-runtimes-progress-message',
  }, '');
  const runtimesProgress = createElement('div', {
    class: 'flow-progress hidden',
    id: 'get-runtimes-progress',
    role: 'progressbar',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    'aria-valuenow': '0',
    'aria-label': 'Runtime installation progress',
  }, [
    createElement('div', { class: 'flow-progress-track' }, [runtimesProgressFill]),
    createElement('div', { class: 'flow-progress-meta' }, [runtimesProgressMessage, runtimesProgressPercent]),
  ]);
  const runtimesBtn = createElement('button', { class: 'btn btn-primary btn-lg flow-btn', id: 'get-runtimes-btn' }, [
    createSVG('download', 'w-5 h-5', '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
    createElement('span', {}, 'Get Runtimes'),
  ]);
  page.appendChild(
    createElement('div', { class: 'card flow-card', id: 'step-get-runtimes-card' }, [
      createElement('div', { class: 'flow-step-head' }, [
        createElement('div', { class: 'flow-step-num', id: 'step-get-runtimes-num' }, '1'),
        createElement('div', {}, [
          createElement('h2', { class: 'card-title' }, 'Get Runtimes'),
          createElement('div', { class: 'text-sm text-muted' }, 'Downloads and verifies the runtime components (D3D12, DLSS, FSR, XeSS, Streamline, MFG, SDL3).'),
        ]),
      ]),
      createElement('div', { class: 'flow-step-body' }, [
        runtimesBtn,
        createElement('div', { class: 'flow-status', id: 'get-runtimes-status' }, 'Ready.'),
        runtimesProgress,
        runtimesLog,
      ]),
    ]),
  );

  // ---------------- Step 2: Prepare Shaders ----------------
  const shadersLog = createElement('pre', { class: 'task-log hidden', id: 'prepare-shaders-log' }, '');
  const shadersProgressFill = createElement('div', {
    class: 'flow-progress-fill',
    id: 'prepare-shaders-progress-bar',
  });
  const shadersProgressPercent = createElement('span', {
    class: 'flow-progress-percent',
    id: 'prepare-shaders-progress-percent',
  }, '0%');
  const shadersProgressMessage = createElement('span', {
    class: 'flow-progress-message',
    id: 'prepare-shaders-progress-message',
  }, '');
  const shadersProgressMeta = createElement('span', {
    class: 'flow-progress-message',
    id: 'prepare-shaders-progress-eta',
  }, '');
  const shadersProgress = createElement('div', {
    class: 'flow-progress hidden',
    id: 'prepare-shaders-progress',
    role: 'progressbar',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    'aria-valuenow': '0',
    'aria-label': 'Shader preparation progress',
  }, [
    createElement('div', { class: 'flow-progress-track' }, [shadersProgressFill]),
    createElement('div', { class: 'flow-progress-meta' }, [shadersProgressMessage, shadersProgressPercent, shadersProgressMeta]),
  ]);
  const shadersBtn = createElement('button', { class: 'btn btn-primary btn-lg flow-btn', id: 'prepare-shaders-btn' }, [
    createSVG('cpu', 'w-5 h-5', '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>'),
    createElement('span', {}, 'Prepare Shaders'),
  ]);
  page.appendChild(
    createElement('div', { class: 'card flow-card', id: 'step-prepare-shaders-card' }, [
      createElement('div', { class: 'flow-step-head' }, [
        createElement('div', { class: 'flow-step-num', id: 'step-prepare-shaders-num' }, '2'),
        createElement('div', {}, [
          createElement('h2', { class: 'card-title' }, 'Prepare Shaders'),
          createElement('div', { class: 'text-sm text-muted' }, 'Compiles and warms the gameplay shader cache through the bundled alt:VI runtime.'),
        ]),
      ]),
      createElement('div', { class: 'flow-step-body' }, [
        shadersBtn,
        createElement('div', { class: 'flow-status', id: 'prepare-shaders-status' }, 'Ready.'),
        shadersProgress,
        shadersLog,
      ]),
    ]),
  );

  // ---------------- Step 3: Play / Multiplayer ----------------
  const launchBtn = createElement('button', { class: 'btn btn-primary btn-lg flow-btn play-main-btn', id: 'launch-btn' }, [
    createSVG('play', 'w-5 h-5', '<polygon points="5 3 19 12 5 21 5 3"/>'),
    createElement('span', { id: 'launch-btn-label' }, 'Play Singleplayer'),
  ]);
  const playMenuToggle = createElement('button', {
    type: 'button',
    class: 'btn btn-primary btn-lg play-menu-toggle',
    id: 'play-menu-toggle',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false',
    'aria-label': 'More launch options',
    title: 'More launch options',
  }, [
    createSVG('chevron-up', 'w-4 h-4', '<polyline points="18 15 12 9 6 15" stroke="white" stroke-width="2"/>'),
  ]);
  const playNowMenuItem = createElement('button', {
    type: 'button', class: 'play-menu-item', id: 'play-now-menu-btn', role: 'menuitem',
  }, [
    createSVG('play', 'w-5 h-5', '<polygon points="5 3 19 12 5 21 5 3"/>'),
    createElement('div', { class: 'play-menu-text' }, [
      createElement('span', { class: 'play-menu-title' }, 'Play now'),
      createElement('span', { class: 'play-menu-desc' }, 'Start immediately with the existing shader cache.'),
    ]),
  ]);
  const warmupPlayMenuItem = createElement('button', {
    type: 'button', class: 'play-menu-item', id: 'warmup-play-btn', role: 'menuitem',
  }, [
    createSVG('cpu', 'w-5 h-5', '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>'),
    createElement('div', { class: 'play-menu-text' }, [
      createElement('span', { class: 'play-menu-title' }, 'Warmup shader cache & Play'),
      createElement('span', { class: 'play-menu-desc' }, 'Takes longer to start but is smoother once the game is running.'),
    ]),
  ]);
  const playMenu = createElement('div', {
    class: 'play-menu hidden',
    id: 'play-menu',
    role: 'menu',
    'aria-label': 'Play options',
  }, [playNowMenuItem, warmupPlayMenuItem]);
  const playSplit = createElement('div', { class: 'play-split', id: 'play-split' }, [
    launchBtn,
    playMenuToggle,
    playMenu,
  ]);

  const playWarmupFill = createElement('div', { class: 'flow-progress-fill', id: 'play-warmup-progress-bar' });
  const playWarmupPercent = createElement('span', { class: 'flow-progress-percent', id: 'play-warmup-progress-percent' }, '0%');
  const playWarmupMessage = createElement('span', { class: 'flow-progress-message', id: 'play-warmup-progress-message' }, '');
  const playWarmupProgress = createElement('div', {
    class: 'flow-progress hidden',
    id: 'play-warmup-progress',
    role: 'progressbar',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    'aria-valuenow': '0',
    'aria-label': 'Shader warmup and launch progress',
  }, [
    createElement('div', { class: 'flow-progress-track' }, [playWarmupFill]),
    createElement('div', { class: 'flow-progress-meta' }, [playWarmupMessage, playWarmupPercent]),
  ]);

  const mpBtn = createElement('button', { class: 'btn btn-secondary btn-lg flow-btn', id: 'open-multiplayer-btn' }, [
    createSVG('globe', 'w-5 h-5', '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
    createElement('span', {}, 'Multiplayer'),
  ]);
  page.appendChild(
    createElement('div', { class: 'card flow-card', id: 'step-play-card' }, [
      createElement('div', { class: 'flow-step-head' }, [
        createElement('div', { class: 'flow-step-num', id: 'step-play-num' }, '3'),
        createElement('div', {}, [
          createElement('h2', { class: 'card-title' }, 'Play / Multiplayer'),
          createElement('div', { class: 'text-sm text-muted' }, 'Launch GTA VI singleplayer, or open the alt:VI server browser and auto-connect.'),
        ]),
      ]),
      createElement('div', { class: 'flow-step-body' }, [
        createElement('div', { class: 'play-identity-grid' }, [
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'mp-username' }, 'Player Name'),
            createElement('input', {
              type: 'text', class: 'form-input', id: 'mp-username', placeholder: 'Player',
              value: initialUsername, autocomplete: 'off',
            }),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'mp-character' }, 'Online Character'),
            createElement('div', { class: 'character-input-row' }, [
              createElement('input', {
                type: 'text', class: 'form-input', id: 'mp-character', placeholder: 'Character name',
                value: initialCharacter, autocomplete: 'off',
              }),
              createElement('button', {
                type: 'button',
                class: 'btn btn-secondary btn-sm',
                id: 'customize-character-btn',
                title: 'Customize Character',
              }, 'Customize Character'),
            ]),
          ]),
        ]),
        createElement('div', { class: 'play-action-grid' }, [playSplit, mpBtn]),
        playWarmupProgress,
        createElement('div', { class: 'flow-status', id: 'play-status' }, 'Checking runtime...'),
      ]),
    ]),
  );

  // ---------------- Behaviour ----------------
  let runtimesBusy = false;
  let shadersBusy = false;
  let playBusy = false;
  let playMenuOpen = false;
  let playWarmupActive = false;

  const setText = (id: string, text: string) => {
    const el = page.querySelector(`#${id}`);
    if (el) el.textContent = text;
  };

  function setPlayMenuOpen(open: boolean) {
    playMenuOpen = open;
    playMenu.classList.toggle('hidden', !open);
    playMenuToggle.setAttribute('aria-expanded', String(open));
  }

  function setPlayWarmupProgress(percent: number, message: string, stage = '') {
    const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
    playWarmupProgress.classList.remove('hidden');
    playWarmupProgress.classList.toggle('is-error', stage === 'error');
    playWarmupProgress.classList.toggle('is-complete', clamped >= 100 && stage !== 'error');
    playWarmupProgress.setAttribute('aria-valuenow', String(Math.round(clamped)));
    playWarmupFill.style.width = `${clamped}%`;
    playWarmupPercent.textContent = `${Math.round(clamped)}%`;
    if (message) playWarmupMessage.textContent = message;
  }

  function setRuntimesProgress(percent: number, message: string, stage = '') {
    const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
    runtimesProgress.classList.remove('hidden');
    runtimesProgress.classList.toggle('is-error', stage === 'error');
    runtimesProgress.classList.toggle('is-complete', clamped >= 100 && stage !== 'error');
    runtimesProgress.setAttribute('aria-valuenow', String(Math.round(clamped)));
    runtimesProgressFill.style.width = `${clamped}%`;
    runtimesProgressPercent.textContent = `${Math.round(clamped)}%`;
    if (message) runtimesProgressMessage.textContent = message;
  }

  // Real-time progress emitted by the backend while get-runtimes.ps1 runs.
  window.__TAURI__?.event?.listen?.('get-runtimes-progress', (event: any) => {
    const payload = event?.payload || {};
    const percent = Number(payload.percent);
    const message = typeof payload.message === 'string' ? payload.message : '';
    const stage = typeof payload.stage === 'string' ? payload.stage : '';
    setRuntimesProgress(Number.isFinite(percent) ? percent : 0, message, stage);
  });

  function formatTime(secs: number): string {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function setShadersProgress(percent: number, message: string, stage = '', elapsedSecs = 0, etaSecs = 0) {
    const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
    shadersProgress.classList.remove('hidden');
    shadersProgress.classList.toggle('is-error', stage === 'error');
    shadersProgress.classList.toggle('is-complete', clamped >= 100 && stage !== 'error');
    shadersProgress.setAttribute('aria-valuenow', String(Math.round(clamped)));
    shadersProgressFill.style.width = `${clamped}%`;
    shadersProgressPercent.textContent = `${Math.round(clamped)}%`;
    const timeParts: string[] = [];
    if (elapsedSecs > 0) timeParts.push(`elapsed ${formatTime(elapsedSecs)}`);
    if (etaSecs > 0 && stage !== 'complete') timeParts.push(`ETA ${formatTime(etaSecs)}`);
    shadersProgressMessage.textContent = message;
    shadersProgressMeta.textContent = timeParts.length > 0 ? timeParts.join('  ·  ') : '';
  }

  // Real-time progress emitted by the backend while vodka.exe prepare-shaders runs.
  window.__TAURI__?.event?.listen?.('prepare-shaders-progress', (event: any) => {
    const payload = event?.payload || {};
    const percent = Number(payload.percent);
    const message = typeof payload.message === 'string' ? payload.message : '';
    const stage = typeof payload.stage === 'string' ? payload.stage : '';
    const elapsed = Number(payload.elapsed_secs);
    const eta = Number(payload.eta_secs);
    setShadersProgress(
      Number.isFinite(percent) ? percent : 0,
      message,
      stage,
      Number.isFinite(elapsed) ? elapsed : 0,
      Number.isFinite(eta) ? eta : 0,
    );
    if (playWarmupActive) {
      setPlayWarmupProgress(
        Number.isFinite(percent) ? percent : 0,
        message || 'Warming up shader cache...',
        stage,
      );
    }
  });

  function currentUsername(): string {
    return (((page.querySelector('#mp-username') as HTMLInputElement)?.value || '').trim()) || 'Player';
  }
  function currentCharacter(): string {
    return (((page.querySelector('#mp-character') as HTMLInputElement)?.value || '').trim()) || currentUsername();
  }

  page.querySelector('#mp-username')?.addEventListener('change', (e) => {
    const value = (e.target as HTMLInputElement).value.trim();
    vimpStore.setUsername(value || 'Player');
    settingsStore.updateSetting('vimp_username', value || null);
  });
  page.querySelector('#mp-character')?.addEventListener('change', (e) => {
    const value = (e.target as HTMLInputElement).value.trim();
    vimpStore.setCharacter(value);
    settingsStore.updateSetting('character_name', value || null);
  });
  page.querySelector('#customize-character-btn')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('navigate', { detail: 'character' }));
  });

  async function persistIdentity() {
    const username = currentUsername();
    const character = currentCharacter();
    vimpStore.setUsername(username);
    vimpStore.setCharacter(character);
    settingsStore.state.settings.vimp_username = username;
    settingsStore.state.settings.character_name = character;
    await settingsStore.save();
  }

  async function refreshStatus() {
    try {
      const status = await window.__TAURI__.invoke('get_game_status');
      gameStore.updateStatus(status);
    } catch (e) {
      console.error('Failed to refresh status:', e);
    }
  }

  function showLog(el: Element | null, text: string) {
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('hidden', !text);
  }

  async function runTask(
    button: HTMLButtonElement,
    statusEl: string,
    logEl: string,
    command: string,
    label: string,
    options: { progress?: 'runtimes' | 'shaders' } = {},
  ) {
    button.disabled = true;
    const labelSpan = button.querySelector('span');
    labelSpan && (labelSpan.textContent = `${label}...`);
    setText(statusEl, `${label}...`);
    showLog(page.querySelector(`#${logEl}`), '');
    const isShaders = options.progress === 'shaders';
    if (options.progress) {
      if (isShaders) {
        setShadersProgress(0, 'Starting shader preparation...', 'start');
      } else {
        setRuntimesProgress(0, 'Starting runtime verification...', 'start');
      }
    }
    try {
      const result = await window.__TAURI__.invoke(command);
      const ok = !!result?.success;
      setText(statusEl, ok ? `${label} completed.` : `${label} finished with errors - see log.`);
      if (options.progress) {
        if (ok) {
          if (isShaders) {
            setShadersProgress(100, 'All shaders are ready.', 'complete');
          } else {
            setRuntimesProgress(100, 'All runtimes are ready.', 'complete');
          }
        } else {
          if (isShaders) {
            shadersProgress.classList.add('is-error');
            shadersProgress.classList.remove('is-complete');
          } else {
            runtimesProgress.classList.add('is-error');
            runtimesProgress.classList.remove('is-complete');
          }
        }
      }
      showLog(page.querySelector(`#${logEl}`), result?.output || '');
      notifications.add({
        title: ok ? `${label} Complete` : `${label} Issues`,
        message: ok ? `${label} finished successfully.` : 'The task reported errors. Check the log panel.',
        level: ok ? 'success' : 'warning',
      });
      await refreshStatus();
    } catch (e: any) {
      const message = String(e?.message || e);
      setText(statusEl, `${label} failed: ${message}`);
      if (options.progress) {
        if (isShaders) {
          shadersProgress.classList.add('is-error');
          shadersProgress.classList.remove('is-complete');
          shadersProgressMessage.textContent = 'Shader preparation failed. See the log.';
        } else {
          runtimesProgress.classList.add('is-error');
          runtimesProgress.classList.remove('is-complete');
          runtimesProgressMessage.textContent = 'Runtime setup failed. See the log.';
        }
      }
      showLog(page.querySelector(`#${logEl}`), message);
      notifications.add({ title: `${label} Failed`, message, level: 'error' });
    } finally {
      labelSpan && (labelSpan.textContent = label);
      if (options.progress === 'runtimes') runtimesBusy = false;
      else shadersBusy = false;
      updateUI();
    }
  }

  runtimesBtn.addEventListener('click', () => {
    if (runtimesBusy) return;
    runtimesBusy = true;
    updateUI();
    runTask(runtimesBtn as HTMLButtonElement, 'get-runtimes-status', 'get-runtimes-log', 'run_get_runtimes', 'Get Runtimes', {
      progress: 'runtimes',
    });
  });
  shadersBtn.addEventListener('click', () => {
    if (shadersBusy) return;
    shadersBusy = true;
    updateUI();
    runTask(shadersBtn as HTMLButtonElement, 'prepare-shaders-status', 'prepare-shaders-log', 'prepare_shaders', 'Prepare Shaders', {
      progress: 'shaders',
    });
  });

  async function launchSingleplayer() {
    if (playBusy) return;
    playBusy = true;
    updateUI();
    try {
      await persistIdentity();
      await window.__TAURI__.invoke('launch_game');
      notifications.add({
        title: 'Launching Singleplayer',
        message: 'GTA VI is starting through the bundled alt:VI runtime...',
        level: 'success',
      });
    } catch (e: any) {
      notifications.add({ title: 'Launch Failed', message: String(e?.message || e), level: 'error' });
    } finally {
      playBusy = false;
      updateUI();
    }
  }

  async function warmupAndPlay() {
    if (playBusy) return;
    setPlayMenuOpen(false);
    playBusy = true;
    playWarmupActive = true;
    updateUI();
    setPlayWarmupProgress(0, 'Warming up the shader cache...', 'start');
    setText('play-status', 'Warming up shader cache - this can take a while, but gameplay will be smoother.');
    try {
      const result = await window.__TAURI__.invoke('prepare_shaders');
      if (!result?.success) {
        throw new Error('Shader warmup finished with errors. See Settings > Logs for details.');
      }
      setPlayWarmupProgress(100, 'Shader cache warm. Launching GTA VI...', 'complete');
      const status = await window.__TAURI__.invoke('get_game_status');
      gameStore.updateStatus(status);
      await persistIdentity();
      await window.__TAURI__.invoke('launch_game');
      notifications.add({
        title: 'Shader Warmup Complete',
        message: 'The shader cache is warm and GTA VI is starting - expect smoother gameplay.',
        level: 'success',
      });
    } catch (e: any) {
      const message = String(e?.message || e);
      setPlayWarmupProgress(0, `Warmup failed: ${message}`, 'error');
      setText('play-status', `Shader warmup failed: ${message}`);
      notifications.add({ title: 'Warmup & Play Failed', message, level: 'error' });
    } finally {
      playWarmupActive = false;
      playBusy = false;
      updateUI();
    }
  }

  launchBtn.addEventListener('click', () => { void launchSingleplayer(); });
  playNowMenuItem.addEventListener('click', () => {
    setPlayMenuOpen(false);
    void launchSingleplayer();
  });
  warmupPlayMenuItem.addEventListener('click', () => { void warmupAndPlay(); });
  playMenuToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    setPlayMenuOpen(!playMenuOpen);
  });
  playMenu.addEventListener('click', (event) => event.stopPropagation());
  document.addEventListener('click', () => setPlayMenuOpen(false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setPlayMenuOpen(false);
  });

  mpBtn.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('navigate', { detail: 'online' }));
    window.dispatchEvent(new CustomEvent('refresh-masterlist'));
  });

  function updateStepNumbers() {
    const steps = ['step-get-runtimes-card', 'step-prepare-shaders-card', 'step-play-card']
      .map((id) => page.querySelector(`#${id}`))
      .filter((el): el is HTMLElement => !!el && !el.classList.contains('hidden'));
    steps.forEach((card, index) => {
      const num = card.querySelector('.flow-step-num');
      if (num) num.textContent = String(index + 1);
    });
  }

  function updateUI() {
    const status = gameStore.state.status;
    const runtimeReady = !!status.vodka_installed;
    const canPlay = !!status.installed && runtimeReady && !status.running && !playBusy;
    (page.querySelector('#get-runtimes-btn') as HTMLButtonElement).disabled = runtimesBusy || shadersBusy;
    (page.querySelector('#prepare-shaders-btn') as HTMLButtonElement).disabled =
      shadersBusy || runtimesBusy || !status.installed || !runtimeReady || !!status.running;

    // Once runtimes are downloaded and shaders prepared, remove those steps
    // from the Play flow entirely. They remain reachable from Settings.
    const runtimesCard = page.querySelector('#step-get-runtimes-card') as HTMLElement | null;
    const shadersCard = page.querySelector('#step-prepare-shaders-card') as HTMLElement | null;
    if (runtimesCard) {
      runtimesCard.classList.toggle('hidden', !!(status.runtimes_ready && !runtimesBusy && !shadersBusy));
    }
    if (shadersCard) {
      shadersCard.classList.toggle('hidden', !!(status.shaders_ready && !shadersBusy && !runtimesBusy));
    }

    (page.querySelector('#launch-btn') as HTMLButtonElement).disabled = !canPlay;
    (page.querySelector('#play-menu-toggle') as HTMLButtonElement).disabled = !canPlay;
    (page.querySelector('#play-now-menu-btn') as HTMLButtonElement).disabled = !canPlay;
    (page.querySelector('#warmup-play-btn') as HTMLButtonElement).disabled = !canPlay;
    (page.querySelector('#open-multiplayer-btn') as HTMLButtonElement).disabled = !canPlay;

    setText('launch-btn-label', playBusy ? 'Preparing...' : status.running ? 'Game Running' : 'Play Singleplayer');
    if (!status.installed) {
      setText('play-status', 'GTA VI was not found automatically. Use Detect Game or choose your GTA VI folder in Settings.');
    } else if (!runtimeReady) {
      setText('play-status', 'Bundled alt:VI runtime is not available in this build.');
    } else if (status.running) {
      setText('play-status', 'Game is running.');
    } else if (!status.runtimes_ready) {
      setText('play-status', 'Download the runtime components in step 1 before playing.');
    } else if (playBusy) {
      setText('play-status', 'Preparing shader cache and launching...');
    } else if (status.shaders_ready) {
      setText('play-status', 'Ready. Shader cache is warmed; Multiplayer opens the alt:VI masterlist.');
    } else {
      setText('play-status', 'Ready. Tip: use the arrow next to Play to warm up the shader cache for smoother gameplay.');
    }
    updateStepNumbers();
  }

  gameStore.subscribe(updateUI);
  vimpStore.subscribe(() => {
    const charInput = page.querySelector('#mp-character') as HTMLInputElement | null;
    if (charInput && !charInput.value && vimpStore.state.character) charInput.value = vimpStore.state.character;
  });
  settingsStore.subscribe(() => {
    const saved = settingsStore.state.settings;
    const userInput = page.querySelector('#mp-username') as HTMLInputElement | null;
    const charInput = page.querySelector('#mp-character') as HTMLInputElement | null;
    if (userInput && document.activeElement !== userInput && saved.vimp_username) userInput.value = saved.vimp_username;
    if (charInput && document.activeElement !== charInput && saved.character_name) charInput.value = saved.character_name;
  });

  updateUI();
  refreshStatus();

  return page;
}
