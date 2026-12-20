const seenEvents = new Set(); // sementara di memory untuk PoC; produksi pakai DB/Redis

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Opsional: cek token/secret sederhana saat testing
  const expectedToken = process.env.WEBHOOK_SECRET;
  if (expectedToken) {
    const received = req.headers["x-webhook-token"];
    if (received !== expectedToken) {
      return res.status(401).json({ error: "Unauthorized webhook" });
    }
  }

  const events = Array.isArray(req.body) ? req.body : [req.body];
  const processed = [];

  for (const ev of events) {
    if (!ev || typeof ev !== "object") continue;

    const eventId =
      ev.event_id ||
      ev.sg_event_id ||
      `${ev.event || "unknown"}-${ev.email || ""}-${ev.timestamp || Date.now()}`;

    if (seenEvents.has(eventId)) {
      processed.push({ eventId, status: "duplicate_skipped" });
      continue;
    }
    seenEvents.add(eventId);

    const normalized = {
      eventId,
      eventType: ev.event || ev.event_type || "unknown",
      email: ev.email || "",
      timestamp: ev.timestamp || new Date().toISOString()
    };

    console.log("[WEBHOOK_EVENT]", JSON.stringify(normalized));

    // TODO (Step 6): Upsert normalized ke Salesforce Data Extension via REST API
    processed.push({ eventId, status: "accepted" });
  }

  return res.status(200).json({ ok: true, processed });
};