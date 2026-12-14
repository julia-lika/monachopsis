// Troca o visual da cena entre os mapas do modo solo (js/map-themes.js): chão,
// teto, luzes, céu e quais objetos aparecem. Fica na própria a-scene; o
// phase-zero muda `name` a cada andar (o lobby é a sala de metal, LOBBY_THEME).
// As paredes e a água são do quantum-map (atributo `theme`).
import { mapTheme } from '../map-themes.js?v=sala-metal2';

AFRAME.registerComponent('map-theme', {
  schema: {
    name: { type: 'string', default: 'backrooms' },
  },

  update(oldData) {
    if (oldData.name === this.data.name) return;
    const theme = mapTheme(this.data.name);
    const $ = (selector) => this.el.querySelector(selector);
    window.quantumPlayer = window.quantumPlayer || {};
    window.quantumPlayer.mapTheme = theme.id;

    const floor = $('#backrooms-floor');
    floor?.setAttribute('material', theme.floor);
    // Poolrooms: o chão vem do quantum-map (só fora da água; na água há o fosso).
    if (floor) floor.object3D.visible = !theme.water;
    const ceiling = $('#backrooms-ceiling');
    ceiling?.setAttribute('backrooms-wall', {
      texture: theme.ceiling.texture || '#ceiling-texture',
      textured: Boolean(theme.ceiling.texture),
      repeat: theme.ceiling.repeat,
      color: theme.ceiling.color || '#ffffff',
    });
    // O teto acompanha a altura das paredes do mapa (Poolrooms: 8,4 m).
    if (ceiling) ceiling.object3D.position.y = theme.wallHeight || 2.8;
    $('#ambient-light')?.setAttribute('light', { color: theme.ambient.color, intensity: theme.ambient.intensity });
    $('#hemisphere-light')?.setAttribute('light', {
      color: theme.hemisphere.color, groundColor: theme.hemisphere.groundColor, intensity: theme.hemisphere.intensity,
    });
    const fixtures = $('[fixture-lights]');
    const rig = theme.fixtures || { height: 2.6, distance: 5.5, intensity: 1.15 };
    fixtures?.setAttribute('fixture-lights', { height: rig.height, distance: rig.distance, intensity: rig.intensity });
    fixtures?.querySelectorAll('[light]').forEach((light) => {
      light.setAttribute('light', { color: theme.fixtureColor, distance: rig.distance, intensity: rig.intensity });
      light.object3D.position.y = rig.height;
      if (light.hasAttribute('light-flicker')) light.setAttribute('light-flicker', { min: rig.intensity * 0.6, max: rig.intensity });
    });
    $('a-sky')?.setAttribute('color', theme.skyColor);
    this.el.setAttribute('background', 'color', theme.skyColor);

    // Móveis do Level 0 (pack Vol. 2 e PSX) não combinam com azulejo: some tudo e
    // entram os objetos do pool-props.
    $('#backrooms-props')?.components['scatter-props']?.scatter();
    this.el.setAttribute('data-map-theme', theme.id);
  },
});
