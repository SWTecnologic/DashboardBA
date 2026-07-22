export default async function handler(req, res) {
  try {
    console.log('Método recebido:', req.method);
    console.log('Body recebido:', req.body);

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const { to, title, body, data } = req.body || {};

    if (!to || !body) {
      return res.status(400).json({
        error: 'Missing fields: to, body',
        received: { to, title, body, data },
      });
    }

    if (typeof to !== 'string') {
      return res.status(400).json({
        error: 'Token precisa ser string',
        receivedTo: to,
      });
    }

    console.log('Enviando para token:', to);

    const expoRes = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to,
        title: title ?? 'Notificação',
        body,
        sound: 'default',
        priority: 'high',
        data: data ?? {},
      }),
    });

    const text = await expoRes.text();
    console.log('Status Expo:', expoRes.status);
    console.log('Resposta Expo:', text);

    let json = {};
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }

    return res.status(expoRes.status).json(json);
  } catch (e) {
    console.error('ERRO REAL /api/send-push:', e);
    return res.status(500).json({
      error: e instanceof Error ? e.message : String(e),
    });
  }
}