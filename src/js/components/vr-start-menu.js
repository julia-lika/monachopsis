// Menu inicial dentro do VR. A tela inicial em HTML some no headset, então este
// painel 3D a espelha passo a passo enquanto ela estiver aberta: COMO VOCÊ QUER
// JOGAR (um jogador, cooperativo ou exploração livre), o mapa do solo (ENTRAR
// NO LOBBY e CONTINUAR), os mapas liberados para explorar e o papel no duo (operador ou explorador, com teclado de letras
// para o código da sala). O passo é o mesmo do HTML (#start-screen[data-step]).
//
// Cada botão só clica no botão HTML correspondente, então a lógica do jogo é a
// mesma do desktop. Para escolher: aponte (raio do controle ou da mão) e aperte
// o gatilho / faça a pinça, ou encoste a mão no botão.
const MENU_WIDTH = 0.66;
const MENU_HEIGHT = 0.5;
const MENU_DISTANCE = 0.62;
const MENU_DROP = 0.12;
// Fora deste ângulo do olhar o painel volta para a frente do jogador.
const MENU_FOLLOW_ANGLE = THREE.MathUtils.degToRad(55);
const CANVAS_W = 1056;
const CANVAS_H = 800;
const KEYS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
// Paleta dreamcore noturna, a mesma da tela inicial em HTML: céu escuro e pastel apagado.
const ACCENT = '#c79be0';
const INK = '#ece0f6';
const INK_SOFT = 'rgba(214, 198, 232, 0.62)';
const INK_FAINT = 'rgba(214, 198, 232, 0.16)';
// As mesmas fontes do menu em HTML (assets/fonts): letreiro VHS e máquina de escrever.
const MONO = 'VT323, "Courier New", ui-monospace, monospace';
const SERIF = '"Special Elite", "Courier New", monospace';
// Toque: a palma a menos de POKE_DEPTH do painel (na frente) aperta; precisa se
// afastar POKE_RELEASE antes de apertar de novo.
const POKE_DEPTH = 0.035;
const POKE_BEHIND = 0.1;
const POKE_RELEASE = 0.07;
const RAY_LENGTH = 3;

const $ = (id) => document.getElementById(id);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

