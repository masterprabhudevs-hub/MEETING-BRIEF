# Meeting Briefer

A Google Apps Script that posts the action items from the previous weekly meeting
to a Slack channel 30 minutes before the next meeting.

- **Meeting:** Da Team Meeting, Wednesdays 3:00 pm IST
- **Slack channel:** org-tp-cio-india-apac-recruiting-team
- **Owner:** <name / team, to be filled in>
- **Runs in:** the owner's Google Workspace account (Google Apps Script)

## What it does

1. A daily trigger (about 7:00 am IST) looks for the meeting on the owner's Google Calendar.
2. If the meeting is today, it schedules a one-time trigger 30 minutes before the start.
3. At that time it finds the newest Google Meet transcript Doc for the meeting in Drive.
4. It sends the transcript text to the Anthropic (Claude) API and asks for a list of action items.
5. It posts the result to Slack through an Incoming Webhook. An optional email copy is off by default.

## Data flow

Google Calendar -> Apps Script -> Google Drive / Docs (transcript) -> Anthropic API -> Apps Script -> Slack channel

## Permissions

**Slack:** the app uses Incoming Webhooks only (bot scope `incoming-webhook`). It can post to one
channel and cannot read messages, channels or users. See `slack-app-manifest.json`.

**Google (Apps Script):** consent is requested for read access to Calendar, Drive and Docs,
permission to create triggers, permission to make external requests, and, only if `RECIPIENTS`
is set, permission to send email. The exact list appears on the consent screen the first time
the script runs.

**Anthropic API:** transcript text is sent to `https://api.anthropic.com/v1/messages`.

## Secrets

`ANTHROPIC_API_KEY` and `SLACK_WEBHOOK_URL` are stored in Apps Script **Script properties**.
They are not in the code or in this repository. Rotate both if they are ever exposed.

## Data handling notes for reviewers

- Transcripts of recruiting meetings may mention candidates. The prompt tells the model to
  leave out contact details, salary figures and other personal information and to refer to
  candidates by first name or role only. This is a prompt instruction, not a technical control.
- Transcript text leaves Google and is processed by the Anthropic API. Confirm this is covered
  by your company's approved vendor and data-processing terms before use.
- Anyone in the Slack channel can read the posted summaries.
- The script stores no transcript text. Execution logs record errors only.

## Setup

1. Create a project at script.google.com and paste in `Code.gs`. Set the manifest to match `appsscript.json`.
2. Create a Slack app (see `slack-app-manifest.json`), turn on Incoming Webhooks, and add a webhook for the channel.
3. Add `ANTHROPIC_API_KEY` and `SLACK_WEBHOOK_URL` under Project Settings > Script properties.
4. Run `setup` once and approve permissions.
5. Run `sendBriefing` by hand to test.

## Files

| File | Purpose |
|------|---------|
| `Code.gs` | All script logic |
| `appsscript.json` | Apps Script manifest (time zone, runtime) |
| `slack-app-manifest.json` | Slack app configuration for review |
