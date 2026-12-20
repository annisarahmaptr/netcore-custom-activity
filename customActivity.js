(function () {
  "use strict";

  var connection = new Postmonger.Session();
  var payload = {};
  var hasInitialized = false;

  var sampleMessages = [
    {
      id: "msg-1",
      name: "amp_display_all_product",
      subtitle: "AMP-Testing Display All Product",
      location: "amp_testing_bima",
      type: "HTML Email",
      customerKey: "13511281-a689-4d...",
      scope: "LOCAL",
      sendMode: "html",
      templateId: "",
      subject: "Produk terbaru untuk {{firstName}}",
      fromEmail: "noreply@domainkamu.com",
      htmlContent: "<p>Halo {{firstName}}, cek produk terbaru kami.</p>"
    },
    {
      id: "msg-2",
      name: "Yuk, Sign Up Auto2000 Digiroom",
      subtitle: "Yuk, Sign Up Auto2000 Digiroom",
      location: "auto2000",
      type: "Template-Based Email",
      customerKey: "bdfad596-0877-41...",
      scope: "LOCAL",
      sendMode: "template",
      templateId: "tpl_auto2000_signup",
      subject: "Daftar di Auto2000 Digiroom sekarang",
      fromEmail: "info@auto2000.example.com",
      htmlContent: ""
    },
    {
      id: "msg-3",
      name: "Netcore Welcome Campaign",
      subtitle: "Email selamat datang via Netcore",
      location: "Netcore Templates",
      type: "HTML Email",
      customerKey: "nc-welcome-001",
      scope: "SHARED",
      sendMode: "html",
      templateId: "",
      subject: "Selamat datang, {{firstName}}!",
      fromEmail: "hello@netcore-mail.example.com",
      htmlContent: "<p>Selamat datang {{firstName}}!</p>"
    }
  ];

  var messageState = {
    sourceType: "", // "selected" | "created"
    sendMode: "html", // "html" | "template"
    creationOption: "HTML",
    messageId: "",
    messageName: "",
    customerKey: "",
    location: "Content Builder",
    type: ""
  };

  var currentScope = "LOCAL";
  var currentFolder = "All";
  var currentSearch = "";

  function getEl(id) {
    return document.getElementById(id);
  }

  function getInputValue(id) {
    var el = getEl(id);
    return el ? el.value.trim() : "";
  }

  function setInputValue(id, value) {
    var el = getEl(id);
    if (el) {
      el.value = value || "";
    }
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

  function syncSendModeFields(syncOptionSelect) {
    var modeEl = getEl("sendModeSelect");
    var optionEl = getEl("creationOptionSelect");
    var mode = modeEl && modeEl.value === "template" ? "template" : "html";
    var tplGroup = getEl("templateIdGroup");
    var htmlGroup = getEl("htmlContentGroup");

    messageState.sendMode = mode;

    if (syncOptionSelect && optionEl && optionEl.value !== "Existing Email") {
      optionEl.value = mode === "template" ? "Template" : "HTML";
    }

    if (tplGroup) {
      tplGroup.style.display = mode === "template" ? "block" : "none";
    }
    if (htmlGroup) {
      htmlGroup.style.display = mode === "template" ? "none" : "block";
    }
  }

  function showView(viewName) {
    var summaryView = getEl("summaryView");
    var selectView = getEl("selectMessageView");
    var createView = getEl("createMessageView");

    if (summaryView) {
      summaryView.classList.toggle("hidden", viewName !== "summary");
    }
    if (selectView) {
      selectView.classList.toggle("active", viewName === "select");
    }
    if (createView) {
      createView.classList.toggle("active", viewName === "create");
    }
    if (viewName === "create") {
      syncSendModeFields(false);
      setErrorMessage("", "createErrorMsg");
    }
    if (viewName === "summary") {
      renderSelectedMessageCard();
    }
  }

  function renderSelectedMessageCard() {
    var emptyEl = getEl("emptyMessageState");
    var cardEl = getEl("selectedMessageCard");
    var nameEl = getEl("selectedMessageName");
    var metaEl = getEl("selectedMessageMeta");

    var hasMessage = Boolean(messageState.messageName);
    if (emptyEl) {
      emptyEl.style.display = hasMessage ? "none" : "block";
    }
    if (cardEl) {
      cardEl.style.display = hasMessage ? "flex" : "none";
    }

    if (hasMessage && nameEl && metaEl) {
      nameEl.textContent = messageState.messageName;
      var parts = [
        "Send Mode: " + (messageState.sendMode || "html")
      ];
      var tplId = getInputValue("templateId");
      if (messageState.sendMode === "template" && tplId) {
        parts.push("Template ID: " + tplId);
      }
      if (messageState.sourceType) {
        parts.push("Source: " + messageState.sourceType);
      }
      if (messageState.location) {
        parts.push("Location: " + messageState.location);
      }
      if (messageState.customerKey) {
        parts.push("Key: " + messageState.customerKey);
      }
      metaEl.textContent = parts.join(" • ");
    }
  }

  function renderMessageTable() {
    var tbody = getEl("messageTableBody");
    if (!tbody) return;

    var filtered = sampleMessages.filter(function (item) {
      var matchScope = item.scope === currentScope;
      var matchFolder =
        currentFolder === "All" || item.location === currentFolder;
      var q = currentSearch.toLowerCase();
      var matchSearch =
        !q ||
        item.name.toLowerCase().indexOf(q) !== -1 ||
        item.location.toLowerCase().indexOf(q) !== -1 ||
        item.customerKey.toLowerCase().indexOf(q) !== -1;

      return matchScope && matchFolder && matchSearch;
    });

    if (!filtered.length) {
      tbody.innerHTML =
        '<tr><td colspan="4" class="msg-sub">Tidak ada message yang cocok.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(function (item) {
        return (
          "<tr>" +
          '<td><button type="button" class="msg-link" data-msg-id="' +
          item.id +
          '">' +
          item.name +
          '</button><div class="msg-sub">' +
          item.subtitle +
          "</div></td>" +
          "<td>" +
          item.location +
          "</td>" +
          "<td>" +
          item.type +
          "</td>" +
          "<td>" +
          item.customerKey +
          "</td>" +
          "</tr>"
        );
      })
      .join("");

    var links = tbody.querySelectorAll(".msg-link");
    links.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-msg-id");
        var chosen = sampleMessages.find(function (m) {
          return m.id === id;
        });
        if (!chosen) return;

        messageState.sourceType = "selected";
        messageState.sendMode = chosen.sendMode === "template" ? "template" : "html";
        messageState.creationOption = "Existing Email";
        messageState.messageId = chosen.id;
        messageState.messageName = chosen.name;
        messageState.customerKey = chosen.customerKey;
        messageState.location = chosen.location;
        messageState.type = chosen.type;

        setInputValue("sendModeSelect", messageState.sendMode);
        setInputValue("creationOptionSelect", "Existing Email");
        setInputValue("templateId", chosen.templateId || "");
        setInputValue("newEmailName", chosen.name);
        setInputValue("newEmailLocation", chosen.location);

        if (!getInputValue("subject")) {
          setInputValue("subject", chosen.subject);
        }
        if (!getInputValue("fromEmail")) {
          setInputValue("fromEmail", chosen.fromEmail);
        }
        if (messageState.sendMode === "html" && !getInputValue("htmlContent")) {
          setInputValue("htmlContent", chosen.htmlContent);
        }

        syncSendModeFields(false);
        setErrorMessage("", "summaryErrorMsg");
        renderSelectedMessageCard();
        showView("summary");
      });
    });
  }

  function bindUiEvents() {
    var btnSelect = getEl("btnOpenSelectMessage");
    var btnNew = getEl("btnOpenNewMessage");
    var btnChange = getEl("btnChangeMessage");
    var btnEditNew = getEl("btnEditNewMessage");

    var backFromSelect = getEl("backFromSelectBtn");
    var backFromCreate = getEl("backFromCreateBtn");
    var cancelCreate = getEl("cancelCreateEmailBtn");
    var saveCreate = getEl("saveCreateEmailBtn");

    var switchToCreate = getEl("switchToCreateLink");
    var switchToSelectFromCreate = getEl("switchToSelectFromCreateLink");

    var tabLocal = getEl("tabLocal");
    var tabShared = getEl("tabShared");
    var searchInput = getEl("messageSearchInput");
    var sendModeSelect = getEl("sendModeSelect");
    var creationOptionSelect = getEl("creationOptionSelect");

    if (sendModeSelect) {
      sendModeSelect.addEventListener("change", function () {
        syncSendModeFields(true);
        setErrorMessage("", "createErrorMsg");
      });
    }

    if (creationOptionSelect) {
      creationOptionSelect.addEventListener("change", function () {
        var opt = creationOptionSelect.value;
        if (opt === "Template") {
          setInputValue("sendModeSelect", "template");
          syncSendModeFields(false);
        } else if (opt === "HTML" || opt === "Text Only") {
          setInputValue("sendModeSelect", "html");
          syncSendModeFields(false);
        }
      });
    }

    if (btnSelect) {
      btnSelect.addEventListener("click", function () {
        renderMessageTable();
        showView("select");
      });
    }
    if (btnChange) {
      btnChange.addEventListener("click", function () {
        renderMessageTable();
        showView("select");
      });
    }
    if (btnNew) {
      btnNew.addEventListener("click", function () {
        showView("create");
      });
    }
    if (btnEditNew) {
      btnEditNew.addEventListener("click", function () {
        showView("create");
      });
    }

    if (backFromSelect) {
      backFromSelect.addEventListener("click", function () {
        showView("summary");
      });
    }
    if (backFromCreate) {
      backFromCreate.addEventListener("click", function () {
        showView("summary");
      });
    }
    if (cancelCreate) {
      cancelCreate.addEventListener("click", function () {
        showView("summary");
      });
    }

    if (switchToCreate) {
      switchToCreate.addEventListener("click", function () {
        showView("create");
      });
    }
    if (switchToSelectFromCreate) {
      switchToSelectFromCreate.addEventListener("click", function () {
        renderMessageTable();
        showView("select");
      });
    }

    if (tabLocal && tabShared) {
      tabLocal.addEventListener("click", function () {
        currentScope = "LOCAL";
        tabLocal.classList.add("active");
        tabShared.classList.remove("active");
        renderMessageTable();
      });
      tabShared.addEventListener("click", function () {
        currentScope = "SHARED";
        tabShared.classList.add("active");
        tabLocal.classList.remove("active");
        renderMessageTable();
      });
    }

    var folders = document.querySelectorAll("#folderList .folder-item");
    folders.forEach(function (folderEl) {
      folderEl.addEventListener("click", function () {
        folders.forEach(function (f) {
          f.classList.remove("active");
        });
        folderEl.classList.add("active");
        currentFolder = folderEl.getAttribute("data-folder") || "All";
        renderMessageTable();
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        currentSearch = searchInput.value || "";
        renderMessageTable();
      });
    }

    if (saveCreate) {
      saveCreate.addEventListener("click", function () {
        var modeEl = getEl("sendModeSelect");
        var sendMode = modeEl && modeEl.value === "template" ? "template" : "html";
        var templateId = getInputValue("templateId");

        if (sendMode === "template" && !templateId) {
          setErrorMessage("Template ID wajib diisi saat Send Mode = Template.", "createErrorMsg");
          return;
        }

        var optionEl = getEl("creationOptionSelect");
        var creationOption = optionEl ? optionEl.value : (sendMode === "template" ? "Template" : "HTML");
        var emailName =
          getInputValue("newEmailName") ||
          getInputValue("activityName") ||
          "New Netcore Email";
        var emailDesc = getInputValue("newEmailDescription");
        var locationVal = getInputValue("newEmailLocation") || "Content Builder";

        messageState.sourceType = "created";
        messageState.sendMode = sendMode;
        messageState.creationOption = creationOption;
        messageState.messageId = messageState.messageId && messageState.sourceType === "created"
          ? messageState.messageId
          : "custom-" + Date.now();
        messageState.messageName = emailName;
        messageState.customerKey = "";
        messageState.location = locationVal;
        messageState.type = creationOption;

        if (!getInputValue("activityName") && getInputValue("newEmailName")) {
          setInputValue("activityName", emailName);
        }
        if (emailDesc && !getInputValue("activityDescription")) {
          setInputValue("activityDescription", emailDesc);
        }

        setErrorMessage("", "createErrorMsg");
        setErrorMessage("", "summaryErrorMsg");
        renderSelectedMessageCard();
        showView("summary");
      });
    }
  }

  function extractInArgsMap(activityPayload) {
    var map = {};
    var executeObj =
      activityPayload &&
      activityPayload.arguments &&
      activityPayload.arguments.execute;
    var list = (executeObj && executeObj.inArguments) || [];

    if (Array.isArray(list)) {
      list.forEach(function (item) {
        if (item && typeof item === "object") {
          Object.keys(item).forEach(function (key) {
            map[key] = item[key];
          });
        }
      });
    }
    return map;
  }

  function enableDoneButton() {
    connection.trigger("updateButton", {
      button: "next",
      text: "done",
      visible: true,
      enabled: true
    });
  }

  function onReady() {
    connection.trigger("requestTokens");
    connection.trigger("requestEndpoints");
    connection.trigger("requestInteraction");
    enableDoneButton();
  }

  function onInitActivity(data) {
    hasInitialized = true;

    if (data && typeof data === "object") {
      payload = data;
    }

    payload.metaData = payload.metaData || {};
    payload.arguments = payload.arguments || {};
    payload.arguments.execute = payload.arguments.execute || {};
    payload.arguments.execute.inArguments =
      payload.arguments.execute.inArguments || [];

    var argsMap = extractInArgsMap(payload);

    var nameVal = payload.name || argsMap.activityName || "Netcore Email";
    var descVal =
      payload.metaData.description || argsMap.activityDescription || "";
    var loadedMode = argsMap.sendMode === "template" ? "template" : "html";

    setInputValue("activityName", nameVal);
    setInputValue("activityDescription", descVal);
    setInputValue("sendModeSelect", loadedMode);
    setInputValue("templateId", argsMap.templateId || "");
    setInputValue("fromEmail", argsMap.fromEmail || "");
    setInputValue("subject", argsMap.subject || "");
    setInputValue("htmlContent", argsMap.htmlContent || "");

    syncSendModeFields(false);

    if (argsMap.messageName) {
      messageState.sourceType = argsMap.messageSourceType || "selected";
      messageState.sendMode = loadedMode;
      messageState.creationOption = argsMap.creationOption || (loadedMode === "template" ? "Template" : "HTML");
      messageState.messageId = argsMap.messageId || "";
      messageState.messageName = argsMap.messageName;
      messageState.customerKey = argsMap.customerKey || "";
      messageState.location = argsMap.messageLocation || "Content Builder";
      messageState.type = argsMap.messageType || "";

      setInputValue("newEmailName", argsMap.messageName);
      setInputValue("newEmailLocation", argsMap.messageLocation || "Content Builder");
      if (argsMap.creationOption) {
        setInputValue("creationOptionSelect", argsMap.creationOption);
      }
      renderSelectedMessageCard();
    }

    enableDoneButton();
  }

  function onRequestedInteraction(interaction) {
    if (interaction && Array.isArray(interaction.activities) && !hasInitialized) {
      var activityId = payload && payload.id;
      var matched = activityId
        ? interaction.activities.find(function (act) {
            return act.id === activityId || act.key === activityId;
          })
        : null;
      if (matched) {
        onInitActivity(matched);
      }
    }
  }

  function onClickedNext() {
    var activityName = getInputValue("activityName") || "Netcore Email";
    var activityDescription = getInputValue("activityDescription");
    var fromEmail = getInputValue("fromEmail");
    var subject = getInputValue("subject");
    var modeEl = getEl("sendModeSelect");
    var sendMode =
      modeEl && (modeEl.value === "template" || modeEl.value === "html")
        ? modeEl.value
        : (messageState.sendMode === "template" ? "template" : "html");
    var templateId = getInputValue("templateId");
    var htmlContent = sendMode === "html" ? getInputValue("htmlContent") : "";
    var optionEl = getEl("creationOptionSelect");
    var creationOption =
      (optionEl && optionEl.value) ||
      messageState.creationOption ||
      (sendMode === "template" ? "Template" : "HTML");

    if (!messageState.messageName) {
      setErrorMessage("Pilih atau buat Message terlebih dahulu sebelum menyimpan activity.", "summaryErrorMsg");
      showView("summary");
      enableDoneButton();
      return;
    }

    if (sendMode === "template" && !templateId) {
      setErrorMessage("Template ID wajib diisi saat Send Mode = Template.", "createErrorMsg");
      showView("create");
      enableDoneButton();
      return;
    }

    payload.name = activityName;
    payload.metaData = payload.metaData || {};
    payload.metaData.description = activityDescription;
    payload.metaData.isConfigured = true;

    payload.arguments = payload.arguments || {};
    payload.arguments.execute = payload.arguments.execute || {};

    var existingInArgs = Array.isArray(payload.arguments.execute.inArguments)
      ? payload.arguments.execute.inArguments.filter(function (item) {
          return item && typeof item === "object" && !item.activityName && !item.sendMode;
        })
      : [];

    payload.arguments.execute.inArguments = existingInArgs.concat([
      {
        activityName: activityName,
        activityDescription: activityDescription,
        sendMode: sendMode,
        templateId: templateId,
        fromEmail: fromEmail,
        subject: subject,
        htmlContent: htmlContent,
        messageSourceType: messageState.sourceType,
        creationOption: creationOption,
        messageId: messageState.messageId,
        messageName: messageState.messageName,
        customerKey: messageState.customerKey,
        messageLocation: messageState.location,
        messageType: messageState.type,
        contactKey: "{{Contact.Key}}",
        recipientEmail: "{{Event.APIEvent.email}}",
        firstName: "{{Event.APIEvent.firstName}}",
        tags: ["sfmc-journey", "netcore-custom-activity"]
      }
    ]);

    connection.trigger("updateActivity", payload);
  }

  function startActivity() {
    bindUiEvents();
    syncSendModeFields(false);
    renderSelectedMessageCard();
    showView("summary");

    connection.trigger("ready");
    enableDoneButton();

    setTimeout(function () {
      if (!hasInitialized) {
        onInitActivity(payload);
      }
    }, 800);
  }

  connection.on("ready", onReady);
  connection.on("initActivity", onInitActivity);
  connection.on("requestedInteraction", onRequestedInteraction);
  connection.on("clickedNext", onClickedNext);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startActivity);
  } else {
    startActivity();
  }
})();
