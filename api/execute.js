module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = req.body || {};
    const inArgsArray =
      (body.inArguments && Array.isArray(body.inArguments) && body.inArguments) ||
      [];

    // Gabungkan semua objek di inArguments jadi 1 map
    const args = Object.assign({}, ...inArgsArray);

    const sendMode = args.sendMode === "template" ? "template" : "html";
    const templateId = String(args.templateId || "").trim();

    if (sendMode === "template" && !templateId) {
      return res.status(400).json({
        error: "templateId is required when sendMode is 'template'"
      });
    }

    const recipientEmail = args.recipientEmail || body.keyValue || "";
    const fromEmail = args.fromEmail || process.env.NETCORE_DEFAULT_FROM || "";
    const subject = args.subject || args.activityName || "Journey Notification";
    const htmlContent = args.htmlContent || "<p>Hello</p>";

    const attributes = {
      firstName: args.firstName || "",
      contactKey: body.keyValue || "",
      journeyId: body.journeyId || "",
      activityId: body.activityId || ""
    };

    // Payload sesuai struktur Send Mail API V6
    const netcorePayload = {
      personalizations: [
        {
          to: [{ email: recipientEmail }],
          subject: subject,
          attributes: attributes,
          ...(sendMode === "template" ? { dynamic_template_data: attributes } : {})
        }
      ],
      from: {
        email: fromEmail
      },
      tracking_settings: {
        subscription_tracking: {
          enable: true
        }
      },
      tags: Array.isArray(args.tags) ? args.tags : ["sfmc-journey"]
    };

    if (sendMode === "template") {
      netcorePayload.template_id = templateId;
    } else {
      netcorePayload.content = [
        {
          type: "text/html",
          value: htmlContent
        }
      ];
    }

    // Mode aman sebelum API key & CPAAS panel Netcore aktif
    if (process.env.NETCORE_DRY_RUN === "true") {
      console.log("[DRY_RUN] Netcore Send Mail V6 payload:", JSON.stringify(netcorePayload));
      return res.status(200).json({
        dryRun: true,
        sendMode: sendMode,
        status: "queued_locally",
        payloadPreview: netcorePayload
      });
    }

    const baseUrl = process.env.NETCORE_API_BASE_URL || "https://emailapi.netcorecloud.net";
    const apiKey = process.env.NETCORE_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "NETCORE_API_KEY is missing" });
    }

    const response = await fetch(`${baseUrl}/v6/mail/send`, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        api_key: apiKey // sesuaikan nama header auth resmi dari CPAAS panel Netcore
      },
      body: JSON.stringify(netcorePayload)
    });

    const data = await response.text();
    if (!response.ok) {
      return res.status(502).json({
        error: "Netcore Send Mail API failed",
        statusCode: response.status,
        details: data
      });
    }

    return res.status(200).json({
      sent: true,
      sendMode: sendMode,
      netcoreResponse: data
    });
  } catch (err) {
    console.error("Execute error:", err);
    return res.status(500).json({ error: "Internal execute error" });
  }
};