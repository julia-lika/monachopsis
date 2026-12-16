// Caixa de descanso do LUGAR SEGURO (ponto de save, save-point.js).
// Uma caixa simples na parte de baixo da tela: a frase do lugar, o que vai
// para a fita (mapa e andar, sanidade, tempo de jogo), a última gravação e
// duas escolhas, DESCANSAR e VOLTAR. Visual de fita como o menu, o Q-LINK e o
// QPS (js/vhs-ui.js): a opção escolhida fica invertida (fundo branco).
//
// Desktop: ← → (ou A D) escolhem, E / Enter / Espaço confirmam, Esc / Q voltam.
// O mouse também clica nas opções. VR: a mesma caixa num painel à frente,
// com raio + gatilho/pinça ou encostando a mão no botão.
//
// Conversa com o phase-zero.js por eventos da cena:
//   'save-hud-open'  {current, slot, line}  -> abre (o jogo já está pausado)
//   'save-hud-save'                          -> pede para gravar
//   'save-hud-saved' {slot}                  -> gravou
//   'save-hud-closed'                        -> fechou (o jogo volta)
(() => {
  const PANEL_W = 0.78;
  const PANEL_H = 0.36;
  const CANVAS_W = 1248;
  const CANVAS_H = 576;
  const DISTANCE = 0.7;
  const DROP = 0.18;
  const POKE_DEPTH = 0.035;
  const POKE_BEHIND = 0.1;
  const POKE_RELEASE = 0.07;
  const RAY_LENGTH = 3;
  // Saiu do lugar seguro (andando de verdade no VR): a caixa fecha sozinha.
  const WALK_AWAY = 1.6;
  const AUTO_CLOSE_MS = 3500;
  // Cores do painel de fita comum (js/vhs-ui.js): tinta branca, verde-água
  // do fantasma para "descansou" e o âmbar da lâmpada como canal do lugar seguro.
  const INK = '#f4f4f0';
  const ACCENT = '#22ffd0';
  const REC = '#ffc46b';
  const SAVED_LINE = 'Você deixou sua marca no banco. Se se perder, acorda neste andar.';
  const OPTIONS = [
    { id: 'save', label: 'DESCANSAR' },
    { id: 'back', label: 'VOLTAR' },
  ];
  const CONFIRM = new Set(['Enter', 'NumpadEnter', 'Space', 'KeyE']);
  const CANCEL = new Set(['Escape', 'KeyQ', 'Backspace']);
  const MOVE = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Tab']);

  const playSound = (src, volume) => {
    if (window.quantumSfx) window.quantumSfx.play(src, volume);
    else {
      const audio = new Audio(src);
      audio.volume = volume;
      audio.play().catch(() => {});
    }
  };

  function slotText(slot) {
    return slot ? `ÚLTIMA MARCA: ${slot.place} · ${slot.time}` : 'NENHUMA MARCA NO BANCO';
  }

  AFRAME.registerComponent('save-hud', {
    schema: {
      player: { type: 'selector', default: '#player' },
      head: { type: 'selector', default: '#player-head' },
    },

    init() {
      this.isOpen = false;
      this.data_ = null;
      this.selected = 0;
      this.saved = false;
      this.hover = { left: null, right: null };
      this.poked = { left: false, right: false };
      this.openedAt = new THREE.Vector3();
      this.headWorld = new THREE.Vector3();
      this.local = new THREE.Vector3();
      this.forward = new THREE.Vector3();
      this.rayOrigin = new THREE.Vector3();
      this.rayDirection = new THREE.Vector3();
      this.raycaster = new THREE.Raycaster();
      this.signature = '';
      const hud = this;
      window.quantumSaveHud = { get open() { return hud.isOpen; } };

      this.buildHtml();
      this.buildPanel();

      this.onOpen = ({ detail }) => this.open(detail);
      this.onSaved = ({ detail }) => {
        if (!this.isOpen) return;
        if (detail?.failed) {
          this.data_ = { ...this.data_, line: 'A marca não ficou: o navegador bloqueou o armazenamento.' };
          this.typeSince = performance.now();
          this.selected = 1;
          this.render();
          return;
        }
        this.saved = true;
        this.selected = 1;
        this.typeSince = performance.now();
        if (detail?.slot) this.data_ = { ...this.data_, slot: detail.slot };
        playSound('assets/audio/tutorial-done.mp3', 0.8);
        this.el.sceneEl.emit('screen-effect', { type: 'flash', color: ACCENT, duration: 380, peak: 0.18 });
        this.render();
        window.clearTimeout(this.autoClose);
        this.autoClose = window.setTimeout(() => this.close(), AUTO_CLOSE_MS);
      };
      this.onKey = (event) => {
        if (!this.isOpen) return;
        // Com a caixa aberta, nenhuma tecla chega ao jogo (andar, visor, menu).
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.repeat) return;
        if (MOVE.has(event.code)) this.move();
        else if (CONFIRM.has(event.code)) this.choose(this.selected);
        else if (CANCEL.has(event.code)) this.close();
      };
      this.onPinch = ({ detail }) => {
        if (!this.isOpen || !this.inVr()) return;
        const button = this.hover[detail.hand];
        if (button != null) this.choose(button);
      };
      this.el.sceneEl.addEventListener('save-hud-open', this.onOpen);
      this.el.sceneEl.addEventListener('save-hud-saved', this.onSaved);
      window.addEventListener('keydown', this.onKey, true);
      this.data.player?.addEventListener('hand-pinchstart', this.onPinch);
    },

    remove() {
      this.el.sceneEl.removeEventListener('save-hud-open', this.onOpen);
      this.el.sceneEl.removeEventListener('save-hud-saved', this.onSaved);
      window.removeEventListener('keydown', this.onKey, true);
      this.data.player?.removeEventListener('hand-pinchstart', this.onPinch);
      this.root?.remove();
    },

    tracker() {
      return this.data.player?.components['xr-hands'];
    },

    inVr() {
      return Boolean(this.tracker()?.inVr);
    },

    // ---------- Desktop (HTML) ----------
    buildHtml() {
      const root = document.createElement('div');
      root.id = 'save-hud';
      root.hidden = true;
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-label', 'Lugar seguro');
      root.innerHTML = `
        <div class="save-box">
          <div class="save-head"><span class="save-title"><span class="save-rec">///</span> LUGAR SEGURO <small>DESCANSAR</small></span><span class="save-tag">[ LUZ ]</span></div>
          <p class="save-line"></p>
          <div class="save-stats"><span class="save-place"></span><span class="save-sanity"></span><span class="save-time"></span></div>
          <div class="save-slot"></div>
          <div class="save-options">
            ${OPTIONS.map((option, index) => `<button type="button" data-index="${index}">[ ${option.label} ]</button>`).join('')}
          </div>
        </div>`;
      document.body.appendChild(root);
      this.root = root;
      this.htmlButtons = [...root.querySelectorAll('button')];
      this.htmlButtons.forEach((button) => {
        button.addEventListener('mouseenter', () => { this.selected = Number(button.dataset.index); this.render(); });
        button.addEventListener('click', (event) => {
          event.stopPropagation();
          this.choose(Number(button.dataset.index));
        });
      });
    },

    renderHtml() {
      const { root } = this;
      const info = this.data_;
      if (!root || !info) return;
      root.hidden = !this.isOpen || this.inVr();
      root.classList.toggle('saved', this.saved);
      this.typeHtml(`“${this.saved ? (info.savedLine || SAVED_LINE) : info.line}”`);
      root.querySelector('.save-place').textContent = info.current.place;
      root.querySelector('.save-sanity').textContent = `SANIDADE ${info.current.sanity}%`;
      root.querySelector('.save-time').textContent = info.current.time;
      root.querySelector('.save-slot').textContent = slotText(info.slot);
      this.htmlButtons.forEach((button, index) => {
        button.classList.toggle('selected', index === this.selected);
        button.disabled = this.saved && OPTIONS[index].id === 'save';
      });
    },

    // Fala digitada aos poucos na caixa do desktop, com o cursor de bloco.
    typeHtml(text) {
      text = (window.t || String)(text);
      const line = this.root.querySelector('.save-line');
      // Só redigita quando a fala muda (abriu, gravou ou falhou).
      const key = `${this.typeSince}|${text}`;
      if (this.htmlKey === key) return;
      this.htmlKey = key;
      window.clearInterval(this.htmlTimer);
      const since = performance.now();
      const step = () => {
        const shown = window.vhsUi.typed(text, since);
        line.textContent = text.slice(0, shown);
        const caret = document.createElement('span');
        caret.className = 'save-caret';
        caret.textContent = '▮';
        line.appendChild(caret);
        if (shown >= text.length) {
          window.clearInterval(this.htmlTimer);
          this.htmlTimer = 0;
        }
      };
      this.htmlTimer = window.setInterval(step, 30);
      step();
    },

    // ---------- VR (painel 3D) ----------
    buildPanel() {
      this.canvas = document.createElement('canvas');
      this.canvas.width = CANVAS_W;
      this.canvas.height = CANVAS_H;
      this.texture = new THREE.CanvasTexture(this.canvas);
      if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;
      this.material = new THREE.MeshBasicMaterial({
        map: this.texture, transparent: true, toneMapped: false, fog: false, depthTest: false, depthWrite: false,
      });
      this.panel = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, PANEL_H), this.material);
      this.panel.renderOrder = 960;
      this.el.setObject3D('mesh', this.panel);
      this.el.object3D.visible = false;
      // Botões no canvas (px): GRAVAR à esquerda, VOLTAR à direita.
      this.buttons = [
        { index: 0, x: 180, y: 452, w: 380, h: 84 },
        { index: 1, x: 688, y: 452, w: 380, h: 84 },
      ];
      this.lasers = {};
      ['left', 'right'].forEach((side) => {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
          new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.7, depthTest: false, fog: false, toneMapped: false }),
        );
        line.renderOrder = 961;
        line.frustumCulled = false;
        line.visible = false;
        this.el.sceneEl.object3D.add(line);
        this.lasers[side] = line;
      });
    },

    placeInFront() {
      const head = this.tracker()?.head;
      if (!head) return;
      this.forward.copy(head.forward).setY(0);
      if (this.forward.lengthSq() < 1e-6) this.forward.set(0, 0, -1);
      this.forward.normalize();
      this.el.object3D.position.copy(head.world).addScaledVector(this.forward, DISTANCE).add({ x: 0, y: -DROP, z: 0 });
      this.el.object3D.rotation.set(0, Math.atan2(-this.forward.x, -this.forward.z), 0);
      this.el.object3D.updateMatrixWorld(true);
    },

    drawPanel() {
      const info = this.data_;
      if (!info) return;
      const ui = window.vhsUi;
      const { C } = ui;
      const ctx = this.canvas.getContext('2d');
      const W = CANVAS_W;
      const H = CANVAS_H;
      const pad = 64;
      ctx.clearRect(0, 0, W, H);
      // Mesmo painel de fita do Q-LINK e do QPS (js/vhs-ui.js), canal âmbar (a lâmpada).
      ui.panel(ctx, 8, 8, W - 16, H - 16);
      ui.header(ctx, { x: pad, y: 40, w: W - pad * 2, title: 'LUGAR SEGURO', sub: 'DESCANSAR', tag: 'LUZ', accent: REC, size: 56, blink: true });

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = INK;
      ctx.font = ui.font(44);
      // A frase do lugar, entre aspas, digitada aos poucos (como uma caixa
      // de diálogo de jogo antigo), terminando no cursor de bloco.
      const words = `“${(window.t || String)(this.saved ? (info.savedLine || SAVED_LINE) : info.line)}” ▮`.split(/\s+/);
      const lines = [];
      let line = '';
      words.forEach((word) => {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > W - pad * 2 && line) {
          lines.push(line);
          line = word;
        } else line = next;
      });
      if (line) lines.push(line);
      let left = ui.typed(lines.join(''), this.typeSince);
      this.typing = left < lines.join('').length;
      lines.slice(0, 3).forEach((text, index) => {
        if (left <= 0) return;
        const part = text.slice(0, left);
        left -= text.length;
        ui.glow(ctx, this.typing && left < 0 ? `${part}▮` : part, pad, 156 + index * 42, INK, 5);
      });

      ctx.font = ui.font(50);
      const statColor = this.saved ? ACCENT : INK;
      ui.ghost(ctx, info.current.place, pad, 300, 2, statColor);
      ctx.textAlign = 'center';
      ui.ghost(ctx, `SANIDADE ${info.current.sanity}%`, W * 0.64, 300, 2, statColor);
      ctx.textAlign = 'right';
      ui.ghost(ctx, info.current.time, W - pad, 300, 2, statColor);
      ctx.textAlign = 'left';
      ctx.font = ui.font(34);
      ctx.fillStyle = C.dim;
      ctx.fillText(slotText(info.slot), pad, 352);

      this.buttons.forEach((button) => {
        const option = OPTIONS[button.index];
        const disabled = this.saved && option.id === 'save';
        const active = button.index === this.selected || this.hover.left === button.index || this.hover.right === button.index;
        ui.button(ctx, { ...button, label: option.label, active, disabled, size: 56, frame: true });
      });
      this.texture.needsUpdate = true;
    },

    buttonAt(x, y) {
      const px = (x / PANEL_W + 0.5) * CANVAS_W;
      const py = (0.5 - y / PANEL_H) * CANVAS_H;
      const button = this.buttons.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
      return button ? button.index : null;
    },

    updateHand(side, tracker) {
      const hand = tracker.hands[side];
      const laser = this.lasers[side];
      laser.visible = false;
      this.hover[side] = null;
      if (!hand?.tracked) return;

      this.local.copy(hand.world);
      this.panel.worldToLocal(this.local);
      const inside = Math.abs(this.local.x) < PANEL_W / 2 && Math.abs(this.local.y) < PANEL_H / 2;
      if (this.local.z > POKE_RELEASE || !inside) this.poked[side] = false;
      if (inside && this.local.z < POKE_DEPTH && this.local.z > -POKE_BEHIND) {
        const button = this.buttonAt(this.local.x, this.local.y);
        this.hover[side] = button;
        if (button != null && !this.poked[side]) {
          this.poked[side] = true;
          this.choose(button);
        }
        return;
      }
      if (!hand.rayValid) return;
      const rig = this.data.player.object3D;
      this.rayOrigin.copy(hand.rayOrigin).applyMatrix4(rig.matrixWorld);
      this.rayDirection.copy(hand.rayDirection).transformDirection(rig.matrixWorld);
      this.raycaster.set(this.rayOrigin, this.rayDirection);
      this.raycaster.far = RAY_LENGTH;
      const hit = this.raycaster.intersectObject(this.panel, false)[0];
      const end = hit ? hit.point : this.rayOrigin.clone().addScaledVector(this.rayDirection, 0.6);
      const positions = laser.geometry.attributes.position;
      positions.setXYZ(0, this.rayOrigin.x, this.rayOrigin.y, this.rayOrigin.z);
      positions.setXYZ(1, end.x, end.y, end.z);
      positions.needsUpdate = true;
      laser.visible = true;
      if (!hit) return;
      this.local.copy(hit.point);
      this.panel.worldToLocal(this.local);
      this.hover[side] = this.buttonAt(this.local.x, this.local.y);
    },

    // ---------- Fluxo ----------
    open(detail) {
      if (!detail?.current) return;
      this.data_ = detail;
      this.isOpen = true;
      this.saved = false;
      this.selected = 0;
      this.typeSince = performance.now();
      this.poked = { left: true, right: true };
      window.clearTimeout(this.autoClose);
      this.data.head?.object3D.getWorldPosition(this.openedAt);
      if (document.pointerLockElement) document.exitPointerLock?.();
      // A legenda presa à câmera ficaria atrás da caixa (e na frente do painel no VR).
      const hint = document.getElementById('desktop-hint');
      if (hint) hint.object3D.visible = false;
      playSound('assets/audio/radio-static-in.mp3', 0.6);
      if (this.inVr()) this.placeInFront();
      this.signature = '';
      this.render();
    },

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      window.clearTimeout(this.autoClose);
      playSound('assets/audio/radio-static-out.mp3', 0.5);
      this.render();
      this.el.sceneEl.emit('save-hud-closed');
    },

    move() {
      this.selected = this.saved ? 1 : (this.selected + 1) % OPTIONS.length;
      window.menuBeep?.();
      this.render();
    },

    choose(index) {
      if (!this.isOpen) return;
      const option = OPTIONS[index];
      if (!option) return;
      this.selected = index;
      window.menuBeep?.();
      if (option.id === 'back') {
        this.close();
        return;
      }
      if (this.saved) return;
      this.el.sceneEl.emit('save-hud-save');
    },

    render() {
      this.renderHtml();
      const vr = this.isOpen && this.inVr();
      this.el.object3D.visible = vr;
      if (!vr) Object.values(this.lasers || {}).forEach((line) => { line.visible = false; });
      this.signature = '';
    },

    tick(time) {
      if (!this.isOpen) return;
      // Andou para longe do lugar seguro: fecha.
      const head = this.data.head?.object3D;
      if (head) {
        head.getWorldPosition(this.headWorld);
        if (Math.hypot(this.headWorld.x - this.openedAt.x, this.headWorld.z - this.openedAt.z) > WALK_AWAY) {
          this.close();
          return;
        }
      }
      const tracker = this.tracker();
      const vr = Boolean(tracker?.inVr);
      if (vr !== this.el.object3D.visible) {
        if (vr) this.placeInFront();
        this.render();
      }
      if (!vr) return;
      this.el.object3D.updateMatrixWorld(true);
      ['left', 'right'].forEach((side) => this.updateHand(side, tracker));
      const signature = [this.selected, this.saved, this.hover.left, this.hover.right, Math.floor(time / 300), this.typing].join('|');
      if (signature !== this.signature) {
        this.signature = signature;
        this.drawPanel();
      }
    },
  });
})();
