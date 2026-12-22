import type { APIRoute } from 'astro';

export const prerender = false;

const RECIPIENT = 'oliver@underlandex.com';

async function sendEmail(data: Record<string, string>) {
  const resendKey = import.meta.env.RESEND_API_KEY;
  if (!resendKey) return { skipped: 'no_resend_key' };

  const { name, email, company, role, product } = data;
  const subject = `New UnderlandEX access request: ${company || name}`;
  const html = `
    <h2 style="font-family: sans-serif;">New UnderlandEX access request</h2>
    <table style="font-family: sans-serif; border-collapse: collapse;">
      <tr><td style="padding:6px 12px 6px 0;"><strong>Name</strong></td><td>${escape(name)}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;"><strong>Email</strong></td><td><a href="mailto:${escape(email)}">${escape(email)}</a></td></tr>
      <tr><td style="padding:6px 12px 6px 0;"><strong>Company</strong></td><td>${escape(company)}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;"><strong>Role</strong></td><td>${escape(role || 'Not given')}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;"><strong>Product</strong></td><td>${escape(product || 'Not given')}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;"><strong>Source</strong></td><td>underlandex.com landing</td></tr>
      <tr><td style="padding:6px 12px 6px 0;"><strong>Received</strong></td><td>${new Date().toISOString()}</td></tr>
    </table>
  `;

  const from = import.meta.env.RESEND_FROM || 'UnderlandEX <no-reply@underlandex.com>';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [RECIPIENT],
      reply_to: email,
      subject,
      html,
    }),
  });
  if (!res.ok) {
    return { error: `resend_${res.status}` };
  }
  return { ok: true };
}

function escape(s: string = '') {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c
  );
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const data = (await request.json()) as Record<string, string>;
    const { name, email, company } = data;

    if (!name || !email || !company) {
      return new Response(JSON.stringify({ error: 'missing_fields' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // The email is the only record of a request, so a failed send must reach the visitor.
    const sent = await sendEmail(data);
    if (!('ok' in sent)) {
      console.error('request-access email not sent', sent);
      return new Response(JSON.stringify({ error: 'not_sent' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: 'server_error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
