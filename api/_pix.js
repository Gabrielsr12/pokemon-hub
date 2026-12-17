// Funções comuns do pagamento Pix (Mercado Pago) do Passe Premium. Arquivo com "_" na frente não vira rota no Vercel.
// Variáveis de ambiente (Vercel > Settings > Environment Variables):
//   MP_ACCESS_TOKEN            token de produção (ou de teste) do Mercado Pago (Suas integrações > Credenciais)
//   SUPABASE_SECRET_KEY        chave secreta do Supabase (sb_secret_...) ou a service_role antiga (eyJ...)
//   SUPABASE_URL               já existe (a mesma do site)
//   PIX_PAYER_EMAIL            opcional: e-mail enviado como pagador (o Mercado Pago exige um)
//   SITE_URL                   opcional: endereço público do site, para o aviso de pagamento (webhook)
const SB = (process.env.SUPABASE_URL || 'https://wandbntqhewnuotujfet.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const MP = process.env.MP_ACCESS_TOKEN || '';

export const pixReady = () => !!(KEY && MP);

export async function rpc(name, args){
  const h = { apikey: KEY, 'Content-Type': 'application/json' };
  if (KEY.startsWith('eyJ')) h.Authorization = 'Bearer ' + KEY;   // service_role antiga (JWT)
  const r = await fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', headers: h, body: JSON.stringify(args) });
  const t = await r.text(); const j = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error((j && (j.message || j.hint)) || ('supabase ' + r.status));
  return j;
}

export async function mp(path, opt = {}){
  const r = await fetch('https://api.mercadopago.com' + path, { ...opt,
    headers: { Authorization: 'Bearer ' + MP, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('mercadopago ' + r.status + ': ' + (j.message || j.error || ''));
  return j;
}

// data no formato que o Mercado Pago aceita: 2026-12-17T20:30:00.000-03:00
export function brIso(ms){
  const d = new Date(ms - 3 * 3600e3);
  return d.toISOString().replace('Z', '-03:00');
}

export const isUuid = s => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ''));

// confere um pagamento no Mercado Pago e, se aprovado, libera o Premium do pedido ligado a ele
export async function syncPayment(mpId){
  const p = await mp('/v1/payments/' + encodeURIComponent(mpId));
  const order = p.external_reference;
  if (!isUuid(order)) return { status: 'ignored' };
  if (p.status === 'approved') {
    const r = await rpc('pokehub_pix_paid', { p_order: order, p_mp_id: String(p.id), p_amount: p.transaction_amount });
    return { status: 'paid', order, already: !!(r && r.already) };
  }
  return { status: p.status || 'pending', order };
}
