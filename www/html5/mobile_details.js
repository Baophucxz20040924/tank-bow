// The underlying controls keep their normal tap action (equip, choose a tank, etc.).
// The detail sheet reads the same tooltip data as their desktop hover targets.
const sources = new WeakMap();

export function registerMobileDetail(target, describe) {
  target.dataset.mobileDetail = '';
  sources.set(target, describe);
  return () => {
    sources.delete(target);
    delete target.dataset.mobileDetail;
  };
}

export function createMobileDetails(content) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'm8-button';
  button.textContent = 'Xem mô tả';
  button.setAttribute('aria-haspopup', 'dialog');
  const dialog = document.createElement('dialog');
  dialog.className = 'mobile-detail-sheet';
  dialog.setAttribute('aria-label', 'Xem mô tả');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Đóng';
  close.onclick = () => dialog.close();
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Chọn mục để xem mô tả');
  const detail = document.createElement('article');
  detail.setAttribute('aria-live', 'polite');
  dialog.append(select, detail, close);
  document.body.append(dialog);
  function targets() {
    return [...content.querySelectorAll('[data-mobile-detail]')].filter(el =>
      !el.closest('[inert], [hidden], [aria-hidden="true"]') && el.getClientRects().length);
  }
  button.onclick = () => {
    const rows = targets().map(el => sources.get(el)?.()).filter(item => item?.title);
    if (!rows.length) return;
    select.replaceChildren(...rows.map((item, i) => new Option(item.title, String(i))));
    const render = () => {
      const item = rows[select.selectedIndex];
      const title = document.createElement('h2');
      title.textContent = item.title;
      detail.replaceChildren(title, ...item.lines.filter(Boolean).map(text => {
        const p = document.createElement('p');
        p.textContent = text;
        return p;
      }));
    };
    select.hidden = rows.length === 1;
    select.onchange = render;
    render();
    dialog.showModal();
  };
  return {button, setContent(next) { content = next; }, refresh(eligible) {
    button.hidden = !eligible || !content.querySelector('[data-mobile-detail]');
    if (button.hidden && dialog.open) dialog.close();
  }, dispose() {dialog.remove();}};
}
