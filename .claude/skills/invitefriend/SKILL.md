---
name: invitefriend
description: Invite someone to GetStrong by email. Adds them to the live invitation list and emails them the invitation. Usage - /invitefriend friend@example.com
argument-hint: <email>
disable-model-invocation: true
---

# Invite a friend to GetStrong

The user typed: `$ARGUMENTS`

Typing this command with an email is the user's go-ahead to add that email to the live invitation list and to email them the invitation. It covers nothing else on the live database.

1. Take the email from the arguments. If there is none, ask for it. If there are several, do the steps for each. If it looks mistyped (for example `gmial.com`), ask before going on.
2. From the `training-program` folder, run, with the email in single quotes:
   `node .claude/skills/invitefriend/invite.mjs 'friend@example.com'`
   It adds the email, checks that it's there, and emails the invitation through the server function `send-invite` (Brevo, from the address in the `MESSAGE_FROM` secret, signed with the founder's name; replies go back to that address). If sending fails, it copies the message and opens an email draft instead.
3. Tell the user what the last lines say, in plain words:
   - `INVITED`: on the list. `ALREADY INVITED`: was on it already. `ALREADY JOINED`: they have an account, so they only need the link.
   - `EMAIL SENT from …`: the invitation is on its way, from that address.
   - `EMAIL NOT SENT: …`: say why. The email draft is open and the message is copied instead (it can be pasted into WhatsApp), and **the user has to send it**. With several friends the clipboard only holds the last one: point to the drafts for the others.
   - `YOUR NAME`: if it looks like an email name rather than a person's name, suggest changing it in Profile first, because that is the name they will see on the friend request.
4. Remind them that the login code can land in spam.

If the script fails, show its error and stop. Don't write to the database another way. Never put an invited email in a file, a commit, or any service other than the GetStrong database: this repository is public.

To only look someone up, add `--check`: it changes nothing and opens nothing.
