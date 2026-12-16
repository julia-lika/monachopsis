// Q-LINK de pulso. Só aparece quando o jogador traz o pulso esquerdo ao rosto,
// girado para os olhos, e segura um instante (VR)
// ou aperta H (desktop: o painel aparece na tela, no canto inferior esquerdo). Visual de
// fita VHS como os outros aparelhos (js/vhs-ui.js): VT323, painel preto de
// moldura reta, leituras grandes em laranja e barras segmentadas.
const PANEL_WIDTH = 0.22;
const PANEL_HEIGHT = 0.15;
// Canal laranja do Q-LINK (como o relógio); o resto é o painel de fita
// comum a todos os aparelhos (js/vhs-ui.js).
const ORANGE = '#ff9a3c';
const RED = '#ff3b4e';
const AMBER = '#ffd23f';
// Botão do microfone (só no duo), em coordenadas do canvas 704x480.
const QLINK_MIC_BTN = { x: 22, y: 246, w: 311, h: 60 };
const QLINK_CW = 704;
const QLINK_CH = 480;
// Mesmo botão no painel, em metros (centro e meia largura/altura).
const QLINK_MIC_LOCAL = {
  x: ((QLINK_MIC_BTN.x + QLINK_MIC_BTN.w / 2) / QLINK_CW - 0.5) * PANEL_WIDTH,
  y: (0.5 - (QLINK_MIC_BTN.y + QLINK_MIC_BTN.h / 2) / QLINK_CH) * PANEL_HEIGHT,
  hw: (QLINK_MIC_BTN.w / QLINK_CW) * PANEL_WIDTH * 0.5 + 0.012,
  hh: (QLINK_MIC_BTN.h / QLINK_CH) * PANEL_HEIGHT * 0.5 + 0.012,
};
const QLINK_POKE_IN = 0.035; // dedo a menos disso do painel conta como toque
const QLINK_POKE_OUT = 0.06;

// Duo, operador: ele não usa o Q-LINK (nem tecla, nem pulso, nem aviso).
function isOperator() {
  return Boolean(window.quantumCoop?.active && window.quantumCoop.role === 'operator');
}

