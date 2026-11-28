import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const version = process.argv[2];
assert.match(version || '', /^v\d+\.\d+(?:\.\d+)?$/, 'Pass the release tag, for example v1.2');
const repository = 'dubcatalt2-lab/standalone-exports';
const cdn = 'https://cdn.jsdelivr.net/gh/' + repository + '@' + version;
const downloads = 'https://github.com/' + repository + '/releases/download/' + version;
const output = new URL('./', import.meta.url);
const file = name => new URL(name, output);
const literal = text => JSON.stringify(text).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
mkdirSync(file('bundles/'), { recursive: true });

for (const name of ['Zenith', 'n7x']) {
  const html = readFileSync(file(name + '.html'), 'utf8').replaceAll('\r\n', '\n');
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  const style = html.match(/<style>([\s\S]+?)<\/style>/)[1];
  const icon = html.match(/<link id="([^"]+)" rel="icon" href="(data:[^"]+)">/);
  const body = html.match(/<body(?: class="([^"]*)")?>([\s\S]*)<\/body>/);
  const scripts = [...body[2].matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1, 'Expected exactly one application entry script');
  const markup = body[2].slice(0, scripts[0].index);
  const notices = html.slice(html.indexOf(scripts[0][0]) + scripts[0][0].length)
    .replace(/<\/?(?:body|html)>/g, '').replace(/<!--|-->/g, '').replaceAll('*/', '* /').trim();
  let entry = scripts[0][1];
  if (name === 'Zenith') {
    const original = 'href:location.href.split("#")[0],download:"Zenith.html"';
    assert.ok(entry.includes(original), 'Check the standalone download control');
    entry = entry.replace(original, 'href:' + literal(downloads + '/Zenith.html') + ',download:"Zenith.html"');
  }
  const bundle = [
    '/*! ' + notices + ' */', '(() => {', '"use strict";',
    'const style = document.createElement("style");',
    'style.textContent = ' + literal(style) + ';', 'document.head.append(style);',
    'const favicon = document.createElement("link");', 'favicon.rel = "icon";',
    'favicon.id = ' + literal(icon[1]) + ';', 'favicon.href = ' + literal(icon[2]) + ';',
    'document.head.append(favicon);', 'document.body.className = ' + literal(body[1] || '') + ';',
    'const layout = document.createElement("template");',
    'layout.innerHTML = ' + literal(markup) + ';', 'document.body.replaceChildren(layout.content);',
    '{', entry, '}', '})();', ''
  ].join('\n');
  const script = name + '.js';
  writeFileSync(file('bundles/' + script), bundle);
  const sri = 'sha384-' + createHash('sha384').update(bundle).digest('base64');
  const page = [
    '<!doctype html>', '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="color-scheme" content="dark"><title>' + title + '</title>',
    '<script defer crossorigin="anonymous" integrity="' + sri + '" src="' + cdn + '/bundles/' + script + '"></script>',
    '</head><body><p>Opening ' + title + '…</p><p><a href="' + downloads + '/' + name + '.html">Download the standalone HTML</a></p></body></html>', ''
  ].join('\n');
  const directory = 'docs/' + name.toLowerCase() + '/';
  mkdirSync(file(directory), { recursive: true });
  writeFileSync(file(directory + 'index.html'), page);
}

