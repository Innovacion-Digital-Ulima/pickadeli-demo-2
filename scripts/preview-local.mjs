import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';

const project = new URL('../', import.meta.url);
const { default: worker } = await import(new URL('dist/server/index.js', project));
const db = new DatabaseSync(':memory:');
const migrations = new URL('drizzle/', project);

for (const filename of readdirSync(migrations).filter(name => name.endsWith('.sql')).sort()) {
  db.exec(readFileSync(new URL(filename, migrations), 'utf8'));
}

const env = {
  DB: {
    prepare(statement) {
      const prepared = db.prepare(statement);
      const withArgs = args => ({
        first: async () => prepared.get(...args),
        run: async () => ({ meta: prepared.run(...args) })
      });
      return { ...withArgs([]), bind: (...args) => withArgs(args) };
    }
  }
};

const server = createServer(async (input, output) => {
  try {
    const pieces = [];
    for await (const chunk of input) pieces.push(chunk);
    const body = pieces.length ? Buffer.concat(pieces) : undefined;
    const request = new Request('http://' + input.headers.host + input.url, {
      method: input.method, headers: input.headers, body
    });
    const response = await worker.fetch(request, env);
    output.writeHead(response.status, Object.fromEntries(response.headers));
    output.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    output.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    output.end('Error de la previsualización local.');
  }
});

const port = Number(process.env.PICKADELI_DEMO_PORT ?? 4173);
server.listen(port, '127.0.0.1', () => {
  console.log('Pickadeli en http://127.0.0.1:' + server.address().port);
});
