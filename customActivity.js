(function () {
  "use strict";

  var connection = new Postmonger.Session();
  var payload = {};
  var hasInitialized = false;

  // Ubah ke true kalau tim/middleware mewajibkan HTML fallback saat mode Template aktif.
  var REQUIRE_HTML_ON_TEMPLATE = false;

  var messageState = {
    sendMode: "template", // "template" | "html"
    messageName: ""
  };

  function getEl(id) { return document.getElementById(id); }
  function getInputValue(id) { var el = getEl(id); return el ? el.value.trim() : ""; }
  function setInputValue(id, value) {
    var el = getEl(id);
    if (el) el.value = value !== undefined && value !== null ? String(value) : "";
  }
  function setChecked(id, val) { var el = getEl(id); if (el) el.checked = Boolean(val); }
  function isChecked(id) { var el = getEl(id); return el ? Boolean(el.checked) : false; }

  function isValidEmail(val) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  }

  function parseNonNegativeInt(raw) {
    if (!raw) return null;
    if (!/^\d+$/.test(raw)) return NaN;
    return Number(raw);
  }

  function setErrorMessage(msg, targetId) {
    var el = getEl(targetId || "createErrorMsg");
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.add("visible");
    } else {
      el.textContent = "";
      el.classList.remove("visible");
    }
  }

  function parseTags(raw) {
    if (Array.isArray(raw)) {
      return raw.map(String).map(function (s) { return s.trim(); }).filter(Boolean);
    }
    return String(raw || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function syncStoUi() {
    var stoBox = getEl("stoFields");
    if (stoBox) stoBox.classList.toggle("active", isChecked("mailSto"));
  }

  function syncModeUi() {
    var modeEl = getEl("sendModeSelect");
    var mode = modeEl && modeEl.value === "html" ? "html" : "template";
    messageState.sendMode = mode;

    var badgeEl = getEl("activeModeBadge");
    if (badgeEl) {
      badgeEl.textContent = mode === "template" ? "Netcore v6 • Template" : "Netcore v6 • HTML";
    }

    var titleEl = getEl("createViewTitle");
    if (titleEl) {
      titleEl.textContent = mode === "template" ? "Configure Template" : "Configure HTML Email";
    }

    var tplGroup = getEl("templateFieldsGroup");
    if (tplGroup) tplGroup.style.display = mode === "template" ? "block" : "none";

    var labelEl = getEl("htmlContentLabel");
    if (labelEl) {
      var needReq = mode === "html" || REQUIRE_HTML_ON_TEMPLATE;
      labelEl.innerHTML =
        (needReq ? '<span class="req">*</span>' : "") + "HTML Content (<code>content[0].value</code>)";
    }

    syncStoUi();
  }

  function showView(viewName) {
    var summaryView = getEl("summaryView");
    var createView = getEl("createMessageView");
    var activeEl = viewName === "create" ? createView : summaryView;

    if (summaryView) summaryView.classList.toggle("hidden", viewName !== "summary");
    if (createView) createView.classList.toggle("active", viewName === "create");

    if (activeEl) {
      activeEl.classList.remove("slide-in");
      void activeEl.offsetWidth;
      activeEl.classList.add("slide-in");
    }

    if (viewName === "create") {
      syncModeUi();
      setErrorMessage("", "createErrorMsg");
    }
    if (viewName === "summary") {
      renderSelectedMessageCard();
    }
  }

  function openModeForm(mode) {
    setInputValue("sendModeSelect", mode === "html" ? "html" : "template");
    syncModeUi();
    showView("create");
  }

  function renderSelectedMessageCard() {
    var emptyEl = getEl("emptyMessageState");
    var cardEl = getEl("selectedMessageCard");
    var nameEl = getEl("selectedMessageName");
    var metaEl = getEl("selectedMessageMeta");

    var hasMessage = Boolean(messageState.messageName);
    if (emptyEl) emptyEl.style.display = hasMessage ? "none" : "block";
    if (cardEl) cardEl.style.display = hasMessage ? "flex" : "none";

    if (hasMessage && nameEl && metaEl) {
      nameEl.textContent = messageState.messageName;
      var parts = ["Mode: " + messageState.sendMode];
      if (messageState.sendMode === "template") {
        var tplId = getInputValue("templateId");
        var tplVer = getInputValue("templateVersion") || "1";
        if (tplId) parts.push("template_id: " + tplId + " (v" + tplVer + ")");
      }
      var hasHtml = Boolean(getInputValue("htmlContent"));
      if (hasHtml) {
        parts.push(messageState.sendMode === "template" ? "content fallback: yes" : "content: html");
      }
      var fromEmail = getInputValue("fromEmail");
      if (fromEmail) parts.push("from: " + fromEmail);
      var subj = getInputValue("subject");
      if (subj) parts.push("subject: " + subj);
      metaEl.textContent = parts.join(" • ");
    }
  }

  function validateForm() {
    var mode = getInputValue("sendModeSelect") === "html" ? "html" : "template";
    var tplId = getInputValue("templateId");
    var tplVerRaw = getInputValue("templateVersion");
    var htmlContent = getInputValue("htmlContent");
    var fromEmail = getInputValue("fromEmail");
    var replyToEmail = getInputValue("replyToEmail");
    var subject = getInputValue("subject");
    var sendAt = parseNonNegativeInt(getInputValue("sendAt"));
    var stoEnabled = isChecked("mailSto");
    var stoEnd = parseNonNegativeInt(getInputValue("stoEndTime"));
    var stoCustom = parseNonNegativeInt(getInputValue("stoCustomTime"));

    if (mode === "template" && (!tplId || !/^\d+$/.test(tplId))) {
      return "template_id wajib diisi berupa integer (contoh: 1024).";
    }
    if (mode === "template" && tplVerRaw && !/^\d+$/.test(tplVerRaw)) {
      return "template_version harus berupa integer positif.";
    }
    if (mode === "template" && REQUIRE_HTML_ON_TEMPLATE && !htmlContent) {
      return "HTML Content fallback wajib diisi untuk mode Template.";
    }
    if (mode === "html" && !htmlContent) {
      return "HTML Content wajib diisi untuk mode HTML.";
    }
    if (!fromEmail || !isValidEmail(fromEmail)) {
      return "From Email wajib diisi dengan format email yang valid.";
    }
    if (replyToEmail && !isValidEmail(replyToEmail)) {
      return "Reply-To Email harus berupa format email yang valid.";
    }
    if (!subject) {
      return "Subject wajib diisi.";
    }
    if (Number.isNaN(sendAt)) {
      return "Send At harus berupa angka Unix epoch non-negatif.";
    }
    if (stoEnabled && (Number.isNaN(stoEnd) || Number.isNaN(stoCustom))) {
      return "STO End Time dan Custom Time harus berupa angka Unix epoch non-negatif.";
    }
    return "";
  }

  function buildNetcorePayloadDraft(sendMode) {
    var tags = parseTags(getInputValue("tagsInput"));
    var sendAt = parseNonNegativeInt(getInputValue("sendAt"));
    var htmlContent = getInputValue("htmlContent");
    var content = htmlContent ? [{ type: "html", value: htmlContent }] : [];
    var stoEnabled = isChecked("mailSto");
    var stoEnd = parseNonNegativeInt(getInputValue("stoEndTime"));
    var stoCustom = parseNonNegativeInt(getInputValue("stoCustomTime"));

    var stoSetting = { enable: stoEnabled };
    if (stoEnabled) {
      if (typeof stoEnd === "number") stoSetting.end_time = stoEnd;
      if (typeof stoCustom === "number") stoSetting.custom_time = stoCustom;
    }

    var draft = {
      from: {
        email: getInputValue("fromEmail"),
        name: getInputValue("fromName") || undefined
      },
      reply_to: getInputValue("replyToEmail")
        ? [{ email: getInputValue("replyToEmail"), name: getInputValue("replyToName") || undefined }]
        : undefined,
      subject: getInputValue("subject"),
      priorityflag: Number(getInputValue("priorityFlag") || 2),
      content: content,
      tags: tags.length ? tags : undefined,
      tracking_settings: {
        click_tracking: { enable: isChecked("trackClick") },
        open_tracking: { enable: isChecked("trackOpen") },
        subscription_tracking: { enable: isChecked("trackSub") }
      },
      mail_settings: {
        hepf: { enable: isChecked("mailHepf") },
        sto: stoSetting
      }
    };

    if (sendMode === "template") {
      draft.template_id = Number(getInputValue("templateId"));
      draft.template_version = Number(getInputValue("templateVersion") || 1);
    }

    if (typeof sendAt === "number") draft.send_at = sendAt;
    return draft;
  }

  function bindUiEvents() {
    var btnTemplate = getEl("btnChooseTemplate");
    var btnHtml = getEl("btnChooseHtml");
    var btnEditTemplate = getEl("btnEditTemplate");
    var btnEditHtml = getEl("btnEditHtml");
    var backBtn = getEl("backFromCreateBtn");
    var cancelBtn = getEl("cancelCreateEmailBtn");
    var saveBtn = getEl("saveCreateEmailBtn");
    var modeSelect = getEl("sendModeSelect");
    var stoCheckbox = getEl("mailSto");

    if (btnTemplate) btnTemplate.addEventListener("click", function () { openModeForm("template"); });
    if (btnHtml) btnHtml.addEventListener("click", function () { openModeForm("html"); });
    if (btnEditTemplate) btnEditTemplate.addEventListener("click", function () { openModeForm("template"); });
    if (btnEditHtml) btnEditHtml.addEventListener("click", function () { openModeForm("html"); });
    if (backBtn) backBtn.addEventListener("click", function () { showView("summary"); });
    if (cancelBtn) cancelBtn.addEventListener("click", function () { showView("summary"); });
    if (modeSelect) modeSelect.addEventListener("change", syncModeUi);
    if (stoCheckbox) stoCheckbox.addEventListener("change", syncStoUi);

    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        var err = validateForm();
        if (err) {
          setErrorMessage(err, "createErrorMsg");
          return;
        }

        var mode = getInputValue("sendModeSelect") === "html" ? "html" : "template";
        var tplId = getInputValue("templateId");

        messageState.sendMode = mode;
        messageState.messageName =
          getInputValue("newEmailName") ||
          getInputValue("activityName") ||
          (mode === "template" ? "Netcore Template #" + tplId : "Netcore HTML Email");

        if (!getInputValue("activityName")) setInputValue("activityName", messageState.messageName);
        var desc = getInputValue("newEmailDescription");
        if (desc && !getInputValue("activityDescription")) setInputValue("activityDescription", desc);

        setErrorMessage("", "createErrorMsg");
        setErrorMessage("", "summaryErrorMsg");
        renderSelectedMessageCard();
        showView("summary");
      });
    }
  }

  function extractInArgsMap(activityPayload) {
    var map = {};
    var list =
      (activityPayload &&
        activityPayload.arguments &&
        activityPayload.arguments.execute &&
        activityPayload.arguments.execute.inArguments) ||
      [];
    if (Array.isArray(list)) {
      list.forEach(function (item) {
        if (item && typeof item === "object") {
          Object.keys(item).forEach(function (k) { map[k] = item[k]; });
        }
      });
    }
    return map;
  }

  function enableDoneButton() {
    connection.trigger("updateButton", { button: "next", text: "done", visible: true, enabled: true });
  }

  function onReady() {
    connection.trigger("requestTokens");
    connection.trigger("requestEndpoints");
    connection.trigger("requestInteraction");
    enableDoneButton();
  }

  function onInitActivity(data) {
    hasInitialized = true;
    if (data && typeof data === "object") payload = data;

    var args = extractInArgsMap(payload);
    var cfg = args.netcoreConfig || {};
    var mode = args.sendMode === "html" ? "html" : "template";

    messageState.sendMode = mode;
    messageState.messageName = args.messageName || "";

    setInputValue("activityName", payload.name || args.activityName || "Netcore Email");
    setInputValue(
      "activityDescription",
      (payload.metaData && payload.metaData.description) || args.activityDescription || ""
    );
    setInputValue("sendModeSelect", mode);
    setInputValue("templateId", cfg.template_id || args.templateId || "");
    setInputValue("templateVersion", cfg.template_version || 1);
    setInputValue(
      "htmlContent",
      (cfg.content && cfg.content[0] && cfg.content[0].value) || args.htmlContent || ""
    );
    setInputValue("fromEmail", (cfg.from && cfg.from.email) || args.fromEmail || "");
    setInputValue("fromName", (cfg.from && cfg.from.name) || "");
    var reply0 = Array.isArray(cfg.reply_to) ? cfg.reply_to[0] : null;
    setInputValue("replyToEmail", (reply0 && reply0.email) || "");
    setInputValue("replyToName", (reply0 && reply0.name) || "");
    setInputValue("subject", cfg.subject || args.subject || "");
    setInputValue("priorityFlag", cfg.priorityflag || 2);
    setInputValue("sendAt", cfg.send_at || "");
    setInputValue("newEmailName", args.messageName || "");
    setInputValue("newEmailDescription", args.activityDescription || "");
    setInputValue("tagsInput", Array.isArray(cfg.tags) ? cfg.tags.join(", ") : "");

    var tr = cfg.tracking_settings || {};
    setChecked("trackClick", tr.click_tracking ? tr.click_tracking.enable : true);
    setChecked("trackOpen", tr.open_tracking ? tr.open_tracking.enable : true);
    setChecked("trackSub", tr.subscription_tracking ? tr.subscription_tracking.enable : true);

    var ms = cfg.mail_settings || {};
    setChecked("mailHepf", ms.hepf ? ms.hepf.enable : true);
    var sto = ms.sto || {};
    setChecked("mailSto", sto.enable || false);
    setInputValue("stoEndTime", sto.end_time || "");
    setInputValue("stoCustomTime", sto.custom_time || "");

    syncModeUi();
    renderSelectedMessageCard();
    enableDoneButton();
  }

  function onClickedNext() {
    if (!messageState.messageName) {
      setErrorMessage("Pilih Template atau HTML lalu Save Message terlebih dahulu.", "summaryErrorMsg");
      showView("summary");
      enableDoneButton();
      return;
    }

    var err = validateForm();
    if (err) {
      setErrorMessage(err, "createErrorMsg");
      showView("create");
      enableDoneButton();
      return;
    }

    var mode = messageState.sendMode === "html" ? "html" : "template";
    var activityName = getInputValue("activityName") || "Netcore Email";
    var activityDescription = getInputValue("activityDescription");
    var netcoreDraft = buildNetcorePayloadDraft(mode);

    payload.name = activityName;
    payload.metaData = payload.metaData || {};
    payload.metaData.description = activityDescription;
    payload.metaData.isConfigured = true;

    payload.arguments = payload.arguments || {};
    payload.arguments.execute = payload.arguments.execute || {};

    var preservedArgs = Array.isArray(payload.arguments.execute.inArguments)
      ? payload.arguments.execute.inArguments.filter(function (item) {
          return (
            item &&
            typeof item === "object" &&
            !("netcoreConfig" in item) &&
            !("activityName" in item) &&
            !("sendMode" in item)
          );
        })
      : [];

    payload.arguments.execute.inArguments = preservedArgs.concat([
      {
        activityName: activityName,
        activityDescription: activityDescription,
        messageName: messageState.messageName,
        sendMode: mode,
        netcoreConfig: netcoreDraft,
        contactKey: "{{Contact.Key}}",
        recipientEmail: "{{Event.APIEvent.email}}",
        recipientName: "{{Event.APIEvent.firstName}}"
      }
    ]);

    connection.trigger("updateActivity", payload);
  }

  function startActivity() {
    bindUiEvents();
    syncModeUi();
    renderSelectedMessageCard();
    showView("summary");
    connection.trigger("ready");
    enableDoneButton();
    setTimeout(function () { if (!hasInitialized) onInitActivity(payload); }, 800);
  }

  connection.on("ready", onReady);
  connection.on("initActivity", onInitActivity);
  connection.on("clickedNext", onClickedNext);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startActivity);
  } else {
    startActivity();
  }
})();