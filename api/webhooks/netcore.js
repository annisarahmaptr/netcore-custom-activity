const TOKEN_CACHE = {
  accessToken: null,
  expiresAt: 0
};

// Best-effort in-memory dedup untuk serverless Vercel (per instance)
const SEEN_EVENTS = new Map();
const DEDUP_TTL_MS = 24 * 60 * 60 * 1000;

function cleanupSeenEvents(now) {
  if (SEEN_EVENTS.size < 5000) return;
  for (const [key, exp] of SEEN_EVENTS.entries()) {
    if (exp <= now) {
      SEEN_EVENTS.delete(key);
    }
  }
}

function normalizeEventName(rawEvent) {
  const ev = String(rawEvent || "").trim().toLowerCase();
  if (ev === "abuse" || ev === "abuse/spam" || ev === "spam_report") {
    return "spam";
  }
  if (ev === "bounce") {
    return "bounced";
  }
  return ev || "unknown";
}

function formatIsoFromUnix(ts) {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) {
    return new Date().toISOString();
  }
  const ms = num > 1e12 ? num : num * 1000;
  return new Date(ms).toISOString();
}

function extractContactKey(item) {
  return String(
    item["X-APIHEADER"] ||
      item["x-apiheader"] ||
      item.X_APIHEADER ||
      item.contactKey ||
      item.ContactKey ||
      ""
  ).trim();
}

function buildEventDedupKey(item, eventName) {
  const transId = item.TRANSID ?? item.transId ?? "";
  const msgId = item.MESSAGEID ?? item.messageId ?? "";
  const ts = item.TIMESTAMP ?? item.timestamp ?? "";
  const email = String(item.EMAIL || item.email || "").toLowerCase();
  return `${transId}|${msgId}|${eventName}|${ts}|${email}`;
}

function isDuplicateEvent(dedupKey, now) {
  cleanupSeenEvents(now);
  const existingExp = SEEN_EVENTS.get(dedupKey);
  if (existingExp && existingExp > now) {
    return true;
  }
  SEEN_EVENTS.set(dedupKey, now + DEDUP_TTL_MS);
  return false;
}

