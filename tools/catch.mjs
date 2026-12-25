// Takes pictures from the page while recording: node tools/catch.mjs <folder>, then import /tools/record.js in the page.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const dir = path.resolve(process.argv[2]); fs.mkdirSync(dir, { recursive: true });
http.createServer((q, s) => { const name = path.basename(q.url); if (q.method !== 'POST' || !/^[\w-]+\.png$/.test(name)) return s.writeHead(204).end(); const b = []; q.on('data', d => b.push(d)).on('end', () => { fs.writeFileSync(path.join(dir, name), Buffer.concat(b)); s.writeHead(204).end(); }); }).listen(9474, '127.0.0.1');
