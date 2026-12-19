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
      subject: "Daftar di Auto2000 Digiroom sekarang",
      fromEmail: "info@auto2000.example.com",
      htmlContent: "<p>Halo {{firstName}}, yuk daftar sekarang.</p>"
    },
    {
      id: "msg-3",
      name: "Netcore Welcome Campaign",
      subtitle: "Email selamat datang via Netcore",
      location: "Netcore Templates",
      type: "HTML Email",
      customerKey: "nc-welcome-001",
      scope: "SHARED",
      subject: "Selamat datang, {{firstName}}!",
      fromEmail: "hello@netcore-mail.example.com",
      htmlContent: "<p>Selamat datang {{firstName}}!</p>"
    }
  ];

  var messageState = {
    sourceType: "", // "selected" | "created"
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
      var parts = [];
      if (messageState.sourceType) {
        parts.push("Mode: " + messageState.sourceType);
      }
      if (messageState.creationOption) {
        parts.push("Option: " + messageState.creationOption);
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
        messageState.creationOption = "Existing Email";
        messageState.messageId = chosen.id;
        messageState.messageName = chosen.name;
        messageState.customerKey = chosen.customerKey;
        messageState.location = chosen.location;
        messageState.type = chosen.type;

        if (!getInputValue("subject")) {
          setInputValue("subject", chosen.subject);
        }
        if (!getInputValue("fromEmail")) {
          setInputValue("fromEmail", chosen.fromEmail);
        }
        if (!getInputValue("htmlContent")) {
          setInputValue("htmlContent", chosen.htmlContent);
        }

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
    var switchToSelect = getEl("switchToSelectLink");

    var tabLocal = getEl("tabLocal");
    var tabShared = getEl("tabShared");
    var searchInput = getEl("messageSearchInput");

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
    if (switchToSelect) {
      switchToSelect.addEventListener("click", function () {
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
        var optionEl = getEl("creationOptionSelect");
        var creationOption = optionEl ? optionEl.value : "HTML";
        var emailName =
          getInputValue("newEmailName") ||
          getInputValue("activityName") ||
          "New Netcore Email";
        var emailDesc = getInputValue("newEmailDescription");
        var locationVal = getInputValue("newEmailLocation") || "Content Builder";

        messageState.sourceType = "created";
        messageState.creationOption = creationOption;
        messageState.messageId = "custom-" + Date.now();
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

    setInputValue("activityName", nameVal);
    setInputValue("activityDescription", descVal);
    setInputValue("fromEmail", argsMap.fromEmail || "");
    setInputValue("subject", argsMap.subject || "");
    setInputValue("htmlContent", argsMap.htmlContent || "");

    if (argsMap.messageName) {
      messageState.sourceType = argsMap.messageSourceType || "selected";
      messageState.creationOption = argsMap.creationOption || "HTML";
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

  function onClickedNext() {
    var activityName = getInputValue("activityName") || "Netcore Email";
    var activityDescription = getInputValue("activityDescription");
    var fromEmail = getInputValue("fromEmail");
    var subject = getInputValue("subject");
    var htmlContent = getInputValue("htmlContent");
    var optionEl = getEl("creationOptionSelect");
    var creationOption =
      messageState.creationOption || (optionEl ? optionEl.value : "HTML");

    payload.name = activityName;
    payload.metaData = payload.metaData || {};
    payload.metaData.description = activityDescription;
    payload.metaData.isConfigured = true;

    payload.arguments = payload.arguments || {};
    payload.arguments.execute = payload.arguments.execute || {};
    payload.arguments.execute.inArguments = [
    {
    activityName: activityName,
    activityDescription: activityDescription,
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
    // Field tambahan untuk mapping Send Mail API V6
    recipientEmail: "{{Event.APIEvent.email}}",
    firstName: "{{Event.APIEvent.firstName}}",
    tags: ["sfmc-journey", "netcore-poc"]
   }
   ];

    connection.trigger("updateActivity", payload);
  }

  function startActivity() {
    bindUiEvents();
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
  connection.on("clickedNext", onClickedNext);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startActivity);
  } else {
    startActivity();
  }
})();