AFRAME.registerComponent('wrist-hud', {
  schema: {
    hand: { type: 'string', default: 'left' },
    key: { type: 'string', default: 'KeyH' },
  },

  init() {
    this.state = { floor: 0, sanity: 100, energy: 100, visor: false, objective: '' };
    this.opacity = 0;
    this.desktopOpen = false;
    this.target = new THREE.Vector3();
    this.forward = new THREE.Vector3();

    this.canvas = document.createElement('canvas');
    this.canvas.width = 704;
    this.canvas.height = 480;
    this.texture = new THREE.CanvasTexture(this.canvas);
    if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      opacity: 0,
      toneMapped: false,
      fog: false,
      depthWrite: false,
    });
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_WIDTH, PANEL_HEIGHT), this.material);
    this.panel.renderOrder = 900;
    this.el.setObject3D('mesh', this.panel);
    this.el.object3D.visible = false;
    // Desktop: o mesmo canvas vira um painel fixo na tela (como o do circuito).
    this.screen = document.createElement('div');
    this.screen.className = 'hud-screen hud-screen-left';
    this.screen.setAttribute('aria-hidden', 'true');
    this.screen.appendChild(this.canvas);
    document.body.appendChild(this.screen);
    this.draw();
    window.vhsUi?.whenFont(() => this.draw());

    this.onSurvival = ({ detail }) => {
      this.state = { ...this.state, ...detail };
      // Redesenha também com o painel aberto na tela do desktop: a energia
      // (que o operador também gasta no duo) muda em tempo real.
      if (this.opacity > 0.01 || this.screen.classList.contains('open')) this.draw();
    };
    this.onKey = (event) => {
      if (event.code !== this.data.key || event.repeat) return;
      // Duo, operador: sem Q-LINK (a tecla não faz nada).
      if (isOperator()) return;
      // O treinamento (training-tape.js) conta a tentativa de olhar o relógio.
      window.qlinkLookedAt = performance.now();
      if (!window.quantumPlayer?.gear?.qlink) {
        this.desktopOpen = false;
        this.el.sceneEl.emit('interaction-hint', { text: 'SEM Q-LINK — Pegue o relógio na mesa do lobby.' });
        return;
      }
      this.desktopOpen = !this.desktopOpen;
      if (this.desktopOpen) this.draw();
    };
    // Cooperativo: com o Q-LINK à vista, aproximar a outra mão do painel e
    // fazer a pinça (ou apertar o gatilho) muta/desmuta o microfone.
    this.panelWorld = new THREE.Vector3();
    this.onPinch = ({ detail }) => {
      if (!window.quantumCoop?.active || this.opacity < 0.5 || detail?.hand === this.data.hand) return;
      const tracker = this.el.parentEl?.components['xr-hands'];
      const other = tracker?.hands[detail.hand];
      if (!tracker?.inVr || !other?.tracked) return;
      this.el.object3D.getWorldPosition(this.panelWorld);
      if (other.world.distanceTo(this.panelWorld) > 0.25) return;
      this.pressMic();
    };
    // Desktop: clicar no botão do painel na tela.
    this.onScreenClick = (event) => {
      if (!window.quantumCoop?.active || !this.screen.classList.contains('open')) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * QLINK_CW;
      const y = ((event.clientY - rect.top) / rect.height) * QLINK_CH;
      if (x < QLINK_MIC_BTN.x || x > QLINK_MIC_BTN.x + QLINK_MIC_BTN.w || y < QLINK_MIC_BTN.y || y > QLINK_MIC_BTN.y + QLINK_MIC_BTN.h) return;
      event.preventDefault();
      event.stopPropagation();
      this.pressMic();
    };
    this.canvas.addEventListener('pointerdown', this.onScreenClick);
    this.pokeLocal = new THREE.Vector3();
    this.poking = false;
    this.lastMicPress = 0;
    this.onMute = () => this.draw();
    this.el.sceneEl.addEventListener('survival-updated', this.onSurvival);
    this.el.sceneEl.addEventListener('coop-mute-changed', this.onMute);
    this.el.parentEl?.addEventListener('hand-pinchstart', this.onPinch);
    window.addEventListener('keydown', this.onKey);
  },

  remove() {
    this.el.sceneEl.removeEventListener('survival-updated', this.onSurvival);
    this.el.sceneEl.removeEventListener('coop-mute-changed', this.onMute);
    this.el.parentEl?.removeEventListener('hand-pinchstart', this.onPinch);
    window.removeEventListener('keydown', this.onKey);
    this.canvas.removeEventListener('pointerdown', this.onScreenClick);
    this.screen.remove();
    this.el.removeObject3D('mesh');
    this.panel.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  },

  pressMic() {
    const now = performance.now();
    if (now - this.lastMicPress < 700) return;
    this.lastMicPress = now;
    window.quantumCoop?.toggleMute?.();
  },

  // VR: encostar a ponta do dedo da outra mão no botão do microfone.
  updatePoke() {
    const tracker = this.el.parentEl?.components['xr-hands'];
    const other = tracker?.hands[this.data.hand === 'left' ? 'right' : 'left'];
    if (!window.quantumCoop?.active || !tracker?.inVr || this.opacity < 0.5 || !other?.tracked) {
      this.poking = false;
      return;
    }
    const p = this.el.object3D.worldToLocal(this.pokeLocal.copy(other.pinchWorld));
    const inside = Math.abs(p.x - QLINK_MIC_LOCAL.x) < QLINK_MIC_LOCAL.hw && Math.abs(p.y - QLINK_MIC_LOCAL.y) < QLINK_MIC_LOCAL.hh;
    if (!this.poking && inside && Math.abs(p.z) < QLINK_POKE_IN) {
      this.poking = true;
      this.pressMic();
    } else if (this.poking && (!inside || Math.abs(p.z) > QLINK_POKE_OUT)) {
      this.poking = false;
    }
  },

  // Trocou o idioma no menu (js/i18n.js chama em todo componente que tiver).
  i18nRefresh() {
    this.draw();
  },

  draw() {
    const ctx = this.canvas.getContext('2d');
    const { width, height } = this.canvas;
    const { floor, sanity, energy, visor, objective } = this.state;
    const ghost = window.quantumPlayer?.ghost || {};
    const ui = window.vhsUi;
    const { C } = ui;
    const pad = 28;
    const font = ui.font;

    ctx.clearRect(0, 0, width, height);
    // Corpo do aparelho: o mesmo painel de fita dos outros (vhs-ui.js).
    ui.panel(ctx, 4, 4, width - 8, height - 8);

    // Cabeçalho: canal laranja do Q-LINK + andar em etiqueta.
    const floorLabel = Number(floor) === 0 ? 'LOBBY' : `ANDAR ${String(floor).padStart(2, '0')}`;
    ui.header(ctx, { x: pad, y: pad - 2, w: width - pad * 2, title: 'Q-LINK', sub: 'TELEMETRIA DO AGENTE', tag: floorLabel, accent: ORANGE, size: 46 });

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    // Duas leituras grandes com barras segmentadas (a leitura vai na cor do canal).
    const gauge = (label, value, x, w) => {
      const level = Math.max(0, Math.min(100, value));
      const color = level < 25 ? RED : (level < 50 ? AMBER : ORANGE);
      ctx.fillStyle = C.dim;
      ctx.font = font(24);
      ctx.fillText(label, x, pad + 70);
      ctx.fillStyle = color;
      ctx.font = font(80);
      const number = String(Math.round(level));
      ctx.fillText(number, x, pad + 88);
      const numberWidth = ctx.measureText(number).width;
      ctx.font = font(34);
      ctx.fillText('%', x + numberWidth + 4, pad + 124);
      const segments = 14;
      const gap = 4;
      const segmentWidth = (w - gap * (segments - 1)) / segments;
      for (let index = 0; index < segments; index += 1) {
        ctx.fillStyle = index < Math.round((level / 100) * segments) ? color : C.faint;
        ctx.fillRect(x + index * (segmentWidth + gap), pad + 172, segmentWidth, 16);
      }
    };
    const column = (width - pad * 2 - 30) / 2;
    gauge('SANIDADE', sanity, pad, column);
    // Tempo para achar a porta: quanto dura a sanidade no ritmo de agora.
    const left = this.state.timeLeft;
    if (Number(floor) > 0 && Number.isFinite(left)) {
      const color = left < 30 ? RED : (left < 60 ? AMBER : C.ink);
      const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      ctx.textAlign = 'right';
      ctx.fillStyle = C.dim;
      ctx.font = font(22);
      ctx.fillText('TEMPO P/ A PORTA', pad + column, pad + 104);
      ctx.fillStyle = color;
      ctx.font = font(42);
      ctx.fillText(left > 5999 ? '--:--' : clock, pad + column, pad + 124);
      ctx.textAlign = 'left';
    }
    // No duo a energia é só a do Visor Zeta (o explorador não tem Salto de Fase).
    gauge(window.quantumCoop?.active ? (visor ? 'VISOR ● ATIVO' : 'ENERGIA DO VISOR') : 'ENERGIA', energy, pad + column + 30, column);

    ctx.fillStyle = C.faint;
    ctx.fillRect(pad, pad + 206, width - pad * 2, 2);

    // Estado do visor e da entidade.
    const chip = (label, value, active, x, y, color = C.ink) => {
      ctx.font = font(22);
      ctx.fillStyle = C.dim;
      ctx.fillText(label, x, y);
      ctx.font = font(32);
      ctx.fillStyle = active ? color : C.dim;
      ctx.fillText(value, x, y + 20);
    };
    const coop = window.quantumCoop?.active ? window.quantumCoop : null;
    if (coop) {
      // No duo este espaço é o botão do microfone (o estado do visor vai no medidor de energia).
      const muted = Boolean(coop.muted);
      ctx.fillStyle = muted ? 'rgba(255, 59, 78, 0.22)' : 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(QLINK_MIC_BTN.x, QLINK_MIC_BTN.y, QLINK_MIC_BTN.w, QLINK_MIC_BTN.h);
      ctx.strokeStyle = muted ? RED : C.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(QLINK_MIC_BTN.x + 1, QLINK_MIC_BTN.y + 1, QLINK_MIC_BTN.w - 2, QLINK_MIC_BTN.h - 2);
      chip('MICROFONE', muted ? '✕ MUDO' : '● ABERTO', true, pad, pad + 222, muted ? RED : C.ink);
      ctx.font = font(22);
      ctx.fillStyle = muted ? RED : C.dim;
      ctx.textAlign = 'right';
      ctx.fillText(muted ? 'TOQUE: ABRIR' : 'TOQUE: MUTAR', QLINK_MIC_BTN.x + QLINK_MIC_BTN.w - 12, QLINK_MIC_BTN.y + 32);
      ctx.textAlign = 'left';
      // Nível do microfone (para conferir no headset se a voz está saindo).
      const info = coop.micInfo?.();
      const right = QLINK_MIC_BTN.x + QLINK_MIC_BTN.w - 12;
      const status = !info ? '' : !info.has ? 'SEM MICROFONE' : !info.live ? 'MIC DESLIGADO' : !info.sending ? 'CONECTANDO MIC' : '';
      if (status) {
        ctx.font = font(18);
        ctx.fillStyle = RED;
        ctx.textAlign = 'right';
        ctx.fillText(status, right, QLINK_MIC_BTN.y + 8);
        ctx.textAlign = 'left';
      } else if (info) {
        const lit = Math.round(Math.min(1, info.level * 2.2) * 8);
        for (let i = 0; i < 8; i += 1) {
          ctx.fillStyle = i < lit ? (muted ? RED : C.qps) : C.faint;
          ctx.fillRect(right - (8 - i) * 12, QLINK_MIC_BTN.y + 10, 9, 12);
        }
      }
    } else {
      chip('VISOR ZETA', visor ? '● ATIVO' : '○ DESLIG.', visor, pad, pad + 222, C.zeta);
    }
    const distance = Number.isFinite(ghost.distance) ? `${(ghost.distance * (window.quantumWorld?.cellSize ?? 1.05)).toFixed(1)} M` : '--';
    const entity = Number(floor) === 0
      ? 'AUSENTE'
      : (ghost.hunting ? `CAÇANDO ${distance}` : `LONGE ${distance}`);
    chip('ENTIDADE', entity, Boolean(ghost.hunting), pad + column + 30, pad + 222, RED);

    // Objetivo com marcador de alerta.
    const objectiveY = pad + 286;
    ctx.fillStyle = 'rgba(233, 240, 220, 0.05)';
    ctx.fillRect(pad, objectiveY, width - pad * 2, 66);
    ctx.strokeStyle = C.faint;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad + 0.5, objectiveY + 0.5, width - pad * 2 - 1, 65);
    ui.warn(ctx, pad + 24, objectiveY + 33, 30, ORANGE);
    ctx.font = font(22);
    ctx.fillStyle = C.dim;
    ctx.fillText('OBJETIVO', pad + 48, objectiveY + 6);
    ctx.font = font(30);
    ui.ghost(ctx, `> ${(window.t || String)(String(objective || 'AGUARDANDO SINAL')).toUpperCase().slice(0, 50)}`, pad + 48, objectiveY + 28, 1.5);

    // Rodapé: carimbo de fita.
    const hint = window.quantumCoop?.active ? '[V] OU TOQUE NO MIC' : '[H] FECHA NO DESKTOP';
    ui.footer(ctx, { x: pad, y: height - pad - 4, w: width - pad * 2, left: `▶ LINK ATIVO  ${ui.stamp()}`, right: hint });

    this.texture.needsUpdate = true;
  },

  tick(time, delta) {
    const tracker = this.el.parentEl?.components['xr-hands'];
    if (!tracker) return;
    const head = tracker.head;
    const hand = tracker.hands[this.data.hand];
    let show = false;
    // Só funciona depois de pegar o relógio na estação do Q-LINK.
    const enabled = Boolean(window.quantumPlayer?.gear?.qlink);

    if (isOperator()) {
      show = false;
    } else if (!enabled) {
      show = false;
      // No VR, olhar o pulso sem ter pegado o relógio não mostrava nada: avisa.
      const looking = tracker.inVr && hand?.tracked && tracker.wristLook(this.data.hand, Math.min(0.1, delta / 1000));
      if (looking) window.qlinkLookedAt = performance.now();
      if (looking && time - (this.lastNoGearHint || -1e9) > 5000) {
        this.lastNoGearHint = time;
        this.el.sceneEl.emit('interaction-hint', { text: 'SEM Q-LINK — Pegue o relógio na mesa do lobby.' });
      }
    } else if (tracker.inVr) {
      if (hand?.tracked) {
        // Só com o gesto deliberado de olhar o pulso (ver xr-hands.wristLook).
        this.el.object3D.position.copy(hand.position).add({ x: 0, y: 0.08, z: 0 });
        show = tracker.wristLook(this.data.hand, Math.min(0.1, delta / 1000));
        if (show) window.qlinkLookedAt = performance.now();
        this.el.object3D.lookAt(head.world);
      }
    }
    const onScreen = enabled && !tracker.inVr && this.desktopOpen && Boolean(window.quantumPlayer?.active);
    if (onScreen && !this.screen.classList.contains('open')) this.draw();
    this.screen.classList.toggle('open', onScreen);
    // No duo o botão do microfone do painel na tela aceita clique.
    this.canvas.style.pointerEvents = onScreen && window.quantumCoop?.active ? 'auto' : 'none';

    // Aparece e some com um fade curto.
    const step = Math.min(1, (delta / 1000) * 6);
    const previous = this.opacity;
    this.opacity += ((show ? 1 : 0) - this.opacity) * step;
    if (show && previous < 0.05) this.draw();
    // No duo, com o painel à vista, redesenha o nível do microfone.
    if (window.quantumCoop?.active && (this.opacity > 0.3 || onScreen) && time - (this.lastMicDraw || 0) > 120) {
      this.lastMicDraw = time;
      this.draw();
    }
    this.material.opacity = this.opacity;
    this.el.object3D.visible = this.opacity > 0.02;
    this.updatePoke();
  },
});
