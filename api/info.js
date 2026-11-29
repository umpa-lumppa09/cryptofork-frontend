const { getConfig } = require('../lib/runtime-config.cjs');
module.exports = async function(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.status(405).end();
  try {
    const key = process.env.ANALYTICS_PROXY_SECRET;
    if (!key) throw new Error('Missing proxy configuration');
    const upstream = await fetch(getConfig().backend + '/api/info', {
      headers: { 'X-CF-Proxy-Key': key }, signal: AbortSignal.timeout(8000)
    });
    if (!upstream.ok) return res.status(502).json({ error: 'info_unavailable' });
    const data = await upstream.json();
    if (typeof data.name !== 'string' || !/^\d{10}(\d{2})?$/.test(data.inn)) throw new Error('Invalid data');
    return res.status(200).json({ name: data.name, inn: data.inn });
  } catch { return res.status(503).json({ error: 'info_unavailable' }); }
};
