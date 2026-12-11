(function () {
  "use strict";

  var connection = new Postmonger.Session();
  var payload = {};
  var hasInitialized = false;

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

    var nameVal =
      payload.name || argsMap.activityName || "Netcore Email";
    var descVal =
      payload.metaData.description || argsMap.activityDescription || "";

    setInputValue("activityName", nameVal);
    setInputValue("activityDescription", descVal);
    setInputValue("fromEmail", argsMap.fromEmail || "");
    setInputValue("subject", argsMap.subject || "");
    setInputValue("htmlContent", argsMap.htmlContent || "");

    enableDoneButton();
  }

  function onClickedNext() {
    var activityName = getInputValue("activityName") || "Netcore Email";
    var activityDescription = getInputValue("activityDescription");
    var fromEmail = getInputValue("fromEmail");
    var subject = getInputValue("subject");
    var htmlContent = getInputValue("htmlContent");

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
        htmlContent: htmlContent
      }
    ];

    connection.trigger("updateActivity", payload);
  }

  function startActivity() {
    connection.trigger("ready");
    enableDoneButton();

    // Fallback jika Journey Builder tidak mengirim initActivity pada activity baru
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