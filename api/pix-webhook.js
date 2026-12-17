// Aviso automático do Mercado Pago (Webhooks, evento "Pagamentos"). O aviso só traz o número do pagamento:
// o status é sempre conferido direto no Mercado Pago com o nosso token, então um aviso falso não libera nada.
import { pixReady, syncPayment } from './_pix.js';

export default async function handler(req, res){
  if (!pixReady()) return res.status(200).json({ ok: false });
  const b = req.body || {}, q = req.query || {};
  const type = b.type || b.topic || q.type || q.topic;
  const id = (b.data && b.data.id) || q['data.id'] || q.id;
  if (type && !/payment/.test(type)) return res.status(200).json({ ok: true, ignored: type });
  if (!id || !/^\d+$/.test(String(id))) return res.status(200).json({ ok: true });
  try { const r = await syncPayment(String(id)); return res.status(200).json({ ok: true, status: r.status }); }
  catch (e) { console.error('pix-webhook', e.message); return res.status(500).json({ ok: false }); }   // 500 = o Mercado Pago tenta de novo
}