async function getSfmcAccessToken() {
  const now = Date.now();
  if (TOKEN_CACHE.accessToken && TOKEN_CACHE.expiresAt > now + 60_000) {
    return TOKEN_CACHE.accessToken;
  }

  const authBaseUrl = (process.env.SFMC_AUTH_BASE_URL || "").replace(/\/+$/, "");
  const clientId = process.env.SFMC_CLIENT_ID;
  const clientSecret = process.env.SFMC_CLIENT_SECRET;
  const accountId = process.env.SFMC_ACCOUNT_ID || process.env.SFMC_MID || "";

  if (!authBaseUrl || !clientId || !clientSecret) {
    throw new Error(
      "Missing SFMC OAuth env vars (SFMC_AUTH_BASE_URL, SFMC_CLIENT_ID, SFMC_CLIENT_SECRET)"
    );
  }

  const body = {
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret
  };
  if (accountId) {
    body.account_id = accountId;
  }

  const resp = await fetch(`${authBaseUrl}/v2/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`SFMC OAuth failed (${resp.status}): ${errText}`);
  }

  const data = await resp.json();
  const expiresInSec = Number(data.expires_in || 1080);
  TOKEN_CACHE.accessToken = data.access_token;
  TOKEN_CACHE.expiresAt = now + expiresInSec * 1000;
  return TOKEN_CACHE.accessToken;
}

function mapNetcoreItemToDeRow(item, index) {
  const eventName = normalizeEventName(item.EVENT || item.event);
  const email = String(item.EMAIL || item.email || "").trim();
  const rawContactKey = extractContactKey(item);
  const fallbackId = item.TRANSID || item.MESSAGEID || `${Date.now()}-${index}`;
  const contactKey = rawContactKey || `unknown-${fallbackId}`;
  const eventTimestamp = formatIsoFromUnix(item.TIMESTAMP ?? item.timestamp);

  // Sesuaikan nama kolom di values agar cocok dengan struktur Data Extension SFMC kamu
  return {
    keys: {
      ContactKey: contactKey
    },
    values: {
      Email: email,
      EventType: eventName,
      TransId: String(item.TRANSID ?? ""),
      MessageId: String(item.MESSAGEID ?? ""),
      FromAddress: String(item.FROMADDRESS || ""),
      Subject: String(item.SUBJECT || ""),
      Tags: typeof item.TAGS === "string" ? item.TAGS : JSON.stringify(item.TAGS || ""),
      Response: String(item.RESPONSE || ""),
      BounceType: String(item.BOUNCE_TYPE || ""),
      BounceReason: String(item.BOUNCE_REASON || ""),
      Url: String(item.URL || ""),
      IpAddress: String(item.IPADDRESS || ""),
      UserAgent: String(item.USERAGENT || ""),
      XApiHeader: rawContactKey,
      EventTimestamp: eventTimestamp,
      RawPayload: JSON.stringify(item).slice(0, 4000)
    }
  };
}

async function upsertSfmcDataExtension(rows) {
  if (!rows.length) {
    return { upserted: 0, skipped: true };
  }

  const restBaseUrl = (process.env.SFMC_REST_BASE_URL || "").replace(/\/+$/, "");
  const deKey = process.env.SFMC_DE_EXTERNAL_KEY || process.env.SFMC_DE_KEY;

  if (!restBaseUrl || !deKey) {
    throw new Error(
      "Missing SFMC DE env vars (SFMC_REST_BASE_URL, SFMC_DE_EXTERNAL_KEY)"
    );
  }

  const token = await getSfmcAccessToken();
  const url = `${restBaseUrl}/hub/v1/dataevents/key:${encodeURIComponent(deKey)}/rowset`;

  const chunkSize = 100;
  let totalSent = 0;

  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify(chunk)
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`SFMC DE upsert failed (${resp.status}): ${errText}`);
    }
    totalSent += chunk.length;
  }

  return { upserted: totalSent, skipped: false };
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const expectedToken = process.env.NETCORE_WEBHOOK_TOKEN;
  if (expectedToken) {
    const providedToken =
      req.headers["x-webhook-token"] ||
      req.headers["X-Webhook-Token"] ||
      req.query?.token ||
      "";
    if (providedToken !== expectedToken) {
      return res.status(401).json({ error: "Unauthorized webhook token" });
    }
  }

  try {
    const rawBody = req.body;
    const events = Array.isArray(rawBody)
      ? rawBody
      : rawBody && typeof rawBody === "object"
      ? [rawBody]
      : [];

    if (!events.length) {
      return res.status(400).json({ error: "Empty or invalid webhook payload" });
    }

    console.log(
      "[NETCORE_WEBHOOK] incoming transIds:",
      events.map((e) => e?.TRANSID ?? e?.transId ?? "")
    );

    const now = Date.now();
    const processed = [];
    const rowsToUpsert = [];

    for (let i = 0; i < events.length; i += 1) {
      const item = events[i];
      if (!item || typeof item !== "object") continue;

      const eventName = normalizeEventName(item.EVENT || item.event);
      const dedupKey = buildEventDedupKey(item, eventName);
      const eventId = String(item.TRANSID || item.MESSAGEID || dedupKey);

      if (isDuplicateEvent(dedupKey, now)) {
        processed.push({ eventId, event: eventName, status: "duplicate_skipped" });
        continue;
      }

      const row = mapNetcoreItemToDeRow(item, i);
      rowsToUpsert.push(row);
      processed.push({
        eventId,
        event: eventName,
        contactKey: row.keys.ContactKey,
        status: "queued_for_upsert"
      });
    }

    let sfmcResult = { upserted: 0, skipped: true };
    if (process.env.SFMC_REPORTING_DRY_RUN === "true") {
      if (rowsToUpsert.length > 0) {
        console.log("[SFMC_DRY_RUN] Rows:", JSON.stringify(rowsToUpsert));
      }
      sfmcResult = { upserted: 0, skipped: true, dryRun: true };
    } else if (rowsToUpsert.length > 0) {
      sfmcResult = await upsertSfmcDataExtension(rowsToUpsert);
    }

    return res.status(200).json({
      ok: true,
      received: events.length,
      queuedForUpsert: rowsToUpsert.length,
      sfmc: sfmcResult,
      processed
    });
  } catch (err) {
    console.error("Netcore webhook error:", err);
    return res.status(500).json({
      error: "Webhook processing failed",
      details: err.message
    });
  }
};