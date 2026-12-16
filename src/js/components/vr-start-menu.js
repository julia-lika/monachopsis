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
// Fita VHS, a mesma da tela inicial em HTML e dos aparelhos (js/vhs-ui.js):
// tinta branca, cinza apagado e o verde-água do fantasma como destaque.
const ACCENT = '#22ffd0';
const INK = '#f4f4f0';
const INK_SOFT = 'rgba(244, 244, 240, 0.58)';
const INK_FAINT = 'rgba(244, 244, 240, 0.16)';
const MONO = 'VT323, "Courier New", ui-monospace, monospace';
// Toque: a palma a menos de POKE_DEPTH do painel (na frente) aperta; precisa se
// afastar POKE_RELEASE antes de apertar de novo.
const POKE_DEPTH = 0.035;
const POKE_BEHIND = 0.1;
const POKE_RELEASE = 0.07;
const RAY_LENGTH = 3;

const $ = (id) => document.getElementById(id);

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
    Promise.all(['48px VT323'].map((font) => document.fonts?.load(font)))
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
      const exploreNote = window.i18n?.source($('mode-explore-desc')) ?? $('mode-explore-desc')?.textContent ?? '';
      add('mode-slice', 'VERTICAL SLICE · 2 MIN 30', 538, 546, 458, 104, () => $('mode-slice')?.click(), {
        sub: 'O DUO EM 3 MINUTOS E MEIO',
      });
      add('mode-explore', 'EXPLORAÇÃO LIVRE', 60, 546, 458, 104, () => explore?.click(), {
        disabled: !exploreOpen,
        sub: exploreOpen ? exploreNote.replace(/^.*Liberado:\s*/, 'LIBERADO: ').replace(/\.$/, '') : 'BLOQUEADA — VENÇA O SOLO OU O COOPERATIVO',
      });
      // Idioma (js/i18n.js), no canto de cima à direita como no menu do PC.
      if (window.i18n) {
        const english = window.i18n.lang === 'en';
        add('lang', english ? 'LANGUAGE: EN' : 'IDIOMA: PT', CANVAS_W - 34 - 240, 60, 240, 48,
          () => window.i18n.setLang(english ? 'pt' : 'en'), { small: true, flag: window.i18n.flag(english ? 'en' : 'pt') });
      }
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
      const failed = /^ERRO|FALHOU/.test(window.i18n?.source($('coop-status')) ?? $('coop-status')?.textContent ?? '');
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
    (window.t || String)(String(text || '')).split(/\s+/).filter(Boolean).forEach((word) => {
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
    const ui = window.vhsUi;
    const { C } = ui;
    ctx.clearRect(0, 0, W, H);

    // Fita VHS, como a tela inicial em HTML: preto, linhas de varredura,
    // moldura reta e o letreiro com fantasma vermelho/verde-água.
    ui.panel(ctx, 6, 6, W - 12, H - 12, { bg: 'rgba(5, 5, 4, 0.96)' });
    ctx.textBaseline = 'middle';
    ctx.font = ui.font(30);
    ctx.textAlign = 'left';
    if ((performance.now() % 2400) < 1600) ui.ghost(ctx, '▶ PLAY', 34, 42, 1.5);
    ctx.textAlign = 'right';
    ui.ghost(ctx, 'DEZ. 07 1999 · 03:14', W - 34, 42, 1.5);

    ctx.textAlign = 'center';
    ctx.font = ui.font(96);
    ui.ghost(ctx, 'MONACHOPSIS', W / 2, 90, 4);
    ctx.fillStyle = C.dim;
    ctx.font = ui.font(28);
    ctx.fillText('um experimento de incerteza espacial', W / 2, 148);

    const step = this.step();
    const label = step === 'mode' ? 'COMO VOCÊ QUER JOGAR?'
      : (step === 'solo' ? 'ESCOLHA O MAPA'
        : step === 'explore' ? 'EXPLORAÇÃO LIVRE — AS CRIATURAS ESTÃO PARALISADAS'
        : (this.keypad ? 'EXPLORADOR — DIGITE O CÓDIGO DA SALA (ESTÁ NO TELÃO DO OPERADOR)' : (window.quantumSlice ? 'VERTICAL SLICE (2 MIN 30) — ESCOLHA SEU PAPEL' : 'COOPERATIVO — ESCOLHA SEU PAPEL')));
    ctx.fillStyle = C.dim;
    ctx.font = ui.font(34);
    ctx.fillText(label, W / 2, 190);

    if (step === 'coop' && this.keypad) {
      const code = ($('coop-code')?.value || '').toUpperCase();
      for (let index = 0; index < 4; index += 1) {
        const x = W / 2 - 2 * 86 + index * 86 + 8;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(x, 212, 70, 70);
        ctx.strokeStyle = index === code.length ? INK : INK_SOFT;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, 213, 68, 68);
        ctx.font = ui.font(64);
        ui.ghost(ctx, code[index] || '', x + 35, 249, 2);
      }
    }

    this.buttons.forEach((button) => {
      const hovered = !button.panel && !button.disabled && (this.hover.left === button || this.hover.right === button);
      if (button.quiet) {
        ctx.font = ui.font(36);
        ctx.textAlign = 'center';
        const midY = button.y + button.h / 2;
        if (hovered) ui.ghost(ctx, `< ${button.label.replace(/^← /, '')}`, button.x + button.w / 2, midY, 2);
        else {
          ctx.fillStyle = C.dim;
          ctx.fillText(`< ${button.label.replace(/^← /, '')}`, button.x + button.w / 2, midY);
        }
        return;
      }
      // Moldura: escolhido = invertido; principal = moldura cheia; bloqueado = tracejado.
      ctx.fillStyle = hovered ? INK : (button.panel ? 'rgba(244, 244, 240, 0.03)' : 'rgba(0, 0, 0, 0.55)');
      ctx.fillRect(button.x, button.y, button.w, button.h);
      ctx.lineWidth = 2;
      ctx.strokeStyle = button.disabled ? INK_FAINT : (hovered || button.primary ? INK : C.frame);
      if (button.disabled) ctx.setLineDash([8, 6]);
      ctx.strokeRect(button.x + 1, button.y + 1, button.w - 2, button.h - 2);
      ctx.setLineDash([]);
      const text = (main, x, y) => {
        if (button.disabled) {
          ctx.fillStyle = INK_SOFT;
          ctx.fillText(main, x, y);
        } else if (hovered) {
          ctx.fillStyle = '#0a0a08';
          ctx.fillText(main, x, y);
        } else ui.ghost(ctx, main, x, y, 2);
      };
      const soft = hovered ? '#3a3a32' : INK_SOFT;
      if (button.card) {
        // Cartão: título, descrição e (opcional) nota.
        ctx.textAlign = 'left';
        const x = button.x + 30;
        ctx.font = ui.font(56);
        text(button.label, x, button.y + 48);
        if (button.small) {
          const titleW = ctx.measureText(button.label).width;
          ctx.fillStyle = soft;
          ctx.font = ui.font(28);
          ctx.fillText(button.small, x + titleW + 14, button.y + 54);
        }
        ctx.fillStyle = soft;
        ctx.font = ui.font(button.panel ? 30 : 34);
        const lines = this.wrap(ctx, button.desc, button.w - 60).slice(0, button.panel ? 9 : 8);
        const lineH = button.panel ? 30 : 34;
        lines.forEach((line, index) => ctx.fillText(line, x, button.y + 100 + index * lineH));
        if (button.note) {
          ctx.fillStyle = hovered ? '#0a0a08' : ACCENT;
          ctx.font = ui.font(30);
          this.wrap(ctx, button.note, button.w - 60).slice(0, 2)
            .forEach((line, index) => ctx.fillText(line, x, button.y + 110 + lines.length * lineH + index * 30));
        }
        ctx.textAlign = 'center';
        return;
      }
      ctx.textAlign = 'center';
      const big = button.key ? 56 : (button.small ? 30 : (button.sub ? 42 : 46));
      ctx.font = ui.font(big);
      const midY = button.y + button.h / 2 + 2;
      if (button.sub) {
        text(button.label, button.x + button.w / 2, midY - 14);
        ctx.font = ui.font(button.sub.length > 34 ? 24 : 28);
        ctx.fillStyle = soft;
        ctx.fillText(button.sub, button.x + button.w / 2, midY + 22);
      } else if (button.flag) {
        // Idioma: bandeira à esquerda do texto.
        const flagH = 22;
        const flagW = Math.round(flagH * ((button.flag.naturalWidth / button.flag.naturalHeight) || 1.5));
        const textW = ctx.measureText(button.label).width;
        const startX = button.x + (button.w - flagW - 10 - textW) / 2;
        if (button.flag.complete && button.flag.naturalWidth) ctx.drawImage(button.flag, startX, midY - flagH / 2 - 2, flagW, flagH);
        ctx.textAlign = 'left';
        text(button.label, startX + flagW + 10, midY);
      } else {
        text(button.label, button.x + button.w / 2, midY);
      }
    });

    if (step === 'coop') {
      // Status inteiro, em até 2 ou 3 linhas (antes cortava no meio e parecia travado).
      const status = $('coop-status')?.textContent || '';
      const failed = /^ERRO|FALHOU/.test(window.i18n?.source($('coop-status')) ?? status);
      ctx.font = `30px ${MONO}`;
      ctx.fillStyle = failed ? '#ff3b4e' : INK;
      const lines = this.wrap(ctx, status, W - 90);
      const max = this.keypad ? 3 : 2;
      const shown = lines.slice(0, max);
      if (lines.length > max) shown[max - 1] = `${shown[max - 1].slice(0, -3)}...`;
      const top = this.keypad ? 664 : 640;
      shown.forEach((text, index) => ctx.fillText(text, W / 2, top + index * 28));
      if (this.keypad) {
        ctx.font = `26px ${MONO}`;
        ctx.fillStyle = INK_SOFT;
        ctx.fillText($('coop-voice')?.textContent || '', W / 2, top + shown.length * 28 + 4);
      }
    }
    ctx.font = `28px ${MONO}`;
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
