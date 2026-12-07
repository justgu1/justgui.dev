export function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => !el.hasAttribute("hidden") && el.offsetParent !== null);
}

const PAGE_LAYER_SELECTORS = [
  "header",
  "#main-content",
  ".footer",
  ".floating-actions",
  "#accessibility-panel",
  "[data-welcome-dialog]",
];

function belongsToLayer(el: HTMLElement, layer: HTMLElement | null): boolean {
  // vale para a própria camada, quem a contém e o que está dentro dela
  return !!layer && (el.contains(layer) || layer.contains(el));
}

export function setPageLayersInert(activeLayer: HTMLElement | null): void {
  PAGE_LAYER_SELECTORS.forEach((selector) => {
    document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      if (belongsToLayer(el, activeLayer)) {
        el.removeAttribute("inert");
      } else {
        el.setAttribute("inert", "");
      }
    });
  });
}

export function clearPageLayersInert(): void {
  PAGE_LAYER_SELECTORS.forEach((selector) => {
    document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      el.removeAttribute("inert");
    });
  });
}

export type FocusTrap = {
  activate: () => void;
  deactivate: () => void;
};

/** Para onde o Tab deve pular; null deixa o navegador seguir a ordem normal. */
function wrapTarget(
  container: HTMLElement,
  focusable: HTMLElement[],
  backwards: boolean
): HTMLElement | null {
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) return null;

  const active = document.activeElement as HTMLElement;
  if (!container.contains(active)) return first;
  if (backwards) return active === first ? last : null;
  return active === last ? first : null;
}

function keepTabInside(container: HTMLElement, event: KeyboardEvent): void {
  const focusable = getFocusable(container);
  if (focusable.length === 0) {
    event.preventDefault();
    return;
  }

  const target = wrapTarget(container, focusable, event.shiftKey);
  if (!target) return;
  event.preventDefault();
  target.focus();
}

export function createFocusTrap(
  container: HTMLElement,
  options?: { onEscape?: () => void }
): FocusTrap {
  const handleKeydown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      options?.onEscape?.();
    } else if (event.key === "Tab") {
      keepTabInside(container, event);
    }
  };

  return {
    activate() {
      setPageLayersInert(container);
      document.addEventListener("keydown", handleKeydown, true);
    },
    deactivate() {
      document.removeEventListener("keydown", handleKeydown, true);
      clearPageLayersInert();
    },
  };
}
