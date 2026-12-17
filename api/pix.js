// POST /api/pix  { order }  -> cria (ou devolve) o QR Code Pix do pedido do Passe Premium
// GET  /api/pix?order=...   -> confere no Mercado Pago se já foi pago (caso o aviso automático atrase)
// O preço e o dono do pedido vêm do banco (pokehub_pix_order_new); o navegador não escolhe valor.
import { pixReady, rpc, mp, brIso, isUuid, syncPayment } from './_pix.js';
import { randomUUID } from 'node:crypto';

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  if (!pixReady()) return res.status(503).json({ error: 'pix nao configurado' });
  const order = req.method === 'GET' ? req.query.order : (req.body && req.body.order);
  if (!isUuid(order)) return res.status(400).json({ error: 'pedido invalido' });
  try {
    const o = await rpc('pokehub_pix_get', { p_order: order });
    if (!o) return res.status(404).json({ error: 'pedido nao encontrado' });
    if (o.status === 'paid') return res.json({ status: 'paid' });
    if (o.status !== 'pending') return res.json({ status: o.status });

    if (req.method === 'GET') {
      if (!o.mp_payment_id) return res.json({ status: 'pending' });
      const s = await syncPayment(o.mp_payment_id);
      return res.json({ status: s.status === 'paid' ? 'paid' : s.status });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'metodo' });

    // QR ainda válido por mais de 2 minutos: devolve o mesmo
    if (o.mp_payment_id && o.qr_code && o.expires_at && Date.parse(o.expires_at) > Date.now() + 120e3)
      return res.json(view(o));

    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const site = (process.env.SITE_URL || `https://${host}`).replace(/\/$/, '');
    const exp = Date.now() + 30 * 60e3;
    const p = await mp('/v1/payments', {
      method: 'POST', headers: { 'X-Idempotency-Key': randomUUID() },
      body: JSON.stringify({
        transaction_amount: Number(o.amount),
        description: `POKE HUB - ${o.item_name || `Passe Premium (temporada ${o.season})`}`,
        payment_method_id: 'pix',
        external_reference: o.id,
        notification_url: site + '/api/pix-webhook',
        date_of_expiration: brIso(exp),
        payer: { email: process.env.PIX_PAYER_EMAIL || 'pagador@pokehub.app' }
      })
    });
    const td = (p.point_of_interaction && p.point_of_interaction.transaction_data) || {};
    const saved = await rpc('pokehub_pix_attach', { p_order: o.id, p_mp_id: String(p.id), p_qr: td.qr_code || null,
      p_b64: td.qr_code_base64 || null, p_ticket: td.ticket_url || null, p_expires: new Date(exp).toISOString() });
    return res.json(view(saved || o));
  } catch (e) {
    console.error('pix', e.message);
    return res.status(502).json({ error: 'falha no pagamento' });
  }
}

const view = o => ({ status: o.status, amount: o.amount, qr_code: o.qr_code, qr_base64: o.qr_base64, ticket_url: o.ticket_url, expires_at: o.expires_at });
