define(['postmonger'], function (Postmonger) {
  'use strict';

  const connection = new Postmonger.Session();
  let payload = {};
  let eventDefinitionKey = '';

  const DEFAULTS = {
    activityName: 'Netcore Email',
    description: 'Kirim email via Netcore',
    sendMode: 'template',
    contentType: 'html',
    templateId: '',
    version: '1',
    htmlContent: '',
    fromEmail: '',
    fromName: '',
    replyToEmail: '',
    replyToName: '',
    subject: '',
    priorityFlag: '2',
    sendAt: '',
    click: true,
    open: true,
    subscription: true,
    hepf: true,
    sto: false,
    stoAction: 'end_time',
    stoEndTime: '',
    stoCustomTime: '',
    amplets: false,
    messageName: '',
    tags: '',
    cc: '',
    bcc: '',
    attributesJson: '{}',
    dynamicTemplateAttributesJson: '{}',
    attachmentsJson: '[]',
  };

  function getFormValues() {
    return {
      activityName: document.getElementById('activityName')?.value.trim() || DEFAULTS.activityName,
      description: document.getElementById('description')?.value.trim() || '',
      sendMode: document.getElementById('sendMode')?.value || 'template',
      contentType: document.getElementById('contentType')?.value || 'html',
      templateId: document.getElementById('templateId')?.value.trim() || '',
      version: document.getElementById('version')?.value.trim() || '1',
      htmlContent: document.getElementById('htmlContent')?.value || '',
      fromEmail: document.getElementById('fromEmail')?.value.trim() || '',
      fromName: document.getElementById('fromName')?.value.trim() || '',
      replyToEmail: document.getElementById('replyToEmail')?.value.trim() || '',
      replyToName: document.getElementById('replyToName')?.value.trim() || '',
      subject: document.getElementById('subject')?.value.trim() || '',
      priorityFlag: document.getElementById('priorityFlag')?.value || '2',
      sendAt: document.getElementById('sendAt')?.value.trim() || '',
      click: Boolean(document.getElementById('trackClick')?.checked),
      open: Boolean(document.getElementById('trackOpen')?.checked),
      subscription: Boolean(document.getElementById('trackSubscription')?.checked),
      hepf: Boolean(document.getElementById('mailHepf')?.checked),
      sto: Boolean(document.getElementById('mailSto')?.checked),
      stoAction: document.getElementById('stoAction')?.value || 'end_time',
      stoEndTime: document.getElementById('stoEndTime')?.value.trim() || '',
      stoCustomTime: document.getElementById('stoCustomTime')?.value.trim() || '',
      amplets: Boolean(document.getElementById('mailAmplets')?.checked),
      messageName: document.getElementById('messageName')?.value.trim() || '',
      tags: document.getElementById('tags')?.value.trim() || '',
      cc: document.getElementById('cc')?.value.trim() || '',
      bcc: document.getElementById('bcc')?.value.trim() || '',
      attributesJson: document.getElementById('attributesJson')?.value.trim() || '{}',
      dynamicTemplateAttributesJson:
        document.getElementById('dynamicTemplateAttributesJson')?.value.trim() || '{}',
      attachmentsJson: document.getElementById('attachmentsJson')?.value.trim() || '[]',
    };
  }

  function setFormValues(cfg = {}) {
    const v = { ...DEFAULTS, ...cfg };
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };
    const setChk = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(val);
    };

    setVal('activityName', v.activityName);
    setVal('description', v.description);
    setVal('sendMode', v.sendMode);
    setVal('contentType', v.contentType);
    setVal('templateId', v.templateId);
    setVal('version', v.version);
    setVal('htmlContent', v.htmlContent);
    setVal('fromEmail', v.fromEmail);
    setVal('fromName', v.fromName);
    setVal('replyToEmail', v.replyToEmail);
    setVal('replyToName', v.replyToName);
    setVal('subject', v.subject);
    setVal('priorityFlag', v.priorityFlag);
    setVal('sendAt', v.sendAt);
    setChk('trackClick', v.click);
    setChk('trackOpen', v.open);
    setChk('trackSubscription', v.subscription);
    setChk('mailHepf', v.hepf);
    setChk('mailSto', v.sto);
    setVal('stoAction', v.stoAction);
    setVal('stoEndTime', v.stoEndTime);
    setVal('stoCustomTime', v.stoCustomTime);
    setChk('mailAmplets', v.amplets);
    setVal('messageName', v.messageName);
    setVal('tags', v.tags);
    setVal('cc', v.cc);
    setVal('bcc', v.bcc);
    setVal('attributesJson', v.attributesJson);
    setVal('dynamicTemplateAttributesJson', v.dynamicTemplateAttributesJson);
    setVal('attachmentsJson', v.attachmentsJson);
  }

  function save() {
    const v = getFormValues();
    const prefix = eventDefinitionKey ? `{{Event.${eventDefinitionKey}.` : '{{Event.DEAudience-xxxx.';

    payload.name = v.activityName;
    payload.metaData = payload.metaData || {};
    payload.metaData.isConfigured = true;

    payload.arguments = payload.arguments || {};
    payload.arguments.execute = payload.arguments.execute || {};
    payload.arguments.execute.inArguments = [
      { email: `${prefix}EmailAddress}}` },
      { recipientName: `${prefix}FirstName}}` },
      {
        sendMode: v.sendMode,
        contentType: v.contentType,
        templateId: v.templateId,
        version: v.version,
        htmlContent: v.htmlContent,
        fromEmail: v.fromEmail,
        fromName: v.fromName,
        replyToEmail: v.replyToEmail,
        replyToName: v.replyToName,
        subject: v.subject,
        priorityFlag: v.priorityFlag,
        sendAt: v.sendAt,
        click: v.click,
        open: v.open,
        subscription: v.subscription,
        hepf: v.hepf,
        sto: v.sto,
        stoAction: v.stoAction,
        stoEndTime: v.stoEndTime,
        stoCustomTime: v.stoCustomTime,
        amplets: v.amplets,
        messageName: v.messageName,
        description: v.description,
        tags: v.tags,
        cc: v.cc,
        bcc: v.bcc,
        attributes: v.attributesJson,
        dynamicTemplateAttributes: v.dynamicTemplateAttributesJson,
        attachments: v.attachmentsJson,
      },
    ];

    connection.trigger('updateActivity', payload);
  }

  connection.on('initActivity', function (data) {
    if (data) payload = data;

    const executeArgs = payload?.arguments?.execute?.inArguments || [];
    const merged = executeArgs.reduce((acc, item) => ({ ...acc, ...(item || {}) }), {});

    setFormValues({
      activityName: payload?.name || DEFAULTS.activityName,
      description: merged.description ?? DEFAULTS.description,
      sendMode: merged.sendMode ?? DEFAULTS.sendMode,
      contentType: merged.contentType ?? DEFAULTS.contentType,
      templateId: merged.templateId ?? DEFAULTS.templateId,
      version: merged.version ?? DEFAULTS.version,
      htmlContent: merged.htmlContent ?? DEFAULTS.htmlContent,
      fromEmail: merged.fromEmail ?? DEFAULTS.fromEmail,
      fromName: merged.fromName ?? DEFAULTS.fromName,
      replyToEmail: merged.replyToEmail ?? DEFAULTS.replyToEmail,
      replyToName: merged.replyToName ?? DEFAULTS.replyToName,
      subject: merged.subject ?? DEFAULTS.subject,
      priorityFlag: merged.priorityFlag ?? DEFAULTS.priorityFlag,
      sendAt: merged.sendAt ?? DEFAULTS.sendAt,
      click: merged.click ?? DEFAULTS.click,
      open: merged.open ?? DEFAULTS.open,
      subscription: merged.subscription ?? DEFAULTS.subscription,
      hepf: merged.hepf ?? DEFAULTS.hepf,
      sto: merged.sto ?? DEFAULTS.sto,
      stoAction: merged.stoAction ?? DEFAULTS.stoAction,
      stoEndTime: merged.stoEndTime ?? DEFAULTS.stoEndTime,
      stoCustomTime: merged.stoCustomTime ?? DEFAULTS.stoCustomTime,
      amplets: merged.amplets ?? DEFAULTS.amplets,
      messageName: merged.messageName ?? DEFAULTS.messageName,
      tags: merged.tags ?? DEFAULTS.tags,
      cc: merged.cc ?? DEFAULTS.cc,
      bcc: merged.bcc ?? DEFAULTS.bcc,
      attributesJson:
        typeof merged.attributes === 'string'
          ? merged.attributes
          : JSON.stringify(merged.attributes || {}),
      dynamicTemplateAttributesJson:
        typeof merged.dynamicTemplateAttributes === 'string'
          ? merged.dynamicTemplateAttributes
          : JSON.stringify(merged.dynamicTemplateAttributes || {}),
      attachmentsJson:
        typeof merged.attachments === 'string'
          ? merged.attachments
          : JSON.stringify(merged.attachments || []),
    });
  });

  connection.on('requestedInteraction', function (interaction) {
    const events = interaction?.triggers || [];
    if (events[0]?.metaData?.eventDefinitionKey) {
      eventDefinitionKey = events[0].metaData.eventDefinitionKey;
    }
  });

  connection.on('clickedNext', function () {
    save();
  });

  connection.ready();
  connection.trigger('requestInteraction');
});