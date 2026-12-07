// Desktop: olhar em volta é arrastar com o botão esquerdo (look-controls).
// Se o navegador perde o "soltar" do mouse (soltou fora da janela, arrastou
// um texto/imagem da tela, abriu o menu do botão direito, trocou de aba), o
// look-controls acha que o botão continua apertado e a câmera segue girando
// sozinha quando o mouse mexe. Aqui o arraste é encerrado assim que o mouse
// se mexe sem nenhum botão apertado, ou quando a janela perde o foco.
AFRAME.registerComponent('mouse-look-guard', {
  init() {
    this.release = () => {
      const look = this.el.components['look-controls'];
      if (look?.mouseDown) look.onMouseUp();
    };
    // Captura na janela: roda antes do mousemove do look-controls.
    this.onMove = (event) => {
      if ((event.buttons & 1) === 0) this.release();
    };
    this.onVisibility = () => {
      if (document.hidden) this.release();
    };
    window.addEventListener('mousemove', this.onMove, true);
    window.addEventListener('blur', this.release);
    window.addEventListener('dragstart', this.release, true);
    window.addEventListener('contextmenu', this.release, true);
    window.addEventListener('pointercancel', this.release, true);
    document.addEventListener('visibilitychange', this.onVisibility);
  },

  remove() {
    window.removeEventListener('mousemove', this.onMove, true);
    window.removeEventListener('blur', this.release);
    window.removeEventListener('dragstart', this.release, true);
    window.removeEventListener('contextmenu', this.release, true);
    window.removeEventListener('pointercancel', this.release, true);
    document.removeEventListener('visibilitychange', this.onVisibility);
  },
});
