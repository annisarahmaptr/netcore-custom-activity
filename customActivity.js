(function (factory) {
  if (typeof define === 'function' && define.amd) {
    define(['postmonger'], factory);
  } else {
    factory(window.Postmonger);
  }
})(function (Postmonger) {
  'use strict';

  if (!Postmonger || !Postmonger.Session) {
    console.error('Postmonger tidak ter-load. Cek path postmonger.js');
    return;
  }

  const connection = new Postmonger.Session();
  let payload = {};
  let eventDefinitionKey = '';

  const byId = (id) => document.getElementById(id);
  const setVal = (id, val) => {
    const el = byId(id);
    if (el) el.value = val ?? '';
  };
  const setChk = (id, val) => {
    const el = byId(id);
    if (el) el.checked = Boolean(val);
  };

  function toggleStoFields() {
    const stoEl = byId('mailSto');
    const box = byId('stoFields');
    if (box) box.classList.toggle('active', Boolean(stoEl?.checked));
  }

  function openEditor(mode) {
    setVal('sendModeSelect', mode === 'html' ? 'html' : 'template');
    const title = byId('createViewTitle');
    if (title) title.textContent = mode === 'html' ? 'Configure HTML' : 'Configure Template';
    byId('summaryView')?.classList.add('hidden');
    byId('createMessageView')?.classList.add('active');
    toggleStoFields();
  }

  function closeEditor() {
    byId('createMessageView')?.classList.remove('active');
    byId('summaryView')?.classList.remove('hidden');
  }

  function updateSummaryCard() {
    const name = byId('newEmailName')?.value?.trim() || byId('activityName')?.value?.trim();
    const mode = byId('sendModeSelect')?.value || 'template';
    const subject = byId('subject')?.value?.trim() || '-';
    const fromEmail = byId('fromEmail')?.value?.trim() || '-';
    const emptyEl = byId('emptyMessageState');
    const cardEl = byId('selectedMessageCard');

    if (!name && !byId('templateId')?.value && !byId('htmlContent')?.value) {
      if (emptyEl) emptyEl.style.display = '';
      if (cardEl) cardEl.style.display = 'none';
      return;
    }

    if (emptyEl) emptyEl.style.display = 'none';
    if (cardEl) cardEl.style.display = 'flex';
    const titleEl = byId('selectedMessageName');
    const metaEl = byId('selectedMessageMeta');
    if (titleEl) titleEl.textContent = name || 'Netcore Message';
    if (metaEl) metaEl.textContent = `Mode: ${mode.toUpperCase()} • From: ${fromEmail} • Subject: ${subject}`;
  }

  function bindUiEvents() {
    byId('btnChooseTemplate')?.addEventListener('click', () => openEditor('template'));
    byId('btnChooseHtml')?.addEventListener('click', () => openEditor('html'));
    byId('btnEditTemplate')?.addEventListener('click', () => openEditor('template'));
    byId('btnEditHtml')?.addEventListener('click', () => openEditor('html'));
    byId('backFromCreateBtn')?.addEventListener('click', closeEditor);
    byId('cancelCreateEmailBtn')?.addEventListener('click', closeEditor);
    byId('mailSto')?.addEventListener('change', toggleStoFields);

    byId('saveCreateEmailBtn')?.addEventListener('click', () => {
      updateSummaryCard();
      closeEditor();
    });
  }

  function bindPostmongerEvents() {
    connection.on('initActivity', function (data) {
      try {
        if (data) payload = data;
        const inArgs = payload?.arguments?.execute?.inArguments || [];
        const merged = inArgs.reduce((acc, item) => ({ ...acc, ...(item || {}) }), {});

        setVal('activityName', payload?.name || 'Netcore Email');
        setVal('activityDescription', merged.description || 'Kirim email via Netcore');
        setVal('sendModeSelect', merged.sendMode || 'template');
        setVal('contentType', merged.contentType || 'html');
        setVal('templateId', merged.templateId || '');
        setVal('templateVersion', merged.version || '1');
        setVal('htmlContent', merged.htmlContent || '');
        setVal('fromEmail', merged.fromEmail || '');
        setVal('fromName', merged.fromName || '');
        setVal('replyToEmail', merged.replyToEmail || '');
        setVal('replyToName', merged.replyToName || '');
        setVal('subject', merged.subject || '');
        setVal('priorityFlag', merged.priorityFlag || '2');
        setVal('sendAt', merged.sendAt || '');
        setChk('trackClick', merged.click ?? true);
        setChk('trackOpen', merged.open ?? true);
        setChk('trackSub', merged.subscription ?? true);
        setChk('mailHepf', merged.hepf ?? true);
        setChk('mailSto', merged.sto ?? false);
        setChk('mailAmplets', merged.amplets ?? false);
        setVal('stoAction', merged.stoAction || 'end_time');
        setVal('stoEndTime', merged.stoEndTime || '');
        setVal('stoCustomTime', merged.stoCustomTime || '');
        setVal('newEmailName', merged.messageName || '');
        setVal('tagsInput', merged.tags || '');
        setVal('newEmailDescription', merged.description || '');
        setVal('cc', merged.cc || '');
        setVal('bcc', merged.bcc || '');
        setVal('personalizationBcc', merged.personalizationBcc || '');
        setVal('personalizationTags', merged.personalizationTags || '');
        setVal('tokenTo', merged.tokenTo || '');
        setVal('tokenCc', merged.tokenCc || '');
        setVal('tokenBcc', merged.tokenBcc || '');
        setVal(
          'headersJson',
          typeof merged.headers === 'string'
            ? merged.headers
            : JSON.stringify(merged.headers || {})
        );
        setVal(
          'attributesJson',
          typeof merged.attributes === 'string'
            ? merged.attributes
            : JSON.stringify(merged.attributes || {})
        );
        setVal(
          'dynamicTemplateAttributesJson',
          typeof merged.dynamicTemplateAttributes === 'string'
            ? merged.dynamicTemplateAttributes
            : JSON.stringify(merged.dynamicTemplateAttributes || {})
        );
        setVal(
          'attachmentsJson',
          typeof merged.attachments === 'string'
            ? merged.attachments
            : JSON.stringify(merged.attachments || [])
        );

        toggleStoFields();
        updateSummaryCard();
      } catch (err) {
        console.error('initActivity error:', err);
      }
    });

    connection.on('requestedInteraction', function (interaction) {
      const triggers = interaction?.triggers || [];
      if (triggers[0]?.metaData?.eventDefinitionKey) {
        eventDefinitionKey = triggers[0].metaData.eventDefinitionKey;
      }
    });

    connection.on('clickedNext', function () {
      const prefix = eventDefinitionKey
        ? `{{Event.${eventDefinitionKey}.`
        : '{{Event.DEAudience-xxxx.';

      payload.name = byId('activityName')?.value?.trim() || 'Netcore Email';
      payload.metaData = { ...(payload.metaData || {}), isConfigured: true };
      payload.arguments = payload.arguments || {};
      payload.arguments.execute = payload.arguments.execute || {};

      const sendMode = byId('sendModeSelect')?.value || 'template';
      payload.arguments.execute.inArguments = [
        { email: `${prefix}EmailAddress}}` },
        { recipientName: `${prefix}FirstName}}` },
        {
          description: byId('activityDescription')?.value?.trim() || '',
          sendMode,
          contentType: byId('contentType')?.value === 'amp' ? 'amp' : 'html',
          templateId: byId('templateId')?.value?.trim() || '',
          version: byId('templateVersion')?.value?.trim() || '1',
          htmlContent: byId('htmlContent')?.value || '',
          fromEmail: byId('fromEmail')?.value?.trim() || '',
          fromName: byId('fromName')?.value?.trim() || '',
          replyToEmail: byId('replyToEmail')?.value?.trim() || '',
          replyToName: byId('replyToName')?.value?.trim() || '',
          subject: byId('subject')?.value?.trim() || '',
          priorityFlag: byId('priorityFlag')?.value || '2',
          sendAt: byId('sendAt')?.value?.trim() || '',
          click: Boolean(byId('trackClick')?.checked),
          open: Boolean(byId('trackOpen')?.checked),
          subscription: Boolean(byId('trackSub')?.checked),
          hepf: Boolean(byId('mailHepf')?.checked),
          sto: Boolean(byId('mailSto')?.checked),
          amplets: Boolean(byId('mailAmplets')?.checked),
          stoAction: byId('stoAction')?.value || 'end_time',
          stoEndTime: byId('stoEndTime')?.value?.trim() || '',
          stoCustomTime: byId('stoCustomTime')?.value?.trim() || '',
          messageName: byId('newEmailName')?.value?.trim() || '',
          tags: byId('tagsInput')?.value?.trim() || '',
          cc: byId('cc')?.value?.trim() || '',
          bcc: byId('bcc')?.value?.trim() || '',
          personalizationBcc: byId('personalizationBcc')?.value?.trim() || '',
          personalizationTags: byId('personalizationTags')?.value?.trim() || '',
          tokenTo: byId('tokenTo')?.value?.trim() || '',
          tokenCc: byId('tokenCc')?.value?.trim() || '',
          tokenBcc: byId('tokenBcc')?.value?.trim() || '',
          headers: byId('headersJson')?.value?.trim() || '{}',
          attributes: byId('attributesJson')?.value?.trim() || '{}',
          dynamicTemplateAttributes:
            byId('dynamicTemplateAttributesJson')?.value?.trim() || '{}',
          attachments: byId('attachmentsJson')?.value?.trim() || '[]',
        },
      ];

      connection.trigger('updateActivity', payload);
    });
  }

  function start() {
    bindUiEvents();
    bindPostmongerEvents();
    connection.trigger('ready');
    connection.trigger('requestInteraction');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
});