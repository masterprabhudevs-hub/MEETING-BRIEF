// Meeting Briefer
// Posts last week's action items to Slack 30 minutes before the weekly meeting.

// ===== SETTINGS =====
const CONFIG = {
  MEETING_TITLE: 'Da Team Meeting',        // exactly as it appears in Google Calendar
  LEAD_MINUTES: 30,                       // how long before the meeting to send
  RECIPIENTS: '',                         // optional: also email a copy (comma-separated)
  MODEL: 'claude-sonnet-5-5'
};

// Run this once. It creates the daily morning check.
function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('scheduleTodaysBriefing')
    .timeBased().everyDays(1).atHour(7).create();
}

// Runs every morning. If the meeting is today, schedule the send.
function scheduleTodaysBriefing() {
  const now = new Date();
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 0);

  const event = CalendarApp.getDefaultCalendar()
    .getEvents(now, endOfDay, { search: CONFIG.MEETING_TITLE })
    .find(e => e.getTitle().indexOf(CONFIG.MEETING_TITLE) !== -1);
  if (!event) return;

  const runAt = new Date(event.getStartTime().getTime() - CONFIG.LEAD_MINUTES * 60000);
  if (runAt <= now) return;

  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'sendBriefing')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendBriefing').timeBased().at(runAt).create();
}

// Reads the newest transcript, extracts actions, sends them.
function sendBriefing() {
  const transcript = getLatestTranscript_();
  if (!transcript) {
    notify_('No transcript found', 'Could not find a transcript for "' + CONFIG.MEETING_TITLE + '" in Drive.');
    return;
  }
  const actions = extractActions_(transcript.text);
  const body = 'Actions from last week (' + transcript.name + '):\n\n' + actions +
               '\n\nSource: ' + transcript.url;
  notify_('Actions from last week\'s ' + CONFIG.MEETING_TITLE, body);
}

function getLatestTranscript_() {
  const title = CONFIG.MEETING_TITLE.replace(/'/g, "\\'");
  const files = DriveApp.searchFiles(
    "title contains '" + title + "' and mimeType = 'application/vnd.google-apps.document' and trashed = false"
  );
  let latest = null;
  while (files.hasNext()) {
    const f = files.next();
    if (!/transcript/i.test(f.getName())) continue;
    if (!latest || f.getDateCreated() > latest.getDateCreated()) latest = f;
  }
  if (!latest) return null;
  return {
    name: latest.getName(),
    url: latest.getUrl(),
    text: DocumentApp.openById(latest.getId()).getBody().getText()
  };
}

function extractActions_(transcriptText) {
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  const prompt =
    'Below is a meeting transcript. Write a Slack message. List every action item on its own line in the form:\n' +
    '• *Owner*: task (deadline if mentioned)\n' +
    'Use "Unassigned" when no owner was named and "No date given" when there is no deadline. ' +
    'Do not include candidate contact details, salary figures, or other personal information; refer to candidates by first name or role only. ' +
    'Then add a short *Open decisions* list. Use Slack formatting only: single asterisks for bold, no # headings, no tables. Do not invent items.\n\nTRANSCRIPT:\n' + transcriptText;

  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({
      model: CONFIG.MODEL,
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }]
    }),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('Claude API error: ' + res.getContentText());
  }
  return JSON.parse(res.getContentText()).content[0].text;
}

function notify_(subject, body) {
  const webhook = PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK_URL');
  if (webhook) {
    const res = UrlFetchApp.fetch(webhook, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ text: '*' + subject + '*\n\n' + body }),
      muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) {
      throw new Error('Slack error: ' + res.getContentText());
    }
  }
  if (CONFIG.RECIPIENTS) {
    MailApp.sendEmail(CONFIG.RECIPIENTS, subject, body);
  }
}
