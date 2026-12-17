// Desenho do mapa do operador (modo duo): o andar inteiro, a porta, o
// explorador com o cone de visão, a entidade por perto e as jogadas da IA.
// Usado pelo monitor do lobby (operator-lobby.js).

// A porta de saída é um quadrado amarelo em todos os mapas.
export const DOOR_YELLOW = '#ffd23c';

// regionGrid: false quando o telão desenha por cima as regiões dos qubits
// (js/qps-quantum-view.js), que já trazem o rótulo A1..C4.
export function drawOperatorMap(ctx, state, { x: ox = 0, y: oy = 0, size: sizePx, items = [], regionGrid = true }, now = performance.now()) {
  const size = state.size;
  const cell = sizePx / size;
  const px = (x) => x * cell + cell / 2;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.fillStyle = '#020201';
  ctx.fillRect(0, 0, sizePx, sizePx);

  // Poolrooms (vertical slice): azulejo claro e o chão alagado em verde-água.
  const pool = state.kind === 'phase' && state.theme === 'poolrooms';
  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const solid = state.maze[z][x] === '#';
      if (solid) {
        ctx.fillStyle = pool ? '#9fb8b4' : '#8a7444';
        ctx.fillRect(x * cell, z * cell, cell, cell);
      } else {
        ctx.fillStyle = pool ? '#06302e' : '#14120a';
        ctx.fillRect(x * cell + 0.5, z * cell + 0.5, cell - 1, cell - 1);
      }
    }
  }

  // Paredes da IA (já fechadas): vermelho escuro, somem com o tempo.
  state.aiWalls.forEach((wall) => {
    wall.cells.forEach(({ x, z }) => {
      ctx.fillStyle = '#7a1e26';
      ctx.fillRect(x * cell, z * cell, cell, cell);
    });
  });
  // Próxima jogada da IA: células tracejadas piscando (corte) ou o cerco.
  state.pending.forEach((item) => {
    const total = item.at - item.since;
    const progress = Math.min(1, Math.max(0, 1 - (item.at - performance.now()) / total));
    const pulse = 0.35 + 0.3 * Math.sin(now / 110) + progress * 0.3;
    if (item.kind === 'block') {
      // Superposição: cada lugar possível em lilás, com a chance de virar parede.
      (item.options?.length ? item.options : [{ cells: item.cells, p: 1 }]).forEach((option) => {
        option.cells.forEach(({ x, z }) => {
          ctx.fillStyle = `rgba(196, 92, 255, ${pulse * (0.4 + option.p * 0.6)})`;
          ctx.fillRect(x * cell + 2, z * cell + 2, cell - 4, cell - 4);
          ctx.strokeStyle = '#c45cff';
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(x * cell + 1, z * cell + 1, cell - 2, cell - 2);
          ctx.setLineDash([]);
        });
        const first = option.cells[0];
        if (first) {
          ctx.fillStyle = '#f3dcff';
          ctx.font = `bold ${Math.round(cell * 0.6)}px "Courier New", monospace`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(`${Math.round(option.p * 100)}%`, first.x * cell, first.z * cell);
        }
      });
    } else if (state.explorer) {
      ctx.strokeStyle = `rgba(255, 40, 60, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect((Math.round(state.explorer.x) - 2) * cell, (Math.round(state.explorer.z) - 2) * cell, cell * 5, cell * 5);
      ctx.setLineDash([]);
    }
  });

  // Jaula: contorno vermelho.
  if (state.cage) {
    const { x, z } = state.cage.center;
    ctx.strokeStyle = '#ff4d5e';
    ctx.lineWidth = 3;
    ctx.setLineDash([]);
    ctx.strokeRect((x - 2) * cell, (z - 2) * cell, cell * 5, cell * 5);
  }

  // Grade de referência (A1 a C4) para orientar o explorador pela voz.
  ctx.font = `bold ${Math.round(cell * 0.62)}px "Courier New", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  if (regionGrid) state.regions.forEach((region) => {
    ctx.strokeStyle = 'rgba(57, 255, 136, 0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(region.minX * cell, region.minZ * cell, (region.maxX - region.minX + 1) * cell, (region.maxZ - region.minZ + 1) * cell);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(57, 255, 136, 0.75)';
    ctx.fillText(region.label, region.minX * cell + 4, region.minZ * cell + 3);
  });

  // Porta de saída: quadrado amarelo (a mesma cor da porta no mapa do QPS do
  // explorador). No duo ela já começa definida.
  const door = state.doorCandidates[state.door];
  if (door) {
    const half = cell * 0.42;
    ctx.fillStyle = DOOR_YELLOW;
    ctx.fillRect(px(door.x) - half, px(door.z) - half, half * 2, half * 2);
    ctx.strokeStyle = '#fff4b0';
    ctx.lineWidth = 2;
    ctx.strokeRect(px(door.x) - half, px(door.z) - half, half * 2, half * 2);
  }

  // Itens do andar: Água de Amêndoa em ciano e o
  // REPELENTE DE SORRISOS em laranja, maior e pulsando.
  items.forEach((item) => {
    const cx = px(item.x);
    const cz = px(item.z);
    if (item.type === 'repellent') {
      const pulse = 0.5 + 0.5 * Math.sin(now / 220);
      ctx.strokeStyle = `rgba(255, 150, 40, ${0.35 + 0.5 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cz, cell * (0.45 + 0.2 * pulse), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff9628';
      ctx.beginPath();
      ctx.arc(cx, cz, cell * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.type === 'almond-water') {
      // Ciano forte, com contorno e um halo pulsando: tem que aparecer no telão.
      const pulse = 0.5 + 0.5 * Math.sin(now / 300 + cx);
      ctx.strokeStyle = `rgba(63, 232, 255, ${0.25 + 0.45 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cz, cell * (0.42 + 0.14 * pulse), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#3fe8ff';
      ctx.strokeStyle = '#03181c';
      ctx.beginPath();
      ctx.arc(cx, cz, cell * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  });

  const explorer = state.explorer;
  if (explorer) {
    const ex = px(explorer.x);
    const ez = px(explorer.z);
    // Cone de visão (para dizer "à sua esquerda" / "atrás de você").
    const angle = Math.atan2(explorer.dirZ, explorer.dirX);
    ctx.fillStyle = 'rgba(57, 255, 136, 0.12)';
    ctx.beginPath();
    ctx.moveTo(ex, ez);
    ctx.arc(ex, ez, cell * 3.2, angle - 0.6, angle + 0.6);
    ctx.closePath();
    ctx.fill();
    // Seta.
    ctx.save();
    ctx.translate(ex, ez);
    ctx.rotate(angle);
    ctx.fillStyle = '#39ff88';
    ctx.beginPath();
    ctx.moveTo(cell * 0.55, 0);
    ctx.lineTo(-cell * 0.35, cell * 0.32);
    ctx.lineTo(-cell * 0.2, 0);
    ctx.lineTo(-cell * 0.35, -cell * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Entidade: só aparece quando está perto do explorador (4 células).
  const ghost = state.ghost;
  if (ghost && explorer && Math.hypot(ghost.x - explorer.x, ghost.z - explorer.z) <= 4) {
    ctx.fillStyle = `rgba(255, 60, 80, ${0.6 + 0.4 * Math.sin(now / 120)})`;
    ctx.beginPath();
    ctx.arc(px(ghost.x), px(ghost.z), cell * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

