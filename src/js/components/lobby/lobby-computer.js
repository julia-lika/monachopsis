// Notebook do briefing sobre a mesa: clicar, apertar E por perto ou encostar a
// mão (VR) abre o arquivo da agente desaparecida.
// Tempo de sincronização do QPS do operador (tutorial do duo).
const LINK_MS = 2500;
// Imagens dos arquivos: renders dos modelos usados no jogo.
const IMAGES = {
  agent: 'assets/img/pc/agente-mara.png',
  repellent: 'assets/img/pc/repelente.png',
  partygoer: 'assets/img/pc/partygoer.png',
  bacteria: 'assets/img/pc/bacteria.png',
  qps: 'assets/img/pc/qps.png',
  buttons: 'assets/img/pc/botoes-porta.png',
};

AFRAME.registerComponent('lobby-computer', {
  schema: {
    player: { type: 'selector', default: '#player-head' },
    rig: { type: 'selector', default: '#player' },
    touchRadius: { type: 'number', default: 0.22 },
    closeDistance: { type: 'number', default: 4 },
  },

  init() {
    this.open = false;
    this.lastToggle = 0;
    this.world = new THREE.Vector3();
    this.headWorld = new THREE.Vector3();
    this.buildComputer();
    this.buildMessage();

    this.onClick = () => this.toggle();
    this.onKey = (event) => {
      if (event.code !== 'KeyE' || event.repeat) return;
      // Perto ou segurando uma Água de Amêndoa, E é da garrafa.
      if (window.quantumPlayer?.desktopWaterBusy && !this.open) return;
      this.el.object3D.getWorldPosition(this.world);
      this.data.player.object3D.getWorldPosition(this.headWorld);
      if (Math.hypot(this.world.x - this.headWorld.x, this.world.z - this.headWorld.z) < 2) this.toggle();
    };
    this.clickTargets.forEach((target) => target.addEventListener('click', this.onClick));
    window.addEventListener('keydown', this.onKey);
  },

  remove() {
    window.removeEventListener('keydown', this.onKey);
    if (window.quantumPlayer) window.quantumPlayer.briefingOpen = false;
  },

  buildComputer() {
    // Notebook da Divisão Q: base com teclado e tela de terminal verde (a tela
    // fica virada para +Z local, a dobradiça na borda de trás).
    const base = document.createElement('a-box');
    base.classList.add('clickable');
    base.setAttribute('width', 0.34);
    base.setAttribute('height', 0.018);
    base.setAttribute('depth', 0.23);
    base.setAttribute('material', 'color: #1c1f22; metalness: 0.4; roughness: 0.5');
    this.el.appendChild(base);

    const keyboardCanvas = document.createElement('canvas');
    keyboardCanvas.width = 256;
    keyboardCanvas.height = 128;
    const keys = keyboardCanvas.getContext('2d');
    keys.fillStyle = '#15181a';
    keys.fillRect(0, 0, 256, 128);
    keys.fillStyle = '#2c3135';
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 13; col += 1) keys.fillRect(14 + col * 18, 8 + row * 13, 15, 10);
    }
    keys.fillRect(70, 75, 116, 10);
    keys.fillStyle = '#23272a';
    keys.fillRect(92, 92, 72, 30);
    const keyboard = document.createElement('a-plane');
    keyboard.setAttribute('width', 0.32);
    keyboard.setAttribute('height', 0.21);
    keyboard.setAttribute('rotation', '-90 0 0');
    keyboard.setAttribute('position', '0 0.0095 0');
    keyboard.setAttribute('material', 'shader: flat; color: #ffffff');
    keyboard.addEventListener('loaded', () => {
      const texture = new THREE.CanvasTexture(keyboardCanvas);
      if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
      keyboard.getObject3D('mesh').material.map = texture;
      keyboard.getObject3D('mesh').material.needsUpdate = true;
    });
    this.el.appendChild(keyboard);

    const hinge = document.createElement('a-entity');
    hinge.setAttribute('position', '0 0.009 -0.112');
    hinge.setAttribute('rotation', '-14 0 0');
    const lid = document.createElement('a-box');
    lid.classList.add('clickable');
    lid.setAttribute('width', 0.34);
    lid.setAttribute('height', 0.22);
    lid.setAttribute('depth', 0.012);
    lid.setAttribute('position', '0 0.11 0');
    lid.setAttribute('material', 'color: #1c1f22; metalness: 0.4; roughness: 0.5');
    hinge.appendChild(lid);

    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 512;
    this.screenCanvas.height = 320;
    this.screenTexture = new THREE.CanvasTexture(this.screenCanvas);
    if ('colorSpace' in this.screenTexture) this.screenTexture.colorSpace = THREE.SRGBColorSpace;
    this.drawScreen();
    const screen = document.createElement('a-plane');
    screen.classList.add('clickable');
    screen.setAttribute('width', 0.31);
    screen.setAttribute('height', 0.194);
    screen.setAttribute('position', '0 0.112 0.0065');
    screen.setAttribute('material', 'shader: flat; color: #ffffff');
    screen.addEventListener('loaded', () => {
      screen.getObject3D('mesh').material.map = this.screenTexture;
      screen.getObject3D('mesh').material.needsUpdate = true;
    });
    hinge.appendChild(screen);
    this.el.appendChild(hinge);

    // Brilho verde da tela sobre a mesa.
    const glow = document.createElement('a-entity');
    glow.setAttribute('light', 'type: point; color: #39ff88; intensity: 0.35; distance: 1.4');
    glow.setAttribute('position', '0 0.15 0.12');
    this.el.appendChild(glow);

    this.clickTargets = [base, lid, screen];

    // Anel verde pulsando para chamar atenção.
    const ring = document.createElement('a-ring');
    ring.setAttribute('radius-inner', 0.24);
    ring.setAttribute('radius-outer', 0.27);
    ring.setAttribute('rotation', '-90 0 0');
    ring.setAttribute('position', '0 -0.008 0');
    ring.setAttribute('material', 'color: #39ff88; shader: flat; transparent: true; opacity: 0.6');
    ring.setAttribute('animation', 'property: material.opacity; from: 0.15; to: 0.8; dir: alternate; loop: true; dur: 900');
    this.ring = ring;
    this.el.appendChild(ring);
  },

  // Duo: no lobby do explorador o computador traz os arquivos da missão. No lobby
  // do OPERADOR ele é o tutorial do QPS: pegar o chip na ESTAÇÃO 3 e conectá-lo
  // aqui (clique, E ou toque) é o que liga o mapa do explorador no telão.
  story() {
    const coop = window.quantumCoop;
    // Vertical slice (content/slice-content.js): arquivos curtos de como jogar.
    if (coop?.active && coop.role === 'operator') return coop.slice && window.QB_SLICE_CONTENT ? 'slice-operator' : 'operator';
    if (!coop?.active || coop.role !== 'explorer') return 'solo';
    if (coop.kind === 'arrival') return 'arrival';
    return coop.floor?.slice && window.QB_SLICE_CONTENT ? 'slice-explorer' : 'duo';
  },

  // Rodapé da tela do notebook: com vários arquivos, diz como passar de um para o outro.
  screenFooter(story) {
    const count = this.filesFor(story).length;
    if (!this.open) return count > 1 ? `> ${count} ARQUIVOS — CLIQUE OU APERTE E` : '> CLIQUE OU APERTE E';
    const index = this.fileIndex || 0;
    return index < count - 1 ? `> CLIQUE: ARQUIVO ${index + 2}/${count}` : '> CLIQUE PARA FECHAR';
  },

  drawScreen() {
    const story = this.story();
    const screens = {
      solo: {
        title: 'DIVISÃO Q',
        subtitle: 'ESTAÇÃO 0',
        body: this.open
          ? 'ARQUIVO 0 ABERTO\nLendo relatório...'
          : 'ARQUIVO 0 // CONFIDENCIAL\nAGENTE M. VIDAL\n\n1 MENSAGEM NÃO LIDA',
      },
      duo: {
        title: 'DIVISÃO Q',
        subtitle: 'EXPLORADOR',
        body: this.open
          ? 'ARQUIVOS ABERTOS\nLendo...'
          : 'MISSÃO: RESGATE\nOPERADOR 5 NÍVEIS ABAIXO\n\n2 ARQUIVOS',
      },
      operator: this.operatorScreen(),
      'slice-explorer': {
        title: 'DIVISÃO Q',
        subtitle: 'EXPLORADOR',
        body: this.open ? 'ARQUIVOS ABERTOS\nLendo...' : 'COMO SOBREVIVER\nNADAR E AS CRIATURAS\n\n3 ARQUIVOS',
      },
      'slice-operator': {
        title: 'TERMINAL DO OPERADOR',
        subtitle: 'VERTICAL SLICE',
        body: this.open ? 'ARQUIVOS ABERTOS\nLendo...' : 'MAPA NO TELÃO\nCOMO GUIAR\n\n3 ARQUIVOS',
      },
      arrival: {
        title: 'DIVISÃO Q',
        subtitle: 'EXPLORADOR',
        body: this.open ? 'ARQUIVO ABERTO' : 'OPERADOR LOCALIZADO\nNESTA SALA\n\n1 ARQUIVO',
      },
    };
    window.drawTerminal(this.screenCanvas, {
      ...screens[story],
      footer: this.screenFooter(story),
      fontSize: 28,
      blink: true,
    });
    this.screenTexture.needsUpdate = true;
  },

  operatorStep() {
    const player = window.quantumPlayer;
    if (player?.qpsLinked) return 'done';
    if (this.linking) return 'linking';
    return player?.gear?.qps ? 'connect' : 'pick';
  },

  operatorScreen() {
    const step = this.operatorStep();
    if (step === 'linking') {
      const progress = Math.min(1, (performance.now() - this.linkStart) / LINK_MS);
      const filled = Math.round(progress * 12);
      return {
        title: 'TERMINAL DO OPERADOR',
        subtitle: 'QPS',
        body: `SINCRONIZANDO QPS...\n[${'█'.repeat(filled)}${'░'.repeat(12 - filled)}] ${Math.round(progress * 100)}%\n\nBUSCANDO O EXPLORADOR`,
      };
    }
    const bodies = {
      pick: 'TUTORIAL // PASSO 1 DE 3\n\nQPS NÃO DETECTADO\nPEGUE O CHIP NA MESA\nDA PAREDE ESQUERDA',
      connect: 'TUTORIAL // PASSO 2 DE 3\n\nQPS DETECTADO NA SUA MÃO\n> CLIQUE PARA CONECTAR',
      done: 'TUTORIAL // CONCLUÍDO\n\nQPS CONECTADO ●\nMAPA DO EXPLORADOR\nLIGADO NO TELÃO',
    };
    return { title: 'TERMINAL DO OPERADOR', subtitle: 'QPS', body: bodies[step] };
  },

  // Painel do tutorial do operador, com o passo atual marcado.
  operatorMessage() {
    const step = this.operatorStep();
    const order = ['pick', 'connect', 'linking', 'done'];
    const at = order.indexOf(step);
    const mark = (index) => (at > index || step === 'done' ? '[X]' : at === index || (index === 1 && step === 'linking') ? '[>]' : '[ ]');
    const lines = [
      `${mark(0)} 1. Pegue o chip na mesa.`,
      `${mark(1)} 2. Toque no computador.`,
      `${step === 'done' ? '[X]' : '[ ]'} 3. O mapa aparece no telão.`,
      '',
      step === 'done' ? 'Pronto! Agora guie o explorador pela voz.' : step === 'linking' ? 'Conectando... fique perto.' : '',
    ];
    return {
      title: 'TUTORIAL // QPS DO OPERADOR',
      subtitle: step === 'done' ? 'CONCLUÍDO' : `PASSO ${Math.min(3, at === 3 ? 3 : at === 2 ? 2 : at + 1)} DE 3`,
      body: lines.join('\\n'),
      footer: '> TOQUE OU CLIQUE NO COMPUTADOR PARA FECHAR',
      image: IMAGES.qps,
      width: 1.4,
      height: 0.95,
      fontSize: 29,
      blink: false,
    };
  },

  // Conecta o QPS: alguns segundos de sincronização e o mapa liga.
  finishLink() {
    this.linking = false;
    if (window.quantumPlayer) window.quantumPlayer.qpsLinked = true;
    this.playClick();
    this.el.sceneEl.emit('operator-qps-linked');
    this.refreshMessage();
  },

  // Aviso na tela: qual arquivo está aberto e como ir para o próximo.
  announceFile(files) {
    // Vertical slice: sem o aviso flutuante (o painel do arquivo já basta).
    if (files.length < 2 || this.story().startsWith('slice')) return;
    const index = this.fileIndex || 0;
    const name = files[index].title;
    const next = index < files.length - 1 ? 'Clique de novo para o próximo.' : 'Clique de novo para fechar.';
    this.el.sceneEl.emit('interaction-hint', { text: `ARQUIVO ${index + 1} DE ${files.length} — ${name}. ${next}` });
  },

  refreshMessage() {
    const story = this.story();
    const config = this.messageFor(story);
    const key = `${story}:${story === 'operator' ? this.operatorStep() : ''}:${this.fileIndex || 0}`;
    if (key === this.messageKey) return;
    this.messageKey = key;
    this.messageStory = story;
    this.message.setAttribute('terminal-panel', config);
  },

  buildMessage() {
    this.message = document.createElement('a-entity');
    this.messageStory = 'solo';
    this.soloMessage = {
      title: 'ARQUIVO 0 // CONFIDENCIAL',
      subtitle: 'DIVISÃO Q',
      body: [
        'AGENTE MARA VIDAL',
        'DESAPARECIDA HÁ 72 HORAS',
        '',
        'Ela desceu ao Level 0 para medir uma anomalia. O Q-LINK dela parou de responder.',
        '',
        'Sua missão: descer os andares e encontrá-la.',
      ].join('\\n'),
      footer: '> TOQUE OU CLIQUE NO COMPUTADOR PARA FECHAR',
      image: IMAGES.agent,
      width: 1.4,
      height: 0.9,
      fontSize: 30,
      blink: false,
    };
    this.message.setAttribute('terminal-panel', this.soloMessage);
    this.message.setAttribute('visible', false);
    this.message.setAttribute('position', '0 0.75 0');
    // Clicar no próprio painel também passa para o próximo arquivo.
    this.message.classList.add('clickable');
    this.message.addEventListener('click', () => { if (this.open) this.toggle(); });
    this.el.appendChild(this.message);
  },

  // Arquivos do computador, conforme a história. Clicar passa para o próximo
  // arquivo; depois do último, fecha. Solo: o arquivo da agente. Duo,
  // explorador: o arquivo do repelente e o arquivo sobre os partygoers.
  // Duo, operador: tutorial do QPS, da porta e o arquivo sobre a Bactéria.
  filesFor(story) {
    const panel = (title, subtitle, body, image, size = {}) => ({
      title, subtitle, body, image: image || '', footer: '', width: 1.4, height: 0.95, fontSize: 29, blink: false, ...size,
    });
    if (story === 'duo') {
      return [
        panel('ARQUIVO // REPELENTE DE SORRISOS', 'MISSÃO', [
          'O operador está preso 5 níveis abaixo, cercado por PARTYGOERS.',
          '',
          '• O repelente está na 5ª fase.',
          '• Sem ele a última porta não abre.',
          '• O operador vê o mapa e guia você pela voz.',
        ].join('\\n'), IMAGES.repellent),
        panel('ARQUIVO // PARTYGOERS', 'ENTIDADE', [
          'Altos, amarelos, com um sorriso pintado e às vezes um balão.',
          '',
          '• Rondam no escuro e batem nas portas.',
          '• Luz e porta de ferro seguram por pouco tempo.',
          '• Só o REPELENTE afasta de vez.',
          '',
          'Viu um sorriso no escuro? Não vá até ele.',
        ].join('\\n'), IMAGES.partygoer),
      ];
    }
    if (story === 'slice-explorer' || story === 'slice-operator') {
      const files = window.QB_SLICE_CONTENT.SLICE_FILES[story === 'slice-explorer' ? 'explorer' : 'operator'];
      return files.map((file) => panel(file.title, file.subtitle, file.body.join('\\n'), IMAGES[file.image] || ''));
    }
    if (story === 'arrival') {
      return [panel('ARQUIVO // OPERADOR', 'LOCALIZADO', 'Missão cumprida.\\n\\nO operador está nesta sala. Olhe em volta.', '', { width: 1.3, height: 0.8, fontSize: 30 })];
    }
    if (story === 'operator') {
      return [
        this.operatorMessage(),
        panel('TUTORIAL // PORTA DO CORREDOR', 'PARTYGOERS', [
          'Partygoers vêm pelo corredor. Você ouve os gritos.',
          '',
          '• VERMELHO: fecha a porta. Segure 10 s e ele vai embora.',
          '• BRANCO: acende o corredor.',
          '• Os dois gastam energia. Zerou, a porta abre.',
          '',
          'Painel na parede direita, perto da porta.',
        ].join('\\n'), IMAGES.buttons),
        panel('ARQUIVO // BACTERIA', 'ENTIDADE', [
          'A caçadora do Level 0: preta, magra, braços compridos.',
          '',
          '• Segue o explorador pelo caminho mais curto.',
          '• Encarar tira sanidade: cubra os olhos.',
          '• Encostar nela é quase fatal.',
          '',
          'No telão é um ponto vermelho. Avise e mande por outro caminho.',
        ].join('\\n'), IMAGES.bacteria),
      ];
    }
    return [this.soloMessage];
  },

  messageFor(story) {
    const files = this.filesFor(story);
    const index = Math.min(this.fileIndex || 0, files.length - 1);
    const file = files[index];
    const last = index >= files.length - 1;
    const footer = files.length > 1
      ? `> ARQUIVO ${index + 1}/${files.length} — ${last ? 'TOQUE OU CLIQUE PARA FECHAR' : 'TOQUE OU CLIQUE PARA O PRÓXIMO ARQUIVO'}`
      : '> TOQUE OU CLIQUE NO COMPUTADOR PARA FECHAR';
    const title = files.length > 1 ? `[${index + 1}/${files.length}] ${file.title}` : file.title;
    return { ...file, title, footer };
  },

  // Clique do mouse ao mexer no computador (clique, E ou toque no VR).
  playClick() {
    if (window.quantumSfx) {
      window.quantumSfx.play('assets/audio/computer-click.mp3', 1);
      return;
    }
    if (!this.clickSound) this.clickSound = new Audio('assets/audio/computer-click.mp3');
    this.clickSound.volume = 1;
    this.clickSound.currentTime = 0;
    this.clickSound.play().catch(() => {});
  },

  toggle(silent = false) {
    // Escondido (lobby do explorador no vertical slice): não abre.
    if (!silent && !this.el.object3D.visible) return;
    const now = performance.now();
    if (now - this.lastToggle < 800) return;
    this.lastToggle = now;
    if (!silent) this.playClick();
    // Operador com o QPS na mão: o toque conecta (e abre o tutorial).
    if (!silent && this.story() === 'operator' && this.operatorStep() === 'connect') {
      this.linking = true;
      this.linkStart = now;
      this.el.sceneEl.emit('interaction-hint', { text: 'Conectando o QPS...' });
      this.open = false;
    }
    // Aberto e com mais arquivos: passa para o próximo em vez de fechar.
    const files = this.filesFor(this.story());
    if (!silent && this.open && (this.fileIndex || 0) < files.length - 1) {
      this.fileIndex = (this.fileIndex || 0) + 1;
      this.refreshMessage();
      this.drawScreen();
      this.announceFile(files);
      return;
    }
    this.open = !this.open;
    if (this.open) {
      this.fileIndex = 0;
      this.refreshMessage();
      this.announceFile(files);
    }
    this.message.object3D.visible = this.open;
    this.ring.object3D.visible = !this.open;
    this.drawScreen();
    // A seta para a porta só aparece depois do briefing e some com o painel aberto.
    if (window.quantumPlayer) {
      window.quantumPlayer.briefingOpen = this.open;
      if (this.open) window.quantumPlayer.briefingRead = true;
    }

    if (this.open) {
      // Vira o painel para o jogador.
      this.data.player.object3D.getWorldPosition(this.headWorld);
      this.message.object3D.getWorldPosition(this.world);
      this.message.object3D.lookAt(this.headWorld.x, this.world.y, this.headWorld.z);
      this.el.sceneEl.emit('lobby-briefing-opened');
    }
  },

  tick(time) {
    if (this.linking && performance.now() - this.linkStart >= LINK_MS) this.finishLink();
    if (time - (this.lastScreenDraw || 0) > (this.linking ? 150 : 500)) {
      this.lastScreenDraw = time;
      this.drawScreen();
      if (this.open) this.refreshMessage();
    }
    const tracker = this.data.rig?.components['xr-hands'];
    this.el.object3D.getWorldPosition(this.world);

    if (tracker?.inVr) {
      const touching = ['left', 'right'].some((side) => (
        tracker.hands[side].tracked && tracker.hands[side].world.distanceTo(this.world) < this.data.touchRadius
      ));
      if (touching && !this.touching) this.toggle();
      this.touching = touching;
    }

    if (this.open) {
      this.data.player.object3D.getWorldPosition(this.headWorld);
      const distance = Math.hypot(this.world.x - this.headWorld.x, this.world.z - this.headWorld.z);
      if (distance > this.data.closeDistance) this.toggle(true);
    }
  },
});
