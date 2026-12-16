// DOM utilities
export function createElement<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    attributes: Record<string, any> = {},
    children: (Node | string)[] = []
): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    
    Object.entries(attributes).forEach(([key, value]) => {
        if (key === 'class' && Array.isArray(value)) {
            element.className = value.join(' ');
        } else if (key === 'style' && typeof value === 'object') {
            Object.assign(element.style, value);
        } else if (key.startsWith('on') && typeof value === 'function') {
            element.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (key === 'dataset' && typeof value === 'object') {
            Object.entries(value).forEach(([dataKey, dataValue]) => {
                element.dataset[dataKey] = String(dataValue);
            });
        } else if (value !== undefined && value !== null && value !== false) {
            element.setAttribute(key, String(value));
        }
    });
    
    children.forEach(child => {
        if (typeof child === 'string') {
            element.appendChild(document.createTextNode(child));
        } else if (child instanceof Node) {
            element.appendChild(child);
        }
    });
    
    return element;
}

export function createSVG(name: string, className: string, innerHTML: string): SVGElement {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', className);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.innerHTML = innerHTML;
    svg.dataset.icon = name;
    return svg;
}

export function $(selector: string, parent: Document | Element = document): Element | null {
    return parent.querySelector(selector);
}

export function $$(selector: string, parent: Document | Element = document): NodeListOf<Element> {
    return parent.querySelectorAll(selector);
}

export function on<K extends keyof HTMLElementEventMap>(
    element: Element | null,
    event: K,
    handler: (event: HTMLElementEventMap[K]) => void,
    options?: AddEventListenerOptions
): () => void {
    if (!element) return () => {};
    element.addEventListener(event, handler as EventListener, options);
    return () => element.removeEventListener(event, handler as EventListener, options);
}

export function delegate<K extends keyof HTMLElementEventMap>(
    parent: Element,
    selector: string,
    event: K,
    handler: (event: HTMLElementEventMap[K], target: Element) => void
): () => void {
    const listener = (event: Event) => {
        const target = event.target as Element;
        const matched = target.closest(selector);
        if (matched && parent.contains(matched)) {
            handler(event as HTMLElementEventMap[K], matched);
        }
    };
    parent.addEventListener(event, listener);
    return () => parent.removeEventListener(event, listener);
}

// Animation helpers
export function animate(element: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation {
    return element.animate(keyframes, options);
}

export function fadeIn(element: Element, duration = 200): Animation {
    return animate(element, [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' },
    ], { duration, easing: 'ease-out' });
}

export function fadeOut(element: Element, duration = 200): Animation {
    return animate(element, [
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 0, transform: 'translateY(-8px)' },
    ], { duration, easing: 'ease-in' });
}

export function slideIn(element: Element, direction: 'left' | 'right' | 'up' | 'down' = 'right', duration = 300): Animation {
    const transforms = {
        left: ['translateX(-100%)', 'translateX(0)'],
        right: ['translateX(100%)', 'translateX(0)'],
        up: ['translateY(-100%)', 'translateY(0)'],
        down: ['translateY(100%)', 'translateY(0)'],
    };
    return animate(element, [
        { transform: transforms[direction][0] },
        { transform: transforms[direction][1] },
    ], { duration, easing: 'ease-out' });
}

export function slideOut(element: Element, direction: 'left' | 'right' | 'up' | 'down' = 'right', duration = 300): Animation {
    const transforms = {
        left: ['translateX(0)', 'translateX(-100%)'],
        right: ['translateX(0)', 'translateX(100%)'],
        up: ['translateY(0)', 'translateY(-100%)'],
        down: ['translateY(0)', 'translateY(100%)'],
    };
    return animate(element, [
        { transform: transforms[direction][0] },
        { transform: transforms[direction][1] },
    ], { duration, easing: 'ease-in' });
}

// Class helpers
export function addClass(element: Element, ...classes: string[]): void {
    element.classList.add(...classes);
}

export function removeClass(element: Element, ...classes: string[]): void {
    element.classList.remove(...classes);
}

export function toggleClass(element: Element, className: string, force?: boolean): boolean {
    return element.classList.toggle(className, force);
}

export function hasClass(element: Element, className: string): boolean {
    return element.classList.contains(className);
}

// Style helpers
export function setStyle(element: HTMLElement, styles: Record<string, string | number>): void {
    Object.entries(styles).forEach(([prop, value]) => {
        element.style.setProperty(prop, String(value));
    });
}

export function getStyle(element: Element, prop: string): string {
    return getComputedStyle(element).getPropertyValue(prop);
}

// Query helpers
export function findParent(element: Element | null, selector: string): Element | null {
    while (element && element !== document.body) {
        if (element.matches(selector)) return element;
        element = element.parentElement;
    }
    return null;
}

export function findChildren(element: Element, selector: string): Element[] {
    return Array.from(element.querySelectorAll(selector));
}

// Event helpers
export function stopPropagation(event: Event): void {
    event.stopPropagation();
}

export function preventDefault(event: Event): void {
    event.preventDefault();
}

export function stopAndPrevent(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
}