// A stand-in for Brevo on this computer: keeps the emails the server function would send.
// Used by e2e/message.spec.ts; `node e2e/fake-brevo.mts <file>` also writes them to a file, for the demo.
import { createServer, type Server } from 'node:http';
import { appendFileSync } from 'node:fs';

export interface Mail { headers: Record<string, string | string[] | undefined>; body: { sender: { email: string }; to: { email: string }[]; replyTo: { email: string; name: string }; subject: string; textContent: string } }

export function fakeBrevo(port = 54329, file?: string): Promise<{ mails: Mail[]; server: Server }> {
  const mails: Mail[] = [];
  const server = createServer((req, res) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      const mail = { headers: req.headers, body: JSON.parse(data || '{}') };
      mails.push(mail);
      if (file) appendFileSync(file, `Subject: ${mail.body.subject}\nTo: ${mail.body.to?.[0]?.email}\nReply-To: ${mail.body.replyTo?.name} <${mail.body.replyTo?.email}>\n\n${mail.body.textContent}\n\n=====\n\n`);
      res.writeHead(201, { 'Content-Type': 'application/json' }).end('{"messageId":"fake"}');
    });
  });
  return new Promise((ok) => server.listen(port, '0.0.0.0', () => ok({ mails, server })));
}

if (process.argv[1]?.endsWith('fake-brevo.mts')) fakeBrevo(54329, process.argv[2]).then(() => console.log('fake Brevo on 54329'));
