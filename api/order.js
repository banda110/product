// Vercel serverless function: receives an order and posts it to a Telegram bot.
// Secrets come from environment variables only (set in the Vercel dashboard):
//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
const PRICES = { 1: 390, 2: 600, 3: 800 };
const PAY = { instapay: 'انستا باي', cash: 'فودافون كاش', cod: 'الدفع عند الاستلام' };
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return res.status(500).json({ ok: false, error: 'not_configured' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};
  if (b.website) return res.status(200).json({ ok: true }); // honeypot: silently drop bots

  const name = clean(b.name, 80), phone = clean(b.phone, 20), addr = clean(b.address, 300);
  const qty = Number(b.qty), pay = String(b.pay);
  const digits = phone.replace(/[\s\-+]/g, '');
  if (!name || !addr || !/^(01\d{9}|201\d{9})$/.test(digits) || !PRICES[qty] || !PAY[pay])
    return res.status(400).json({ ok: false, error: 'invalid' });

  const text = [
    'طلب جديد من الصفحة',
    'الاسم: ' + name,
    'التليفون: ' + phone,
    'العنوان: ' + addr,
    'المنتج: سماعات (تصميم مشابه)',
    'العدد: ' + qty,
    'السعر: ' + PRICES[qty] + ' جنيه (التوصيل يتأكد)',
    'طريقة الدفع: ' + PAY[pay] + (pay !== 'cod' ? ' (استنى صورة التحويل على واتساب)' : '')
  ].join('\n');

  try {
    const r = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text })
    });
    if (!r.ok) return res.status(502).json({ ok: false, error: 'telegram' });
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'telegram' });
  }
};
