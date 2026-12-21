define(['postmonger'], function (Postmonger) {
  'use strict';

  const connection = new Postmonger.Session();
  let payload = {};
  let eventDefinitionKey = '';

  function safeSetVal(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = val ?? '';
  }

  function safeSetChk(id, val) {
    const el = document.getElementById(id);
    if (el) el.checked = Boolean(val);
  }

  function bindEvents() {
    connection.on('initActivity', function (data) {
      try {
        if (data) payload = data;
        const executeArgs = payload?.arguments?.execute?.inArguments || [];
        const merged = executeArgs.reduce((acc, item) => ({ ...acc, ...(item || {}) }), {});

        safeSetVal('activityName', payload?.name || 'Netcore Email');
        safeSetVal('description', merged.description || 'Kirim email via Netcore');
        safeSetVal('sendMode', merged.sendMode || 'template');
        safeSetVal('contentType', merged.contentType || 'html');
        safeSetVal('templateId', merged.templateId || '');
        safeSetVal('version', merged.version || '1');
        safeSetVal('htmlContent', merged.htmlContent || '');
        safeSetVal('fromEmail', merged.fromEmail || '');
        safeSetVal('fromName', merged.fromName || '');
        safeSetVal('replyToEmail', merged.replyToEmail || '');
        safeSetVal('replyToName', merged.replyToName || '');
        safeSetVal('subject', merged.subject || '');
        safeSetVal('priorityFlag', merged.priorityFlag || '2');
        safeSetVal('sendAt', merged.sendAt || '');
        safeSetChk('trackClick', merged.click ?? true);
        safeSetChk('trackOpen', merged.open ?? true);
        safeSetChk('trackSubscription', merged.subscription ?? true);
        safeSetChk('mailHepf', merged.hepf ?? true);
        safeSetChk('mailSto', merged.sto ?? false);
        safeSetVal('stoAction', merged.stoAction || 'end_time');
        safeSetVal('stoEndTime', merged.stoEndTime || '');
        safeSetVal('stoCustomTime', merged.stoCustomTime || '');
        safeSetChk('mailAmplets', merged.amplets ?? false);
        safeSetVal('messageName', merged.messageName || '');
        safeSetVal('tags', merged.tags || '');
        safeSetVal('cc', merged.cc || '');
        safeSetVal('bcc', merged.bcc || '');
      } catch (err) {
        console.error('initActivity error:', err);
      }
    });

    connection.on('requestedInteraction', function (interaction) {
      const events = interaction?.triggers || [];
      if (events[0]?.metaData?.eventDefinitionKey) {
        eventDefinitionKey = events[0].metaData.eventDefinitionKey;
      }
    });

    connection.on('clickedNext', function () {
      const prefix = eventDefinitionKey
        ? `{{Event.${eventDefinitionKey}.`
        : '{{Event.DEAudience-xxxx.';

      payload.name = document.getElementById('activityName')?.value?.trim() || 'Netcore Email';
      payload.metaData = { ...(payload.metaData || {}), isConfigured: true };
      payload.arguments = payload.arguments || {};
      payload.arguments.execute = payload.arguments.execute || {};
      payload.arguments.execute.inArguments = [
        { email: `${prefix}EmailAddress}}` },
        { recipientName: `${prefix}FirstName}}` },
        {
          description: document.getElementById('description')?.value?.trim() || '',
          sendMode: document.getElementById('sendMode')?.value || 'template',
          contentType: document.getElementById('contentType')?.value || 'html',
          templateId: document.getElementById('templateId')?.value?.trim() || '',
          version: document.getElementById('version')?.value?.trim() || '1',
          htmlContent: document.getElementById('htmlContent')?.value || '',
          fromEmail: document.getElementById('fromEmail')?.value?.trim() || '',
          fromName: document.getElementById('fromName')?.value?.trim() || '',
          replyToEmail: document.getElementById('replyToEmail')?.value?.trim() || '',
          replyToName: document.getElementById('replyToName')?.value?.trim() || '',
          subject: document.getElementById('subject')?.value?.trim() || '',
          priorityFlag: document.getElementById('priorityFlag')?.value || '2',
          sendAt: document.getElementById('sendAt')?.value?.trim() || '',
          click: Boolean(document.getElementById('trackClick')?.checked),
          open: Boolean(document.getElementById('trackOpen')?.checked),
          subscription: Boolean(document.getElementById('trackSubscription')?.checked),
          hepf: Boolean(document.getElementById('mailHepf')?.checked),
          sto: Boolean(document.getElementById('mailSto')?.checked),
          stoAction: document.getElementById('stoAction')?.value || 'end_time',
          stoEndTime: document.getElementById('stoEndTime')?.value?.trim() || '',
          stoCustomTime: document.getElementById('stoCustomTime')?.value?.trim() || '',
          amplets: Boolean(document.getElementById('mailAmplets')?.checked),
          messageName: document.getElementById('messageName')?.value?.trim() || '',
          tags: document.getElementById('tags')?.value?.trim() || '',
          cc: document.getElementById('cc')?.value?.trim() || '',
          bcc: document.getElementById('bcc')?.value?.trim() || '',
        },
      ];

      connection.trigger('updateActivity', payload);
    });
  }

  function start() {
    bindEvents();
    connection.trigger('ready');
    connection.trigger('requestInteraction');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
});