const MEDIA = '(any-pointer: coarse) and (max-width: 1400px)';

export function stickDirection(x, y) {
  if (Math.hypot(x, y) < 11) return 8;
  return (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 11) % 8;
}

export class MobileBattleControls {
  constructor(stage, input, hud) {
    this.stage = stage;
    this.input = input;
    this.hud = hud;
    this.media = window.matchMedia(MEDIA);
    this.root = document.createElement('div');
    this.root.className = 'battle-touch';
    this.root.innerHTML = `<div class="touch-stick" aria-label="Di chuyển tám hướng"><i></i></div>
      <div class="touch-skills"></div><div class="touch-tools"><button type="button" data-chat>Chat</button><button type="button" data-settings aria-label="Cài đặt">☰</button></div>
      <div class="touch-rotate">Xoay ngang để chơi</div><i class="touch-reticle" hidden></i>`;
    stage.append(this.root);
    this.stick = this.root.querySelector('.touch-stick');
    this.reticle = this.root.querySelector('.touch-reticle');
    this.chat = this.root.querySelector('[data-chat]');
    this.settings = this.root.querySelector('[data-settings]');
    this.settings.onclick = () => this.hud().settings.click();
    this.chat.onclick = () => {
      const hud = this.hud();
      input.releaseAll('chat');
      hud.chatForm.hidden = !hud.chatForm.hidden;
      if (hud.chatForm.hidden) return;
      hud.chatInput.placeholder = hud.onChat ? 'Nhập tin nhắn…' : 'Chat trong trận chưa được kết nối';
      hud.chatInput.disabled = !hud.onChat || !hud.last?.connected;
      hud.chatSend.disabled = hud.chatInput.disabled;
      hud.chatInput.focus();
    };
    this.buttons = new Map();
    for (const slot of [1, 2, 4, 10]) {
      const button = document.createElement('button');
      button.type = 'button';
      this.root.querySelector('.touch-skills').append(button);
      this.buttons.set(slot, button);
      button.onclick = () => this.select(slot);
      button.onpointerdown = event => event.preventDefault();
    }
    input.touchReset = () => this.reset();
    const refresh = () => {
      this.enabled = this.media.matches;
      input.touchManaged = this.enabled;
      stage.classList.toggle('battle-touch-enabled', this.enabled);
      input.releaseAll('layout');
    };
    refresh();
    this.media.addEventListener('change', refresh);
    window.addEventListener('pagehide', () => input.releaseAll('hidden'));
    this.root.addEventListener('pointerdown', event => event.stopPropagation());
    for (const target of [this.stick, input.canvas]) {
      for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) {
        target.addEventListener(type, event => {
          if (!this.enabled || event.pointerType !== 'touch') return;
          event.stopImmediatePropagation();
          if (event.cancelable) event.preventDefault();
          this.pointer(event, target);
        }, true);
      }
    }
  }

  reset() {
    this.moveId = null;
    this.targetSlot = 0;
    this.stick.firstElementChild.style.transform = '';
    this.reticle.hidden = true;
  }

  select(slot) {
    const input = this.input, now = input.now();
    if (!input.activate(now)) return;
    const result = input.resolveCast(slot, now, input.current(now));
    if (!result.ready) return input.reject(result.reason, result.message, false);
    if (['point', 'selected'].includes(result.mode) && input.touchAimId == null) {
      input.selectedSlot = input.selectedSlot === slot ? 0 : slot;
      input.selectedEntry = input.selectedSlot ? result.entry : null;
      input.hoverSkill(input.selectedSlot || null, now);
    } else {
      input.sendCast(slot, now, false, input.lastMapAim);
      input.selectedSlot = 0;
      input.selectedEntry = null;
      input.hoverSkill(null);
    }
  }

  pointer(event, target) {
    const input = this.input, id = event.pointerId, move = target === this.stick;
    const owner = move ? this.moveId : input.touchAimId;
    if (event.type === 'pointerdown') {
      if (owner != null || !input.activate()) return;
      target.setPointerCapture(id);
      if (move) this.moveId = id;
      else {
        input.touchAimId = id;
        this.targetSlot = input.selectedSlot;
      }
    } else if (id !== owner) return;
    if (event.type === 'pointerdown' || event.type === 'pointermove' || event.type === 'pointerup') {
      if (move) {
        const rect = target.getBoundingClientRect();
        const x = event.clientX - rect.left - rect.width / 2, y = event.clientY - rect.top - rect.height / 2;
        const scale = Math.min(1, 28 / (Math.hypot(x, y) || 1));
        input.touchDirection = stickDirection(x, y);
        target.firstElementChild.style.transform = `translate(${x * scale}px,${y * scale}px)`;
      } else {
        const rect = this.stage.getBoundingClientRect();
        const y = this.targetSlot ? event.clientY : Math.max(rect.top, event.clientY - 34);
        input.pointerMove({clientX: event.clientX, clientY: y});
        this.reticle.hidden = false;
        this.reticle.style.left = (event.clientX - rect.left) + 'px';
        this.reticle.style.top = (y - rect.top) + 'px';
        if (event.type === 'pointerdown' && !this.targetSlot) {
          input.heldFire = true;
          input.sendCast(0, input.now(), true);
        }
        if (event.type === 'pointerup' && this.targetSlot && this.targetSlot === input.selectedSlot
            && input.sendCast(this.targetSlot, input.now(), false)) {
          input.selectedSlot = 0;
          input.selectedEntry = null;
          input.hoverSkill(null);
        }
      }
    }
    if (!['pointerup', 'pointercancel', 'lostpointercapture'].includes(event.type)) return;
    if (move) {
      this.moveId = null;
      input.touchDirection = 8;
      target.firstElementChild.style.transform = '';
    } else {
      input.touchAimId = null;
      input.heldFire = false;
      this.reticle.hidden = true;
      this.targetSlot = 0;
    }
  }

  update(state, self, now, catalog, native) {
    if (!this.enabled) return;
    this.root.hidden = !!state.result;
    this.chat.hidden = !native;
    this.settings.hidden = !native;
    this.stick.hidden = !!self.dead;
    for (const [slot, button] of this.buttons) {
      const entry = state.skills?.[String(self.objectId)]?.[String(slot)];
      const row = catalog.skills?.[String(entry?.skillId)];
      button.hidden = !row || !!self.dead;
      if (button.hidden) continue;
      const availability = this.input.castAvailability(slot, now);
      const name = row.szName || String(slot);
      const time = availability.remainingMs > 0 ? ' ' + Math.ceil(availability.remainingMs / 1000) + 's' : '';
      const label = name + time;
      if (button.textContent !== label) button.textContent = label;
      button.disabled = !availability.ready;
      button.setAttribute('aria-pressed', String(this.input.selectedSlot === slot));
    }
  }
}
