export function createBoardAnnouncement(id, textFor) {
  const region = document.createElement('div');
  region.className = 'visually-hidden';
  region.id = id;
  region.tabIndex = -1;
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  let returnControl = null;

  return {
    mount() { document.body.append(region); },
    show(index) {
      const active = document.activeElement;
      returnControl = active instanceof HTMLElement && active !== document.body && active !== region ? active : null;
      region.textContent = textFor(index);
      region.focus({ preventScroll: true });
    },
    clear() {
      if (document.activeElement === region) {
        if (returnControl?.isConnected) returnControl.focus({ preventScroll: true });
        else region.blur();
      }
      region.textContent = '';
      returnControl = null;
    },
    dispose() { region.remove(); },
  };
}
