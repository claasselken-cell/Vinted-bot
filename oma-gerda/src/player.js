import { Stage, clamp, back, ease, rnd } from './engine.js'; import * as W from './world.js';
const q = new URLSearchParams(location.search), ep = q.get('ep'), k = +q.get('s') || 1;
await Promise.all(['Luckiest Guy', 'Lilita One'].map(f => document.fonts.load(`40px "${f}"`, 'ÄÖÜ')));
const E = (await import(`./episodes/${ep}.js`)).default, TL = await (await fetch(`/build/${ep}/timeline.json`)).json();
const S = new Stage(1080 * k, 1920 * k); S.F = { sets: W.sets, props: W.props }; const C = {}; for (const n in W.chars) { C[n] = W.chars[n](); S.chars[n] = C[n]; S.scene.add(C[n].root); }
const shots = TL.shots.map((s, i) => ({ ...s, end: TL.shots[i + 1]?.t ?? TL.dur, fn: E.beats[s.b].shots[s.i].fn || E.beats[s.b].shots[s.i] }));
window.shotTimes = shots.map(s => s.t + (s.end - s.t) * .6);
const YEL = '#ffd93b';
function hud(t) {
  const h = E.title, a = clamp((TL.titleEnd - t) / .2); // Hook-Titel ist ab Frame 0 sichtbar (Vorschaubild!)
  if (a > 0) h.forEach((l, i) => S.text(l, 540, 262 + i * 104, { size: i ? 104 : 92, color: i ? YEL : '#fff', alpha: a, max: 960, rot: -.015 }));
  const w = TL.words.findLast(w => t >= w.a); if (w && t < w.z) S.text(w.t, 540, t > TL.pollAt ? 1460 : 1290, { size: w.t.length > 13 ? 96 : 116, color: w.hot ? YEL : '#fff', max: 860, scale: .82 + .18 * back((t - w.a) / .12) });
  // Umfrage als Omas Einkaufszettel
  if (t > TL.pollAt) { const u = back((t - TL.pollAt) / .4); S.overlay.push(g => { g.translate(500, 610 + (1 - u) * -900); g.rotate(-.035); const w = 800, H = 640; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 40; g.shadowOffsetY = 18; g.fillStyle = '#fff9e3'; g.fillRect(-w / 2, -H / 2, w, H); g.shadowColor = 'transparent'; g.fillStyle = '#d21f3c'; g.fillRect(-w / 2, -H / 2, w, 92); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '50px "Lilita One"'; g.fillText("OMA GERDAS ZETTEL", 0, -H / 2 + 50); g.strokeStyle = '#b9d3ea'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-w / 2, -H / 2 + 178 + i * 90); g.lineTo(w / 2, -H / 2 + 178 + i * 90); g.stroke(); } g.fillStyle = '#d21f3c'; g.font = '56px "Lilita One"'; g.fillText(E.poll.q, 0, -H / 2 + 142, w - 60); g.textAlign = 'left'; E.poll.a.forEach((s, i) => { const y = -H / 2 + 246 + i * 100; g.fillStyle = '#ffd93b'; g.strokeStyle = '#2b2233'; g.lineWidth = 6; g.beginPath(); g.arc(-w / 2 + 75, y, 36, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#2b2233'; g.textAlign = 'center'; g.font = '50px "Lilita One"'; g.fillText(i + 1, -w / 2 + 75, y + 3); g.textAlign = 'left'; g.font = '54px "Lilita One"'; g.fillText(s, -w / 2 + 135, y + 3, w - 170); }); g.textAlign = 'center'; g.fillStyle = '#1d8a4a'; g.font = '50px "Lilita One"'; const p = 1 + Math.sin(t * 8) * .03; g.translate(0, H / 2 - 55); g.scale(p, p); g.fillText('KOMMENTIER 1, 2 ODER 3!', 0, 0); }); }
}
window.frame = f => { const t = Math.min(f / 30, TL.dur - .001); S.begin(); const s = shots.findLast(s => t >= s.t) || shots[0]; const ls = t - s.t, u = clamp(ls / (s.end - s.t)); S.cam([0, 1.6, 7], [0, 1.4, 0]); s.fn({ S, ...C, C, s: ls, u, t, d: s.end - s.t }); hud(t); const a = {}, l = TL.lines.find(l => t >= l.t && t < l.t + l.env.length / 30); if (l && l.who) a[l.who] = l.env[Math.floor((t - l.t) * 30)] || 0; S.render(t, a); return S.c2.toDataURL('image/jpeg', k < 1 ? .85 : .93); };
window.ready = true;
