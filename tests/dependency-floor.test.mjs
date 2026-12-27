// Regression guard for #19: fails if a lockfile change reintroduces a
// version below the patched floor for a previously alerted package, or if
// the scoped tar override stops loading under @vercel/nft.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const floors = {
	vite: '8.3.7',
	'@sveltejs/kit': '3.1.1',
	'@sveltejs/adapter-vercel': '7.0.2',
	tar: '8.0.2',
	'cross-spawn': '7.1.1',
	glob: '14.0.6',
	minimatch: '11.0.8',
	'postcss-selector-parser': '7.1.8'
};

const cmp = (a, b) => {
	const [x, y] = [a, b].map((v) => v.split('-')[0].split('.').map(Number));
	for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
	return 0;
};

function installedVersions(name) {
	const out = execFileSync('pnpm', ['why', name, '--json'], { encoding: 'utf8' });
	const seen = new Set();
	// pnpm why --json has emitted both a dependency tree keyed by name and a
	// flat list of { name, version } entries; accept either shape.
	const walk = (node) => {
		if (!node || typeof node !== 'object') return;
		if (node.name === name && typeof node.version === 'string') seen.add(node.version);
		for (const [k, v] of Object.entries(node)) {
			if (k === name && v && typeof v.version === 'string') seen.add(v.version);
			if (v && typeof v === 'object') walk(v);
		}
	};
	walk(JSON.parse(out));
	return [...seen];
}

for (const [name, floor] of Object.entries(floors)) {
	test(`${name} >= ${floor} everywhere in the tree`, () => {
		const versions = installedVersions(name);
		assert.ok(versions.length > 0, `${name} not found in dependency tree`);
		for (const v of versions) {
			assert.ok(cmp(v, floor) >= 0, `${name}@${v} is below patched ${floor}`);
		}
	});
}

test('tar override resolves and loads from @mapbox/node-pre-gyp', async () => {
	// pnpm is strict: walk adapter-vercel -> @vercel/nft -> node-pre-gyp -> tar
	// through the virtual store, where a package's deps are its siblings.
	const depDir = (from, name, dep) =>
		realpathSync(join(from, ...name.split('/').map(() => '..'), dep));
	let name = '@sveltejs/adapter-vercel';
	let dir = realpathSync(join('node_modules', name));
	for (const dep of ['@vercel/nft', '@mapbox/node-pre-gyp', 'tar']) {
		dir = depDir(dir, name, dep);
		name = dep;
	}
	const tarPkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
	assert.ok(cmp(tarPkg.version, floors.tar) >= 0, `node-pre-gyp loads tar@${tarPkg.version}`);
	const tar = await import(
		pathToFileURL(createRequire(join(dir, 'package.json')).resolve('tar')).href
	);
	assert.equal(typeof (tar.extract ?? tar.default?.extract), 'function');
});
