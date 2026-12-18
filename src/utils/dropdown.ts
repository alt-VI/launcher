// Theme-styled dropdown (replaces the native OS <select> everywhere).
//
// The returned element behaves like a <select> for the calling code:
//   el.value        get/set the selected value
//   el.disabled     get/set the disabled state
//   el.addEventListener('change', ...) receives a bubbling 'change' event
//   (e.target as HTMLSelectElement).value still returns the selected value
//
// Keyboard support: Enter/Space/ArrowDown/ArrowUp open the list, arrows move
// the highlight, Enter/Space select, Escape closes, Home/End jump, typing
// letters jumps to the next matching option. ARIA combobox/listbox roles are
// kept in sync.
import { createElement, createSVG } from './dom';

export interface DropdownOption {
  value: string;
  label: string;
}

export interface DropdownConfig {
  options: DropdownOption[];
  value?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
  placeholder?: string;
  onChange?: (value: string) => void;
}

export interface DropdownElement extends HTMLDivElement {
  value: string;
  disabled: boolean;
}

let nextDropdownId = 0;

export function createDropdown(config: DropdownConfig): DropdownElement {
  const options = config.options.slice();
  let current = config.value !== undefined ? String(config.value) : (options[0]?.value ?? '');
  let isOpen = false;
  let activeIndex = -1;
  let typed = '';
  let typedAt = 0;

  const id = config.id || `dropdown-${++nextDropdownId}`;
  const menuId = `${id}-menu`;

  const valueLabel = createElement('span', { class: 'dropdown-value' }, '');
  const trigger = createElement(
    'button',
    {
      type: 'button',
      class: 'dropdown-trigger',
      role: 'combobox',
      'aria-haspopup': 'listbox',
      'aria-expanded': 'false',
      'aria-controls': menuId,
      'aria-label': config.ariaLabel || undefined,
      id: `${id}-trigger`,
    },
    [
      valueLabel,
      createSVG('chevron-down', 'dropdown-chevron w-4 h-4', '<polyline points="6 9 12 15 18 9"/>'),
    ],
  ) as HTMLButtonElement;

  const menu = createElement('div', {
    class: 'dropdown-menu hidden',
    id: menuId,
    role: 'listbox',
    'aria-labelledby': `${id}-trigger`,
  }) as HTMLDivElement;

  const optionButtons: HTMLButtonElement[] = options.map((option, index) => {
    const btn = createElement(
      'button',
      {
        type: 'button',
        class: 'dropdown-option',
        role: 'option',
        tabindex: '-1',
        'data-value': option.value,
        'aria-selected': option.value === current ? 'true' : 'false',
      },
      [createElement('span', { class: 'dropdown-option-label' }, option.label)],
    ) as HTMLButtonElement;
    btn.addEventListener('mousedown', (event) => {
      // Keep keyboard focus on the trigger while choosing with the mouse.
      event.preventDefault();
    });
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      choose(index);
      close(true);
    });
    btn.addEventListener('mousemove', () => {
      if (activeIndex !== index) {
        activeIndex = index;
        highlight();
      }
    });
    return btn;
  });
  optionButtons.forEach((btn) => menu.appendChild(btn));

  const root = createElement(
    'div',
    {
      class: config.className ? `dropdown ${config.className}` : 'dropdown',
      id,
    },
    [trigger, menu],
  ) as DropdownElement;

  function selectedIndex(): number {
    return options.findIndex((option) => option.value === current);
  }

  function renderValue(): void {
    const selected = options[selectedIndex()];
    valueLabel.textContent = selected ? selected.label : (config.placeholder ?? '');
    trigger.classList.toggle('is-placeholder', !selected);
    optionButtons.forEach((btn, index) => {
      const isSelected = index === selectedIndex();
      btn.classList.toggle('is-selected', isSelected);
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    });
  }

  function highlight(): void {
    if (activeIndex < 0 || activeIndex >= optionButtons.length) {
      trigger.removeAttribute('aria-activedescendant');
      optionButtons.forEach((btn) => btn.classList.remove('is-active'));
      return;
    }
    optionButtons.forEach((btn, index) => btn.classList.toggle('is-active', index === activeIndex));
    const active = optionButtons[activeIndex];
    active.id = `${id}-option-${activeIndex}`;
    trigger.setAttribute('aria-activedescendant', active.id);
    active.scrollIntoView({ block: 'nearest' });
  }

  function open(): void {
    if (isOpen || trigger.disabled) return;
    // Close any other open dropdown first.
    document.querySelectorAll('.dropdown.open').forEach((other) => {
      if (other !== root) {
        other.classList.remove('open');
        other.querySelector('.dropdown-menu')?.classList.add('hidden');
        other.querySelector('.dropdown-trigger')?.setAttribute('aria-expanded', 'false');
      }
    });
    isOpen = true;
    activeIndex = selectedIndex();
    if (activeIndex < 0) activeIndex = 0;
    menu.classList.remove('hidden');
    root.classList.add('open');
    trigger.setAttribute('aria-expanded', 'true');
    highlight();
  }

  function close(focusTrigger = false): void {
    if (!isOpen) return;
    isOpen = false;
    menu.classList.add('hidden');
    root.classList.remove('open');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
    optionButtons.forEach((btn) => btn.classList.remove('is-active'));
    if (focusTrigger) trigger.focus();
  }

  function choose(index: number): void {
    const option = options[index];
    if (!option) return;
    setValue(option.value, true);
  }

  function setValue(next: string, emit: boolean): void {
    const normalized = next === undefined || next === null ? '' : String(next);
    const changed = normalized !== current;
    current = normalized;
    renderValue();
    if (emit && changed) {
      root.dispatchEvent(new Event('change', { bubbles: true }));
      config.onChange?.(current);
    }
  }

  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    if (isOpen) close(true);
    else open();
  });

  trigger.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        open();
        return;
      }
      if (!optionButtons.length) return;
      const step = key === 'ArrowDown' ? 1 : -1;
      activeIndex = (activeIndex + step + optionButtons.length) % optionButtons.length;
      highlight();
      return;
    }
    if (key === 'Home' && isOpen) {
      event.preventDefault();
      activeIndex = 0;
      highlight();
      return;
    }
    if (key === 'End' && isOpen) {
      event.preventDefault();
      activeIndex = optionButtons.length - 1;
      highlight();
      return;
    }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (!isOpen) {
        open();
      } else if (activeIndex >= 0) {
        choose(activeIndex);
        close(true);
      }
      return;
    }
    if (key === 'Escape') {
      if (isOpen) {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      }
      return;
    }
    if (key === 'Tab') {
      close();
      return;
    }
    // Type-ahead: jump to the next option starting with the typed letters.
    if (key.length === 1 && key !== ' ') {
      const now = Date.now();
      typed = now - typedAt > 700 ? key.toLowerCase() : typed + key.toLowerCase();
      typedAt = now;
      if (!isOpen) open();
      const start = Math.max(0, activeIndex);
      for (let offset = 0; offset < options.length; offset++) {
        const index = (start + offset) % options.length;
        if (options[index].label.toLowerCase().startsWith(typed)) {
          activeIndex = index;
          highlight();
          break;
        }
      }
    }
  });

  document.addEventListener('mousedown', (event) => {
    if (!root.contains(event.target as Node)) close();
  });

  Object.defineProperty(root, 'value', {
    configurable: true,
    enumerable: true,
    get: () => current,
    set: (next: unknown) => setValue(next as string, false),
  });

  Object.defineProperty(root, 'disabled', {
    configurable: true,
    enumerable: true,
    get: () => trigger.disabled,
    set: (value: unknown) => {
      trigger.disabled = Boolean(value);
      root.classList.toggle('is-disabled', Boolean(value));
      if (trigger.disabled) close();
    },
  });

  renderValue();
  if (config.disabled) root.disabled = true;
  return root;
}

/** Convenience: build option objects from `[value, label]` pairs. */
export function dropdownOptions(pairs: Array<[string, string]>): DropdownOption[] {
  return pairs.map(([value, label]) => ({ value, label }));
}
