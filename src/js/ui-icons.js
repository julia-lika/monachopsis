// Ícones dos botões do operador, desenhados em canvas (linhas simples, no
// estilo de ícone plano): lâmpada (LUZ, acesa ou apagada), porta (aberta ou
// fechada), vassoura com brilhos (VARREDURA) e microfone (aberto ou riscado).
// Cada função desenha centrada em (cx, cy), num quadrado de lado `size`.

function star(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
}

// Lâmpada: acesa = cheia e com raios; apagada = só o contorno.
export function drawBulbIcon(ctx, cx, cy, size, color, on = true) {
  const s = size;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.lineCap = 'round';
  const r = s * 0.24;
  const by = cy - s * 0.08;
  // Bulbo e pescoço.
  ctx.beginPath();
  ctx.arc(cx, by, r, Math.PI * 0.78, Math.PI * 0.22);
  ctx.lineTo(cx + r * 0.45, cy + s * 0.2);
  ctx.lineTo(cx - r * 0.45, cy + s * 0.2);
  ctx.closePath();
  if (on) ctx.fill();
  else ctx.stroke();
  // Rosca.
  [0.26, 0.33].forEach((dy) => {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.45, cy + s * dy);
    ctx.lineTo(cx + r * 0.45, cy + s * dy);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(cx, cy + s * 0.37, r * 0.25, 0, Math.PI);
  ctx.fill();
  if (on) {
    // Raios em volta.
    for (let i = 0; i < 7; i += 1) {
      const a = Math.PI + (i / 6) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 1.35, by + Math.sin(a) * r * 1.35);
      ctx.lineTo(cx + Math.cos(a) * r * 1.75, by + Math.sin(a) * r * 1.75);
      ctx.stroke();
    }
    // Reflexo.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.arc(cx, by, r * 0.6, -Math.PI * 0.45, -Math.PI * 0.1);
    ctx.stroke();
  }
  ctx.restore();
}

// Porta: fechada = folha cheia no batente; aberta = vão escuro e a folha
// girada para fora.
export function drawDoorIcon(ctx, cx, cy, size, color, closed = true, dark = '#16140f') {
  const s = size;
  const w = s * 0.5;
  const h = s * 0.8;
  const x = cx - w / 2;
  const y = cy - h / 2;
  const frame = s * 0.07;
  ctx.save();
  ctx.fillStyle = color;
  // Batente (em U de cabeça para baixo).
  ctx.fillRect(x - frame, y - frame, w + frame * 2, frame);
  ctx.fillRect(x - frame, y, frame, h);
  ctx.fillRect(x + w, y, frame, h);
  if (closed) {
    ctx.fillRect(x + s * 0.02, y + s * 0.02, w - s * 0.04, h - s * 0.02);
    ctx.fillStyle = dark;
    ctx.fillRect(x + w * 0.2, cy + s * 0.02, w * 0.22, s * 0.04);
  } else {
    ctx.fillStyle = dark;
    ctx.fillRect(x, y, w, h);
    // Folha aberta, em perspectiva, saindo do lado da dobradiça.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.35, y - frame * 0.6);
    ctx.lineTo(x + w * 0.95, y + s * 0.06);
    ctx.lineTo(x + w * 0.95, y + h - s * 0.02);
    ctx.lineTo(x + w * 0.35, y + h + frame * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(x + w * 0.45, cy + s * 0.02, w * 0.18, s * 0.04);
  }
  ctx.restore();
}

// Vassoura com dois brilhos (a VARREDURA limpa o labirinto).
export function drawBroomIcon(ctx, cx, cy, size, color) {
  const s = size;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.lineCap = 'round';
  // Cabo.
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.42);
  ctx.lineTo(cx, cy - s * 0.02);
  ctx.stroke();
  // Cabeça (leque) com as cerdas em zigue-zague.
  const top = cy - s * 0.02;
  const bottom = cy + s * 0.4;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.1, top);
  ctx.quadraticCurveTo(cx - s * 0.2, top + s * 0.05, cx - s * 0.2, cy + s * 0.18);
  ctx.lineTo(cx - s * 0.22, bottom);
  const teeth = 6;
  for (let i = 1; i <= teeth; i += 1) {
    const tx = cx - s * 0.22 + (i / teeth) * s * 0.44;
    ctx.lineTo(tx - s * 0.035, bottom - (i % 2 ? s * 0.07 : s * 0.02));
    ctx.lineTo(tx, bottom);
  }
  ctx.lineTo(cx + s * 0.2, cy + s * 0.18);
  ctx.quadraticCurveTo(cx + s * 0.2, top + s * 0.05, cx + s * 0.1, top);
  ctx.closePath();
  ctx.fill();
  // Faixa da amarração.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(cx - s * 0.2, cy + s * 0.17, s * 0.4, s * 0.035);
  // Brilhos.
  ctx.fillStyle = color;
  star(ctx, cx - s * 0.33, cy + s * 0.02, s * 0.1);
  star(ctx, cx + s * 0.3, cy - s * 0.22, s * 0.12);
  ctx.restore();
}

// Microfone: aberto = cápsula e suporte; mudo = o mesmo com um X por cima.
export function drawMicIcon(ctx, cx, cy, size, color, muted = false, crossColor = color) {
  const s = size;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.lineCap = 'round';
  // Cápsula.
  const w = s * 0.26;
  const top = cy - s * 0.42;
  const h = s * 0.5;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, top + w / 2);
  ctx.arc(cx, top + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(cx + w / 2, top + h - w / 2);
  ctx.arc(cx, top + h - w / 2, w / 2, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  // Grade.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = Math.max(1.5, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, top + h * 0.38);
  ctx.lineTo(cx + w / 2, top + h * 0.38);
  ctx.stroke();
  // Suporte em U, haste e base.
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.beginPath();
  ctx.arc(cx, top + h * 0.55, s * 0.24, 0.1, Math.PI - 0.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, top + h * 0.55 + s * 0.24);
  ctx.lineTo(cx, cy + s * 0.38);
  ctx.moveTo(cx - s * 0.16, cy + s * 0.4);
  ctx.lineTo(cx + s * 0.16, cy + s * 0.4);
  ctx.stroke();
  if (muted) {
    ctx.strokeStyle = crossColor;
    ctx.lineWidth = Math.max(3, s * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.34, cy - s * 0.4);
    ctx.lineTo(cx + s * 0.34, cy + s * 0.3);
    ctx.moveTo(cx + s * 0.34, cy - s * 0.4);
    ctx.lineTo(cx - s * 0.34, cy + s * 0.3);
    ctx.stroke();
  }
  ctx.restore();
}
