// ---------- World: relógio e clima do mundo (hora do dia, cor do céu, noite e chuva) e o canvas de trabalho do mapa.
// O mapa lateral (mapa.js) desenha a cena; aqui ficam só o tempo (World.t), o ambiente (World.env) e utilidades.
// O desenho antigo do mapa visto de cima (chão, água, árvores, grama, partículas) saiu na limpeza da v25.
const World = (() => {
  const imul = Math.imul;
  const hash = (x, y, s = 0) => { let h = (imul(x | 0, 374761393) + imul(y | 0, 668265263) + imul(s | 0, 1442695041)) | 0; h = imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  // ----- hora local -> cor de multiplicação e quanto é noite; chuva em 20% das faixas de 3 h (?hora= e ?clima=chuva para testar)
  const KEY = [[0, [92, 104, 170], 1], [4.6, [92, 104, 170], 1], [6, [206, 160, 196], .4], [7.4, [255, 244, 232], 0], [12, [255, 255, 255], 0], [16, [255, 246, 228], 0],
               [17.6, [255, 214, 170], .05], [18.7, [214, 140, 156], .45], [19.7, [92, 104, 170], 1], [24, [92, 104, 170], 1]];
  const Q = new URLSearchParams(location.search);
  function env(){
    const now = new Date(); let h = now.getHours() + now.getMinutes() / 60;
    const ceu = (() => { try { return localStorage.getItem('pokehub-ceu'); } catch (e) { return null; } })();   // escolha do botão "Céu" do mapa
    if (ceu === 'dia') h = 12; else if (ceu === 'tarde') h = 18.5; else if (ceu === 'noite') h = 22;
    if (Q.get('hora') != null) h = +Q.get('hora') % 24;
    let a = KEY[0], b = KEY[1]; for (let i = 0; i < KEY.length - 1; i++) if (h >= KEY[i][0] && h <= KEY[i + 1][0]){ a = KEY[i]; b = KEY[i + 1]; break; }
    const k = (h - a[0]) / Math.max(.001, b[0] - a[0]), tint = a[1].map((v, i) => Math.round(v + (b[1][i] - v) * k)), night = a[2] + (b[2] - a[2]) * k;
    const day = Math.floor((now - now.getTimezoneOffset() * 6e4) / 864e5), slot = Math.floor(now.getHours() / 3);
    const rain = Q.get('clima') ? Q.get('clima') === 'chuva' : hash(day, slot, 77) < .2;
    return { h, tint, night, rain };
  }
  const S = { t: 0, env: env(), envT: 0 };
  function update(dt){
    S.t += dt;
    if ((S.envT -= dt) <= 0){ S.env = env(); S.envT = 30; }
  }
  let LC = null;
  function layer(w, h){ if (!LC || LC.width !== w || LC.height !== h) LC = cnv(w, h); return LC; }
  return { hash, update, layer,
    get t(){ return S.t; }, get env(){ return S.env; }, refreshEnv(){ S.env = env(); S.envT = 30; } };
})();
