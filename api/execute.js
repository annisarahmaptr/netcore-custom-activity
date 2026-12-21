const crypto = require('crypto');
const zlib = require('zlib');

const NETCORE_URL = 'https://emailapi.netcorecloud.net/v6/mail/send';

function parseJsonSafe(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function parseRecipients(input) {
  if (!input) return [];
  if (Array.isArray(input)) {
    return input
      .map((item) =>
        typeof item === 'string'
          ? { email: item.trim() }
          : { email: (item.email || '').trim(), ...(item.name ? { name: item.name } : {}) }
      )
      .filter((x) => x.email);
  }
  return String(input)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((email) => ({ email }));
}

function parseTags(input) {
  if (!input) return [];
  if (Array.isArray(input)) return input.map((t) => String(t).trim()).filter(Boolean);
  return String(input)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

function buildNetcorePayload(inArgs = {}) {
  const toEmail = (inArgs.email || inArgs.recipientEmail || inArgs.subscriberKey || '').trim();
  const attributes = parseJsonSafe(inArgs.attributes, {});
  const dynamicTemplateAttributes = parseJsonSafe(inArgs.dynamicTemplateAttributes, {});
  const headers = parseJsonSafe(inArgs.headers, {});
  const attachments = parseJsonSafe(inArgs.attachments, []);

  const cc = parseRecipients(inArgs.cc);
  const personalizationBcc = parseRecipients(inArgs.personalizationBcc);
  const rootBcc = parseRecipients(inArgs.bcc);
  const tags = parseTags(inArgs.tags);
  const personalizationTags = parseTags(inArgs.personalizationTags);

  const personalization = {
    to: [
      {
        email: toEmail,
        ...(inArgs.recipientName ? { name: inArgs.recipientName } : {}),
      },
    ],
    ...(cc.length ? { cc } : {}),
    ...(personalizationBcc.length ? { bcc: personalizationBcc } : {}),
    ...(personalizationTags.length ? { tags: personalizationTags } : {}),
    ...(headers && Object.keys(headers).length ? { headers } : {}),
    ...(attributes && Object.keys(attributes).length ? { attributes } : {}),
    ...(dynamicTemplateAttributes && Object.keys(dynamicTemplateAttributes).length
      ? { dynamic_template_attributes: dynamicTemplateAttributes }
      : {}),
    ...(inArgs.tokenTo ? { token_to: String(inArgs.tokenTo) } : {}),
    ...(inArgs.tokenCc ? { token_cc: String(inArgs.tokenCc) } : {}),
    ...(inArgs.tokenBcc ? { token_bcc: String(inArgs.tokenBcc) } : {}),
  };

  const stoEnabled = Boolean(inArgs.sto);
  const stoObj = stoEnabled
    ? {
        enable: true,
        ...(inArgs.stoAction ? { action: String(inArgs.stoAction) } : {}),
        ...(inArgs.stoEndTime ? { end_time: Number(inArgs.stoEndTime) } : {}),
        ...(inArgs.stoCustomTime ? { custom_time: Number(inArgs.stoCustomTime) } : {}),
      }
    : undefined;

  const payload = {
    personalizations: [personalization],
    from: {
      email: inArgs.fromEmail,
      ...(inArgs.fromName ? { name: inArgs.fromName } : {}),
    },
    ...(inArgs.replyToEmail
      ? {
          reply_to: [
            {
              email: inArgs.replyToEmail,
              ...(inArgs.replyToName ? { name: inArgs.replyToName } : {}),
            },
          ],
        }
      : {}),
    subject: inArgs.subject,
    ...(inArgs.priorityFlag !== undefined && inArgs.priorityFlag !== ''
      ? { priorityflag: Number(inArgs.priorityFlag) }
      : {}),
    content: [
      {
        type: inArgs.contentType === 'amp' ? 'amp' : 'html',
        value: inArgs.htmlContent || '',
      },
    ],
    ...(inArgs.sendMode === 'template' && inArgs.templateId
      ? {
          template_id: Number(inArgs.templateId),
          ...(inArgs.version !== undefined && inArgs.version !== ''
            ? { template_version: Number(inArgs.version) }
            : {}),
        }
      : {}),
    ...(tags.length ? { tags } : {}),
    ...(inArgs.sendAt ? { send_at: Number(inArgs.sendAt) } : {}),
    ...(Array.isArray(attachments) && attachments.length ? { attachments } : {}),
    ...(rootBcc.length ? { bcc: rootBcc } : {}),
    tracking_settings: {
      click_tracking: { enable: Boolean(inArgs.click) },
      open_tracking: { enable: Boolean(inArgs.open) },
      subscription_tracking: { enable: inArgs.subscription !== false },
    },
    mail_settings: {
      ...(typeof inArgs.hepf === 'boolean' ? { hepf: { enable: inArgs.hepf } } : {}),
      ...(stoObj ? { sto: stoObj } : {}),
      ...(typeof inArgs.amplets === 'boolean' ? { amplets: { amplets: inArgs.amplets } } : {}),
    },
  };

  return payload;
}

function prepareBodyAndHeaders(payload) {
  const apiKey = process.env.NETCORE_API_KEY;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };

  const rawJson = Buffer.from(JSON.stringify(payload), 'utf8');
  const useGzip = process.env.NETCORE_GZIP === 'true';
  const useEncrypt = process.env.NETCORE_ENCRYPT === 'true';

  let body = rawJson;

  if (useEncrypt) {
    const aesKeyB64 = process.env.NETCORE_AES_KEY;
    const aesIvB64 = process.env.NETCORE_AES_IV;
    const encVersion = Number(process.env.NETCORE_ENCRYPTION_VERSION || 1);

    if (!aesKeyB64 || !aesIvB64) {
      throw new Error('Missing NETCORE_AES_KEY or NETCORE_AES_IV for X-Encryption');
    }

    const key = Buffer.from(aesKeyB64, 'base64');
    const iv = Buffer.from(aesIvB64, 'base64');
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
    body = Buffer.concat([cipher.update(rawJson), cipher.final()]);

    headers['X-Encryption'] = '1';
    headers['X-Encryption-Version'] = String(encVersion);
    headers['X-AES-Key'] = aesKeyB64;
    headers['X-AES-IV'] = aesIvB64;
  }

  if (useGzip) {
    body = zlib.gzipSync(body);
    headers['Content-Encoding'] = 'gzip';
  }

  return { body, headers };
}

function extractInArguments(reqBody = {}) {
  const inArgsList = reqBody.inArguments || [];
  return inArgsList.reduce((acc, item) => {
    if (item && typeof item === 'object') {
      return { ...acc, ...item };
    }
    return acc;
  }, {});
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const inArgs = extractInArguments(req.body);
    const payload = buildNetcorePayload(inArgs);

    if (!payload.personalizations[0].to[0].email) {
      return res.status(400).json({ error: 'Recipient email is required in inArguments' });
    }
    if (!payload.from?.email || !payload.subject) {
      return res.status(400).json({ error: 'fromEmail and subject are required' });
    }

    const { body, headers } = prepareBodyAndHeaders(payload);
    const response = await fetch(NETCORE_URL, {
      method: 'POST',
      headers,
      body,
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      return res.status(response.status).json({
        ok: false,
        status: response.status,
        netcoreResponse: data,
      });
    }

    return res.status(200).json({
      ok: true,
      messageId: data?.data?.message_id || null,
      netcoreResponse: data,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Internal server error',
    });
  }
};