AFRAME.registerComponent('vr-start-menu', {
  schema: {
    player: { type: 'selector', default: '#player' },
  },

  init() {
    this.keypad = false;
    this.buttons = [];
    this.hover = { left: null, right: null };
    this.poked = { left: false, right: false };
    this.visible = false;
    this.lastDraw = 0;
    this.signature = '';
    this.raycaster = new THREE.Raycaster();
    this.rayOrigin = new THREE.Vector3();
    this.rayDirection = new THREE.Vector3();
    this.local = new THREE.Vector3();
    this.toPanel = new THREE.Vector3();
    this.forward = new THREE.Vector3();

    this.canvas = document.createElement('canvas');
    this.canvas.width = CANVAS_W;
    this.canvas.height = CANVAS_H;
    this.texture = new THREE.CanvasTexture(this.canvas);
    if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      toneMapped: false,
      fog: false,
      depthTest: false,
      depthWrite: false,
    });
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(MENU_WIDTH, MENU_HEIGHT), this.material);
    this.panel.renderOrder = 950;
    this.el.setObject3D('mesh', this.panel);
    this.el.object3D.visible = false;

    // Raio de cada mão (linha fina) e o ponto onde ele toca o painel.
    this.lasers = {};
    ['left', 'right'].forEach((side) => {
      const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
      const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({
        color: ACCENT, transparent: true, opacity: 0.7, depthTest: false, fog: false, toneMapped: false,
      }));
      line.renderOrder = 951;
      line.frustumCulled = false;
      line.visible = false;
      const dot = new THREE.Mesh(
        new THREE.CircleGeometry(0.008, 16),
        new THREE.MeshBasicMaterial({ color: ACCENT, depthTest: false, fog: false, toneMapped: false })
      );
      dot.renderOrder = 952;
      dot.visible = false;
      this.el.sceneEl.object3D.add(line, dot);
      this.lasers[side] = { line, dot };
    });

    this.onPinch = ({ detail }) => {
      if (!this.visible) return;
      const button = this.hover[detail.hand];
      if (button) this.press(button);
    };
    this.data.player?.addEventListener('hand-pinchstart', this.onPinch);
    // O canvas só usa a fonte depois de carregada: redesenha quando chegar.
    Promise.all(['48px VT323', '24px "Special Elite"'].map((font) => document.fonts?.load(font)))
      .then(() => { this.signature = ''; }).catch(() => {});
  },

  remove() {
    this.data.player?.removeEventListener('hand-pinchstart', this.onPinch);
    Object.values(this.lasers).forEach(({ line, dot }) => {
      line.parent?.remove(line);
      dot.parent?.remove(dot);
    });
    this.el.removeObject3D('mesh');
    this.panel.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  },

  tracker() {
    return this.data.player?.components['xr-hands'];
  },

  // O menu existe enquanto a tela inicial HTML estiver aberta e o jogador estiver no VR.
  shouldShow(tracker) {
    const screen = $('start-screen');
    return Boolean(tracker?.inVr && screen && !screen.hidden);
  },

  placeInFront(head) {
    this.forward.copy(head.forward).setY(0);
    if (this.forward.lengthSq() < 1e-6) this.forward.set(0, 0, -1);
    this.forward.normalize();
    this.el.object3D.position.copy(head.world)
      .addScaledVector(this.forward, MENU_DISTANCE)
      .add({ x: 0, y: -MENU_DROP, z: 0 });
    this.el.object3D.rotation.set(0, Math.atan2(-this.forward.x, -this.forward.z), 0);
    this.el.object3D.updateMatrixWorld(true);
  },

  press(button) {
    if (button.disabled || !button.action) return;
    this.el.sceneEl.emit('screen-effect', { type: 'flash', color: ACCENT, duration: 160, peak: 0.12 });
    window.menuBeep?.();
    button.action();
    this.signature = '';
  },

  step() {
    return $('start-screen')?.dataset.step || 'mode';
  },

  // Botões do passo atual, em pixels do canvas.
  layout() {
    const buttons = [];
    const add = (id, label, x, y, w, h, action, extra = {}) => buttons.push({ id, label, x, y, w, h, action, ...extra });
    const startButton = $('start-game');
    const continueButton = $('continue-game');
    const coop = window.quantumCoop;
    const step = this.step();
    if (step !== 'coop') this.keypad = false;

    if (step === 'mode') {
      const save = $('mode-solo-save');
      add('mode-solo', 'UM JOGADOR', 60, 226, 458, 300, () => $('mode-solo')?.click(), {
        card: true, desc: $('mode-solo')?.querySelector('.mode-desc')?.textContent || '',
        note: save && !save.hidden ? save.textContent : '',
      });
      add('mode-coop', 'COOPERATIVO', 538, 226, 458, 300, () => $('coop-open')?.click(), {
        card: true, desc: $('coop-open')?.querySelector('.mode-desc')?.textContent || '',
      });
      // Exploração livre (pós-jogo): bloqueada até a primeira vitória.
      const explore = $('mode-explore');
      const exploreOpen = explore?.getAttribute('aria-disabled') === 'false';
      const exploreNote = $('mode-explore-desc')?.textContent || '';
      add('mode-slice', 'VERTICAL SLICE · 3 MIN 30', 538, 546, 458, 104, () => $('mode-slice')?.click(), {
        sub: 'O DUO EM 3 MINUTOS E MEIO',
      });
      add('mode-explore', 'EXPLORAÇÃO LIVRE', 60, 546, 458, 104, () => explore?.click(), {
        disabled: !exploreOpen,
        sub: exploreOpen ? exploreNote.replace(/^.*Liberado:\s*/, 'LIBERADO: ').replace(/\.$/, '') : 'BLOQUEADA — VENÇA O SOLO OU O COOPERATIVO',
      });
      return buttons;
    }

    if (step === 'explore') {
      let y = 222;
      document.querySelectorAll('#menu-explore [data-explore]').forEach((mapButton) => {
        const label = mapButton.firstChild?.textContent?.trim() || mapButton.dataset.explore.toUpperCase();
        add(`explore-${mapButton.dataset.explore}`, label, 178, y, 700, 104, () => mapButton.click(), {
          primary: !mapButton.disabled, disabled: mapButton.disabled, sub: mapButton.querySelector('small')?.textContent || '',
        });
        y += 120;
      });
      add('back', '← VOLTAR', 378, y + 8, 300, 70, () => $('menu-explore')?.querySelector('[data-menu-back]')?.click(), { quiet: true });
      return buttons;
    }

    if (step === 'solo') {
      document.querySelectorAll('#map-select [data-map]').forEach((mapButton, index) => {
        const label = mapButton.dataset.map === 'poolrooms' ? 'POOLROOMS' : 'BACKROOMS';
        add(`map-${mapButton.dataset.map}`, label, 178 + index * 358, 226, 342, 100, () => mapButton.click(), {
          primary: mapButton.getAttribute('aria-pressed') === 'true', sub: 'NÍVEL 0',
        });
      });
      let y = 356;
      add('start', startButton?.textContent || 'ENTRAR NO LOBBY', 178, y, 700, 104, () => startButton?.click(), { primary: true });
      y += 124;
      if (continueButton && !continueButton.hidden) {
        add('continue', continueButton.textContent, 178, y, 700, 88, () => continueButton.click());
        y += 108;
      }
      add('back', '← VOLTAR', 378, y, 300, 70, () => $('menu-solo')?.querySelector('[data-menu-back]')?.click(), { quiet: true });
      return buttons;
    }

    // Cooperativo, primeira tela: os dois papéis lado a lado.
    if (!this.keypad) {
      const hostBusy = Boolean($('coop-host')?.disabled);
      const desc = [...document.querySelectorAll('#coop-panel .role-desc')].map((el) => el.textContent);
      add('role-operator', 'OPERADOR', 60, 214, 458, 400, null, { card: true, panel: true, desc: desc[0] || '', small: 'DESKTOP OU VR' });
      add('role-explorer', 'EXPLORADOR', 538, 214, 458, 400, null, { card: true, panel: true, desc: desc[1] || '', small: 'VR OU DESKTOP' });
      add('operator', hostBusy ? 'ABRINDO A SALA...' : 'SER O OPERADOR', 84, 520, 410, 74, () => $('coop-host')?.click(), {
        primary: true, disabled: Boolean(coop?.active) || hostBusy,
      });
      const connected = coop?.active && coop.role !== 'operator' && coop.floor;
      add('explorer', connected ? 'ENTRAR COMO EXPLORADOR' : 'DIGITAR O CÓDIGO', 562, 520, 410, 74, () => {
        if (connected) this.enterAsExplorer();
        else this.keypad = true;
      }, { primary: true, disabled: coop?.active && coop.role === 'operator' });
      add('back', '← VOLTAR', 378, 702, 300, 56, () => $('coop-panel')?.querySelector('[data-menu-back]')?.click(), { quiet: true });
      return buttons;
    }

    // Cooperativo, explorador: teclado com as letras do código da sala.
    const cols = 8;
    const keyW = 104;
    const keyH = 74;
    const gap = 10;
    const left = (CANVAS_W - (cols * keyW + (cols - 1) * gap)) / 2;
    [...KEYS].forEach((letter, index) => {
      const x = left + (index % cols) * (keyW + gap);
      const y = 300 + Math.floor(index / cols) * (keyH + gap);
      add(`key-${letter}`, letter, x, y, keyW, keyH, () => this.typeLetter(letter), { key: true });
    });
    const rowY = 300 + 3 * (keyH + gap) + 14;
    const code = $('coop-code')?.value || '';
    add('back', 'VOLTAR', left, rowY, 200, 84, () => { this.keypad = false; });
    add('erase', 'APAGAR', left + 214, rowY, 200, 84, () => {
      const input = $('coop-code');
      if (input) input.value = input.value.slice(0, -1);
    });
    if (coop?.active && coop.floor) {
      add('start', 'ENTRAR COMO EXPLORADOR', left + 428, rowY, cols * keyW + (cols - 1) * gap - 428, 84,
        () => this.enterAsExplorer(), { primary: true });
    } else {
      const failed = /^ERRO|FALHOU/.test($('coop-status')?.textContent || '');
      const busy = Boolean($('coop-connect')?.disabled);
      const label = busy ? 'CONECTANDO...' : (failed ? 'TENTAR DE NOVO' : 'CONECTAR');
      add('connect', label, left + 428, rowY, cols * keyW + (cols - 1) * gap - 428, 84,
        () => $('coop-connect')?.click(), { primary: true, disabled: code.length !== 4 || busy });
    }
    return buttons;
  },

  enterAsExplorer() {
    const enter = $('coop-enter');
    if (enter && !enter.hidden) enter.click();
    else $('start-game')?.click();
  },

  // Quebra um texto em linhas que cabem em `width` pixels.
  wrap(ctx, text, width) {
    const lines = [];
    let line = '';
    String(text || '').split(/\s+/).filter(Boolean).forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > width && line) {
        lines.push(line);
        line = word;
      } else line = next;
    });
    if (line) lines.push(line);
    return lines;
  },

  typeLetter(letter) {
    const input = $('coop-code');
    if (!input || input.value.length >= 4) return;
    input.value += letter;
  },

  draw() {
    const ctx = this.canvas.getContext('2d');
    const W = CANVAS_W;
    const H = CANVAS_H;
    ctx.clearRect(0, 0, W, H);

    roundRect(ctx, 6, 6, W - 12, H - 12, 34);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0e0b17');
    sky.addColorStop(0.45, '#1b1430');
    sky.addColorStop(1, '#16202c');
    ctx.fillStyle = sky;
    ctx.fill();
    const glow = ctx.createRadialGradient(W / 2, 90, 10, W / 2, 90, 420);
    glow.addColorStop(0, 'rgba(200, 180, 255, 0.22)');
    glow.addColorStop(1, 'rgba(200, 180, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(220, 200, 255, 0.35)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(190, 160, 255, 0.8)';
    ctx.fillStyle = INK;
    ctx.shadowBlur = 22;
    ctx.font = `92px ${MONO}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '12px';
    ctx.fillText('monachopsis', W / 2, 80);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.shadowBlur = 0;
    ctx.fillStyle = INK_SOFT;
    ctx.font = `22px ${SERIF}`;
    ctx.fillText('um experimento de incerteza espacial', W / 2, 142);

    const step = this.step();
    const label = step === 'mode' ? 'COMO VOCÊ QUER JOGAR?'
      : (step === 'solo' ? 'ESCOLHA O MAPA'
        : step === 'explore' ? 'EXPLORAÇÃO LIVRE — AS CRIATURAS ESTÃO PARALISADAS'
        : (this.keypad ? 'EXPLORADOR — DIGITE O CÓDIGO DA SALA (ESTÁ NO TELÃO DO OPERADOR)' : (window.quantumSlice ? 'VERTICAL SLICE (3 MIN 30) — ESCOLHA SEU PAPEL' : 'COOPERATIVO — ESCOLHA SEU PAPEL')));
    ctx.fillStyle = INK;
    ctx.font = `34px ${MONO}`;
    ctx.fillText(label, W / 2, 186);

    if (step === 'coop' && this.keypad) {
      const code = ($('coop-code')?.value || '').toUpperCase();
      for (let index = 0; index < 4; index += 1) {
        const x = W / 2 - 2 * 86 + index * 86 + 8;
        roundRect(ctx, x, 212, 70, 70, 8);
        ctx.strokeStyle = index === code.length ? INK : INK_SOFT;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = `58px ${MONO}`;
        ctx.fillText(code[index] || '', x + 35, 249);
      }
    }

    this.buttons.forEach((button) => {
      const hovered = !button.panel && (this.hover.left === button || this.hover.right === button);
      roundRect(ctx, button.x, button.y, button.w, button.h, button.key ? 8 : (button.card ? 20 : 12));
      if (button.quiet) {
        ctx.fillStyle = hovered ? 'rgba(199, 155, 224, 0.2)' : 'rgba(0, 0, 0, 0)';
        ctx.fill();
      } else {
        ctx.fillStyle = hovered && !button.disabled
          ? 'rgba(199, 155, 224, 0.34)'
          : (button.panel ? 'rgba(255, 255, 255, 0.03)'
            : (button.primary && !button.disabled ? 'rgba(166, 152, 214, 0.26)' : 'rgba(255, 255, 255, 0.05)'));
        ctx.fill();
        ctx.lineWidth = hovered ? 4 : 2;
        ctx.strokeStyle = button.disabled ? INK_FAINT : (hovered ? ACCENT : 'rgba(220, 200, 255, 0.35)');
        ctx.stroke();
      }
      ctx.fillStyle = button.disabled ? INK_SOFT : INK;
      if (button.card) {
        // Cartão: título, descrição em máquina de escrever e (opcional) nota.
        ctx.textAlign = 'left';
        const x = button.x + 30;
        ctx.font = `48px ${MONO}`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
        ctx.fillText(button.label, x, button.y + 48);
        if (button.small) {
          const titleW = ctx.measureText(button.label).width;
          ctx.fillStyle = INK_SOFT;
          if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
          ctx.font = `22px ${MONO}`;
          ctx.fillText(button.small, x + titleW + 14, button.y + 54);
        }
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        ctx.fillStyle = INK_SOFT;
        ctx.font = `${button.panel ? 20 : 23}px ${SERIF}`;
        const lines = this.wrap(ctx, button.desc, button.w - 60).slice(0, button.panel ? 9 : 8);
        const lineH = button.panel ? 29 : 34;
        lines.forEach((text, index) => ctx.fillText(text, x, button.y + 100 + index * lineH));
        if (button.note) {
          ctx.fillStyle = '#9fc8f0';
          ctx.font = `28px ${MONO}`;
          this.wrap(ctx, button.note, button.w - 60).slice(0, 2)
            .forEach((text, index) => ctx.fillText(text, x, button.y + 110 + lines.length * lineH + index * 30));
        }
        ctx.textAlign = 'center';
        return;
      }
      const big = button.key ? 50 : (button.quiet ? 32 : 40);
      ctx.font = `${big}px ${MONO}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = button.key ? '0px' : '3px';
      const midY = button.y + button.h / 2 + 2;
      if (button.sub) {
        ctx.fillText(button.label, button.x + button.w / 2, midY - 14);
        ctx.font = `26px ${MONO}`;
        ctx.fillStyle = INK_SOFT;
        ctx.fillText(button.sub, button.x + button.w / 2, midY + 22);
      } else {
        ctx.fillText(button.label, button.x + button.w / 2, midY);
      }
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    });

    if (step === 'coop') {
      // Status inteiro, em até 2 ou 3 linhas (antes cortava no meio e parecia travado).
      const status = $('coop-status')?.textContent || '';
      const failed = /^ERRO|FALHOU/.test(status);
      ctx.font = `26px ${MONO}`;
      ctx.fillStyle = failed ? '#ff8fb0' : INK;
      const lines = this.wrap(ctx, status, W - 90);
      const max = this.keypad ? 3 : 2;
      const shown = lines.slice(0, max);
      if (lines.length > max) shown[max - 1] = `${shown[max - 1].slice(0, -3)}...`;
      const top = this.keypad ? 664 : 640;
      shown.forEach((text, index) => ctx.fillText(text, W / 2, top + index * 28));
      if (this.keypad) {
        ctx.font = `22px ${MONO}`;
        ctx.fillStyle = INK_SOFT;
        ctx.fillText($('coop-voice')?.textContent || '', W / 2, top + shown.length * 28 + 4);
      }
    }
    ctx.font = `24px ${MONO}`;
    ctx.fillStyle = INK_SOFT;
    ctx.fillText('APONTE E APERTE O GATILHO OU FAÇA A PINÇA — OU ENCOSTE A MÃO NO BOTÃO', W / 2, H - 20);

    this.texture.needsUpdate = true;
  },

  // Botão sob um ponto do painel (coordenadas locais em metros).
  buttonAt(x, y) {
    const px = (x / MENU_WIDTH + 0.5) * CANVAS_W;
    const py = (0.5 - y / MENU_HEIGHT) * CANVAS_H;
    return this.buttons.find((b) => b.action && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) || null;
  },

  updateHand(side, tracker) {
    const hand = tracker.hands[side];
    const laser = this.lasers[side];
    laser.line.visible = false;
    laser.dot.visible = false;
    this.hover[side] = null;
    if (!hand.tracked) return;

    // Toque: palma encostada no painel.
    this.local.copy(hand.world);
    this.panel.worldToLocal(this.local);
    const inside = Math.abs(this.local.x) < MENU_WIDTH / 2 && Math.abs(this.local.y) < MENU_HEIGHT / 2;
    if (this.local.z > POKE_RELEASE || !inside) this.poked[side] = false;
    if (inside && this.local.z < POKE_DEPTH && this.local.z > -POKE_BEHIND) {
      const button = this.buttonAt(this.local.x, this.local.y);
      this.hover[side] = button;
      if (button && !this.poked[side]) {
        this.poked[side] = true;
        this.press(button);
      }
      return;
    }

    // Raio: do controle ou da mão (targetRaySpace do WebXR).
    if (!hand.rayValid) return;
    this.rayOrigin.copy(hand.rayOrigin).applyMatrix4(this.data.player.object3D.matrixWorld);
    this.rayDirection.copy(hand.rayDirection).transformDirection(this.data.player.object3D.matrixWorld);
    this.raycaster.set(this.rayOrigin, this.rayDirection);
    this.raycaster.far = RAY_LENGTH;
    const hit = this.raycaster.intersectObject(this.panel, false)[0];
    const end = hit ? hit.point : this.rayOrigin.clone().addScaledVector(this.rayDirection, 0.6);

    const positions = laser.line.geometry.attributes.position;
    positions.setXYZ(0, this.rayOrigin.x, this.rayOrigin.y, this.rayOrigin.z);
    positions.setXYZ(1, end.x, end.y, end.z);
    positions.needsUpdate = true;
    laser.line.visible = true;
    if (!hit) return;

    this.local.copy(hit.point);
    this.panel.worldToLocal(this.local);
    this.hover[side] = this.buttonAt(this.local.x, this.local.y);
    laser.dot.position.copy(hit.point).addScaledVector(this.rayDirection, -0.002);
    laser.dot.quaternion.copy(this.el.object3D.quaternion);
    laser.dot.visible = true;
  },

  tick(time) {
    const tracker = this.tracker();
    const show = this.shouldShow(tracker);

    if (show !== this.visible) {
      this.visible = show;
      this.el.object3D.visible = show;
      // A dica do desktop fica presa à câmera e cobriria o menu.
      const hint = $('desktop-hint');
      if (hint && show) {
        this.hintWasVisible = hint.object3D.visible;
        hint.object3D.visible = false;
      } else if (hint && this.hintWasVisible && !hint.components['auto-hide']?.expired) {
        hint.object3D.visible = true;
      }
      if (show) {
        this.keypad = Boolean(window.quantumCoop?.active && window.quantumCoop.role !== 'operator');
        this.placeInFront(tracker.head);
        this.signature = '';
      } else {
        Object.values(this.lasers).forEach(({ line, dot }) => { line.visible = false; dot.visible = false; });
      }
    }
    if (!show) return;

    // Se o jogador virar (ou o rig girar ao entrar no VR), o painel volta para a frente.
    this.toPanel.subVectors(this.el.object3D.position, tracker.head.world).setY(0);
    this.forward.copy(tracker.head.forward).setY(0);
    if (this.toPanel.lengthSq() > 1e-6 && this.forward.lengthSq() > 1e-6 &&
      this.toPanel.angleTo(this.forward) > MENU_FOLLOW_ANGLE) {
      this.placeInFront(tracker.head);
    }

    this.buttons = this.layout();
    this.el.object3D.updateMatrixWorld(true);
    // Mantém o objeto do botão em foco entre quadros (layout recria a lista).
    ['left', 'right'].forEach((side) => {
      this.updateHand(side, tracker);
      const hovered = this.hover[side];
      if (hovered) this.hover[side] = this.buttons.find((b) => b.id === hovered.id) || null;
    });

    const signature = [
      this.step(), this.keypad, this.hover.left?.id, this.hover.right?.id, this.buttons.map((b) => `${b.label}${b.disabled ? '!' : ''}${b.primary ? '*' : ''}`).join('|'),
      $('coop-code')?.value, $('coop-status')?.textContent, $('coop-voice')?.textContent,
    ].join('#');
    if (signature !== this.signature || time - this.lastDraw > 1000) {
      this.signature = signature;
      this.lastDraw = time;
      this.draw();
    }
  },
});
