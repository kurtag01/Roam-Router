'use strict';
'require view';
'require uci';
'require rpc';
'require ui';
'require fs';
'require roam.common as rc';

/* Security: threat and country blocking with banIP (glue: /usr/libexec/roam/banip),
   ad and tracker blocking with adblock (glue: /usr/libexec/roam/adblock) and the
   tripwire (/usr/libexec/roam/tripwire). Everything else: Advanced › banIP / Adblock. */

const HELPER = '/usr/libexec/roam/banip';
const ADB = '/usr/libexec/roam/adblock';
const TRIP = '/usr/libexec/roam/tripwire';
/* HaGeZi lists (adblock feed "hagezi"; uci adb_hag_feed holds paths below the feed URL,
   see /etc/adblock/adblock.categories): Multi PRO, or PRO++ plus threat intelligence,
   pop-up ads and the native trackers of Amazon, Samsung, Roku and LG TVs. */
const H = (n) => 'wildcard/' + n + '-onlydomains.txt';
const ADB_STANDARD = [ H('pro') ];
const ADB_STRICT = [ H('pro.plus'), H('tif.medium'), H('popupads'), H('native.amazon'), H('native.samsung'), H('native.roku'), H('native.lgwebos') ];
const callUciCommit = rpc.declare({ object: 'uci', method: 'commit', params: [ 'config' ] });

/* uci.save() reloads the config, and LuCI then counts the staged changes for its
   "Unsaved Changes" bar. They are committed straight after, so count again (else the
   bar stays, and opening it says there is nothing to apply). */
function refreshChanges() { return L.resolveDefault(ui.changes.init(), null); }
const callHostHints = rpc.declare({ object: 'luci-rpc', method: 'getHostHints', expect: { '': {} } });

const STANDARD = [ 'spamhaus', 'feodo', 'hagezi', 'threatview' ];
const STRICT = STANDARD.concat([ 'threat', 'webclient', 'etcompromised', 'cinsscore', 'ipsum', 'debl', 'greensnow' ]);
const LIST_NAMES = {
	spamhaus: 'Spamhaus DROP', feodo: 'Feodo Tracker (botnets)', hagezi: 'HaGeZi threats', threatview: 'ThreatView',
	threat: 'Emerging Threats', webclient: 'malware servers', etcompromised: 'compromised hosts', cinsscore: 'CINS Score',
	ipsum: 'IPsum', debl: 'blocklist.de', greensnow: 'GreenSnow', country: 'country block', blocklist: 'your blocklist'
};

function feeds() { return L.toArray(uci.get('banip', 'global', 'ban_feed')); }
function same(a, b) { return a.length == b.length && a.every((x) => b.indexOf(x) >= 0); }
function threatFeeds() { return feeds().filter((f) => f != 'country'); }
function level() {
	const t = threatFeeds();
	return same(t, STANDARD) ? 'standard' : same(t, STRICT) ? 'strict' : 'custom';
}

function adbLevel() {
	const f = L.toArray(uci.get('adblock', 'global', 'adb_feed')), h = L.toArray(uci.get('adblock', 'global', 'adb_hag_feed'));
	if (!same(f, [ 'hagezi' ])) return 'custom';
	return same(h, ADB_STANDARD) ? 'standard' : same(h, ADB_STRICT) ? 'strict' : 'custom';
}
function json(r) { try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return {}; } }
function seg(opts, cur, onPick) {
	const node = E('div', { 'class': 'roam-seg' }), btns = {};
	const pick = (k) => { for (const x in btns) btns[x].classList.toggle('active', x == k); onPick(k); };
	opts.forEach((o) => { btns[o[0]] = E('button', { 'type': 'button', 'click': () => pick(o[0]) }, [ o[1] ]); node.appendChild(btns[o[0]]); });
	pick(cur);
	return node;
}
function sw(label, checked) {
	const input = E('input', { 'type': 'checkbox', 'role': 'switch', 'checked': checked ? '' : null });
	return { input: input, node: E('label', { 'class': 'roam-switch' }, [ input, E('span', { 'class': 'roam-switch-track', 'aria-hidden': 'true' }), E('span', {}, [ label ]) ]) };
}

function parseLines(r) {
	return String((r && r.stdout) || '').split('\n').filter((l) => l).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter((x) => x);
}

return view.extend({
	load() {
		return Promise.all([
			uci.load('banip').catch(() => null),
			uci.load('adblock').catch(() => null),
			uci.load('roam').catch(() => null),
			L.resolveDefault(fs.exec(HELPER, [ 'status' ]), {}),
			L.resolveDefault(fs.read('/etc/banip/banip.countries'), ''),
			L.resolveDefault(fs.exec(HELPER, [ 'recent' ]), {}),
			L.resolveDefault(callHostHints(), {}),
			L.resolveDefault(fs.exec(ADB, [ 'status' ]), {}),
			L.resolveDefault(fs.exec(ADB, [ 'allowlist' ]), {}),
			L.resolveDefault(fs.exec(TRIP, [ 'status' ]), {}),
			L.resolveDefault(fs.exec(TRIP, [ 'recent' ]), {})
		]);
	},

	statusOf(r) {
		try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return {}; }
	},

	save() {
		const on = this.sw.checked;
		const lv = this.level;
		let list = lv == 'standard' ? STANDARD.slice() : lv == 'strict' ? STRICT.slice() : threatFeeds();
		if (this.countries.length) list.push('country');
		uci.set('banip', 'global', 'ban_enabled', on ? '1' : '0');
		uci.set('banip', 'global', 'ban_feed', list);
		if (this.countries.length) uci.set('banip', 'global', 'ban_country', this.countries.slice());
		else uci.unset('banip', 'global', 'ban_country');
		const inout = L.toArray(uci.get('banip', 'global', 'ban_feedinout'));
		if (inout.indexOf('country') < 0) uci.set('banip', 'global', 'ban_feedinout', inout.concat([ 'country' ]));
		return uci.save().then(() => callUciCommit('banip')).then(refreshChanges).then(() => fs.exec(HELPER, [ 'apply' ])).then((r) => {
			if (r.code != 0) throw new Error(r.stderr || 'banIP could not be started');
			rc.note(on ? 'Saved. The block lists are being downloaded; this takes a few seconds.' : 'Threat blocking is off.', 'info');
			return this.poll(on ? 12 : 1);
		}).catch((e) => rc.note('Saving failed: ' + ((e && e.message) || e), 'danger'));
	},

	/* Refresh the status card until banIP reports a final state. */
	poll(tries) {
		return fs.exec(HELPER, [ 'status' ]).then((r) => {
			const st = this.statusOf(r);
			this.statusBox.replaceChildren(this.statusBody(st));
			this.setPill(st);
			if (tries > 1 && st.state != 'active' && st.state != 'off' && st.state != 'error')
				return new Promise((res) => window.setTimeout(res, 2500)).then(() => this.poll(tries - 1));
		});
	},

	setPill(st) {
		const p = this.pill;
		if (!p) return;
		const m = { active: [ 'Protecting', 'ok' ], off: [ 'Off', '' ], error: [ 'Problem', 'bad' ] }[st.state] || [ 'Starting', 'warn' ];
		p.textContent = m[0]; p.className = 'roam-pill ' + m[1];
	},

	statusBody(st) {
		if (st.state == 'off') return E('p', { 'class': 'roam-muted roam-small' }, [ 'Off: devices can reach any address.' ]);
		if (st.state == 'error') return E('p', { 'class': 'roam-small roam-drop-err' }, [ 'banIP stopped with an error. Click Save to start it again, or see Advanced › banIP › Log.' ]);
		if (st.state != 'active') return E('p', { 'class': 'roam-muted roam-small spinning' }, [ 'Downloading the block lists…' ]);
		const n = (x) => (+x || 0).toLocaleString();
		return rc.kv([
			[ 'Blocked addresses', n(st.addresses) ],
			[ 'Lists updated', st.updated || null ],
			[ 'Blocked since start', n(st.blocked_out) + ' outgoing · ' + n(st.blocked_in) + ' incoming' ]
		]);
	},

	threatCard(st) {
		this.level = level();
		this.sw = E('input', { 'type': 'checkbox', 'role': 'switch', 'checked': uci.get('banip', 'global', 'ban_enabled') == '1' ? '' : null });
		const desc = E('p', { 'class': 'roam-muted roam-small' });
		const seg = E('div', { 'class': 'roam-seg' });
		const opts = [ [ 'standard', 'Standard' ], [ 'strict', 'Strict' ] ].concat(this.level == 'custom' ? [ [ 'custom', 'Custom' ] ] : []);
		const btns = {};
		const refresh = () => {
			for (const k in btns) btns[k].classList.toggle('active', k == this.level);
			desc.textContent = {
				standard: 'Blocks botnet command servers, hijacked networks and known malware hosts (Spamhaus DROP, Feodo Tracker, HaGeZi, ThreatView). Very few false alarms. Recommended.',
				strict: 'Standard plus lists of attacking and suspicious hosts (Emerging Threats, CINS, IPsum, blocklist.de, GreenSnow and more). Blocks more, but a rarely used website may occasionally be caught.',
				custom: 'Lists chosen under Advanced › banIP. Choose Standard or Strict to go back to Roam\'s selection.'
			}[this.level];
		};
		opts.forEach((o) => { btns[o[0]] = E('button', { 'type': 'button', 'click': () => { this.level = o[0]; refresh(); } }, [ o[1] ]); seg.appendChild(btns[o[0]]); });
		refresh();
		this.statusBox = E('div', {}, [ this.statusBody(st) ]);
		const card = rc.card({ icon: 'shield', title: 'Threat blocking', pill: '…', body: [
			E('p', { 'class': 'roam-muted', 'style': 'margin-top:0' }, [ 'Stops every device on your Wi-Fi from connecting to known botnet, malware and attacker addresses, even when the VPN is on. The lists update daily.' ]),
			E('label', { 'class': 'roam-switch' }, [ this.sw, E('span', { 'class': 'roam-switch-track', 'aria-hidden': 'true' }), E('span', {}, [ 'Block known threats' ]) ]),
			E('div', { 'class': 'roam-field-label', 'style': 'margin-top:12px' }, [ 'Protection level' ]), seg, desc,
			this.statusBox
		], actions: [
			E('button', { 'class': 'btn cbi-button-action', 'click': ui.createHandlerFn(this, 'save') }, [ 'Save' ]),
			E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, () => fs.exec(HELPER, [ 'refresh' ]).then(() => { rc.note('Updating the block lists…', 'info'); return this.poll(12); })) }, [ 'Update lists now' ]),
			E('a', { 'class': 'btn cbi-button', 'href': L.url('admin/services/banip') }, [ 'Advanced' ])
		] });
		this.pill = card.querySelector('.roam-pill');
		this.setPill(st);
		return card;
	},

	countryCard(text) {
		const all = String(text || '').split('\n').map((l) => l.split('\t')).filter((c) => c.length >= 3 && /^[a-z]{2}$/.test(c[0]))
			.map((c) => ({ code: c[0], name: c[2] })).sort((a, b) => a.name.localeCompare(b.name));
		const nameOf = (code) => (all.filter((c) => c.code == code)[0] || { name: code.toUpperCase() }).name;
		this.countries = L.toArray(uci.get('banip', 'global', 'ban_country'));
		const chips = E('div', { 'style': 'display:flex;flex-wrap:wrap;gap:6px;margin:10px 0' });
		const sel = E('select', { 'aria-label': 'Add a country' });
		const draw = () => {
			chips.replaceChildren(...(this.countries.length ? this.countries.map((c) => E('span', { 'class': 'roam-pill', 'style': 'display:inline-flex;align-items:center;gap:6px' }, [
				nameOf(c), E('button', { 'type': 'button', 'title': 'Remove', 'aria-label': 'Remove ' + nameOf(c), 'style': 'border:0;background:none;cursor:pointer;padding:0;font-size:15px;line-height:1;color:inherit',
					'click': () => { this.countries = this.countries.filter((x) => x != c); draw(); } }, [ '×' ]) ]))
				: [ E('span', { 'class': 'roam-muted roam-small' }, [ 'No countries blocked.' ]) ]));
			sel.replaceChildren(E('option', { 'value': '' }, [ 'Add a country…' ]),
				...all.filter((c) => this.countries.indexOf(c.code) < 0).map((c) => E('option', { 'value': c.code }, [ c.name ])));
		};
		sel.addEventListener('change', () => { if (sel.value) { this.countries.push(sel.value); draw(); } });
		draw();
		return rc.card({ icon: 'globe', title: 'Country blocking', pill: this.countries.length ? this.countries.length + ' blocked' : 'None', pillClass: this.countries.length ? 'ok' : '', body: [
			E('p', { 'class': 'roam-muted', 'style': 'margin-top:0' }, [ 'Blocks all connections to and from the chosen countries. Uses the threat-blocking switch above.' ]),
			chips, sel,
			E('p', { 'class': 'roam-muted roam-small', 'style': 'margin-top:10px' }, [ 'Don\'t block the country you are in, your home network\'s country or your VPN server\'s. Large websites use servers in many countries, so some may stop working.' ])
		], actions: [ E('button', { 'class': 'btn cbi-button-action', 'click': ui.createHandlerFn(this, 'save') }, [ 'Save' ]) ] });
	},

	recentCard(rows, hints) {
		const who = (r) => {
			const h = (r.mac && hints[r.mac.toUpperCase()]) || Object.keys(hints).map((k) => hints[k]).filter((x) => L.toArray(x.ipaddrs).indexOf(r.src) >= 0)[0];
			return (h && h.name) || r.src;
		};
		const list = E('ul', { 'class': 'roam-list' }, rows.length ? rows.slice(0, 15).map((r) => E('li', {}, [
			E('div', { 'class': 'grow' }, [
				E('strong', {}, [ who(r) + ' → ' + r.dst + (r.port ? ':' + r.port : '') ]),
				E('span', { 'class': 'roam-small roam-muted' }, [ r.time + ' · ' + (LIST_NAMES[r.list.replace(/\.v[46](MAC)?$/, '')] || r.list) ])
			]),
			E('button', { 'class': 'btn cbi-button', 'title': 'Never block ' + r.dst, 'click': ui.createHandlerFn(this, () => {
				if (!confirm('Allow ' + r.dst + '? Only do this if you are sure it is safe (for example a website you trust stopped working).')) return;
				return fs.exec(HELPER, [ 'allow', r.dst ]).then((x) => rc.note(x.code == 0 ? r.dst + ' is allowed now.' : (x.stderr || 'Failed.'), x.code == 0 ? 'info' : 'danger'));
			}) }, [ 'Allow' ])
		])) : [ E('li', { 'class': 'roam-muted' }, [ 'Nothing blocked yet.' ]) ]);
		return rc.card({ icon: 'clock', title: 'Recently blocked', body: [
			E('p', { 'class': 'roam-muted roam-small', 'style': 'margin-top:0' }, [ 'Connections from your devices that were stopped. Turn on "Blocked threats" under Notifications to hear about them on your phone.' ]),
			list
		], actions: [ E('a', { 'class': 'btn cbi-button', 'href': L.url('admin/roam/notify') }, [ 'Notifications' ]) ] });
	},

	render(data) {
		/* data: 0 banip uci, 1 adblock uci, 2 roam uci, 3 banIP status, 4 countries, 5 banIP recent,
		   6 host hints, 7 adblock status, 8 allowlist, 9 tripwire status, 10 tripwire recent */
		const hasBan = !!uci.get('banip', 'global'), hasAdb = !!uci.get('adblock', 'global');
		const st = this.statusOf(data[3]);
		const cards = [];
		if (hasAdb) cards.push(this.adbCard(json(data[7])), this.allowCard(String((data[8] && data[8].stdout) || '').split('\n').filter((l) => l)));
		if (hasBan) cards.push(this.threatCard(st), this.countryCard(data[4]));
		cards.push(this.tripCard(json(data[9]), parseLines(data[10])));
		if (hasBan) cards.push(this.recentCard(parseLines(data[5]), data[6] || {}));
		const node = E('div', {}, [
			E('p', { 'class': 'roam-intro' }, [ 'Protection for the devices on your network.' ]),
			E('div', { 'class': 'roam-grid' }, cards)
		]);
		if (hasBan && st.state && st.state != 'active' && st.state != 'off' && st.state != 'error') this.poll(12);
		const as = json(data[7]).state;
		if (hasAdb && as && as != 'active' && as != 'off' && as != 'paused') this.adbPoll(20);
		return node;
	},

	/* ---- Ad and tracker blocking (adblock) ---------------------------------------- */
	adbBody(st) {
		if (st.state == 'off') return E('p', { 'class': 'roam-muted roam-small' }, [ 'Off: ads and trackers are not blocked.' ]);
		if (st.state == 'paused') {
			const t = st.paused_until ? new Date(st.paused_until * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
			return E('p', { 'class': 'roam-small' }, [ 'Paused' + (t ? ' until ' + t : '') + '. Nothing is blocked until then.' ]);
		}
		if (st.state == 'error') return E('p', { 'class': 'roam-small roam-drop-err' }, [ 'Ad blocking stopped with an error. Click Save to start it again, or see Advanced › Adblock.' ]);
		if (st.state != 'active') return E('p', { 'class': 'roam-muted roam-small spinning' }, [ 'Downloading the block lists…' ]);
		return rc.kv([
			[ 'Blocked domains', (+st.domains || 0).toLocaleString() ],
			[ 'Lists updated', st.updated || null ]
		]);
	},

	adbPill(st) {
		const p = this.adbPillEl;
		if (!p) return;
		const m = { active: [ 'Blocking', 'ok' ], off: [ 'Off', '' ], paused: [ 'Paused', 'warn' ], error: [ 'Problem', 'bad' ] }[st.state] || [ 'Starting', 'warn' ];
		p.textContent = m[0]; p.className = 'roam-pill ' + m[1];
	},

	adbPoll(tries) {
		return fs.exec(ADB, [ 'status' ]).then((r) => {
			const st = json(r);
			this.adbBox.replaceChildren(this.adbBody(st));
			this.adbPill(st);
			this.adbPauseBtn.textContent = st.state == 'paused' ? 'Resume now' : 'Pause 15 minutes';
			if (tries > 1 && [ 'active', 'off', 'error', 'paused' ].indexOf(st.state) < 0)
				return new Promise((res) => window.setTimeout(res, 3000)).then(() => this.adbPoll(tries - 1));
		});
	},

	adbSave() {
		const on = this.adbSw.input.checked;
		uci.set('adblock', 'global', 'adb_enabled', on ? '1' : '0');
		if (this.adbLevel != 'custom') {
			uci.set('adblock', 'global', 'adb_feed', [ 'hagezi' ]);
			uci.set('adblock', 'global', 'adb_hag_feed', (this.adbLevel == 'strict' ? ADB_STRICT : ADB_STANDARD).slice());
		}
		return uci.save().then(() => callUciCommit('adblock')).then(refreshChanges).then(() => fs.exec(ADB, [ 'apply' ])).then((r) => {
			if (r.code != 0) throw new Error(r.stderr || 'Ad blocking could not be started');
			rc.note(on ? 'Saved. The block lists are being downloaded; this can take a minute.' : 'Ad blocking is off.', 'info');
			return this.adbPoll(on ? 30 : 1);
		}).catch((e) => rc.note('Saving failed: ' + ((e && e.message) || e), 'danger'));
	},

	adbCard(st) {
		this.adbLevel = adbLevel();
		this.adbSw = sw('Block ads and trackers', uci.get('adblock', 'global', 'adb_enabled') == '1');
		const desc = E('p', { 'class': 'roam-muted roam-small' });
		const opts = [ [ 'standard', 'Standard' ], [ 'strict', 'Strict' ] ].concat(this.adbLevel == 'custom' ? [ [ 'custom', 'Custom' ] ] : []);
		const levels = seg(opts, this.adbLevel, (k) => {
			this.adbLevel = k;
			desc.textContent = {
				standard: 'Blocks ads, trackers, malware and phishing sites (HaGeZi Multi PRO). Rarely breaks a website. Recommended.',
				strict: 'Standard plus more trackers, scam and threat sites, pop-up ads and the tracking built into Amazon, Samsung, Roku and LG TVs. Blocks more, and a website or app feature breaks now and then: allow it below.',
				custom: 'Lists chosen under Advanced › Adblock. Choose Standard or Strict to go back to Roam\'s selection.'
			}[k];
		});
		this.adbBox = E('div', {}, [ this.adbBody(st) ]);
		this.adbPauseBtn = E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, () => {
			const paused = this.adbPauseBtn.textContent != 'Pause 15 minutes';
			return fs.exec(ADB, paused ? [ 'resume' ] : [ 'pause', '15' ]).then((r) => {
				if (r.code != 0) return rc.note(r.stderr || 'Failed.', 'warning');
				rc.note(paused ? 'Ad blocking is on again.' : 'Ad blocking is paused for 15 minutes.', 'info');
				return this.adbPoll(paused ? 10 : 1);
			});
		}) }, [ st.state == 'paused' ? 'Resume now' : 'Pause 15 minutes' ]);
		const card = rc.card({ icon: 'block', title: 'Ad and tracker blocking', pill: '…', body: [
			E('p', { 'class': 'roam-muted', 'style': 'margin-top:0' }, [ 'Blocks ads, trackers and dangerous websites for every device on your Wi-Fi, including TVs and phone apps you cannot install a blocker on. Works with the VPN and encrypted DNS. Hotel sign-in pages are never blocked.' ]),
			this.adbSw.node,
			E('div', { 'class': 'roam-field-label', 'style': 'margin-top:12px' }, [ 'Blocking level' ]), levels, desc,
			this.adbBox
		], actions: [
			E('button', { 'class': 'btn cbi-button-action', 'click': ui.createHandlerFn(this, 'adbSave') }, [ 'Save' ]),
			this.adbPauseBtn,
			E('a', { 'class': 'btn cbi-button', 'href': L.url('admin/services/adblock') }, [ 'Advanced' ])
		] });
		this.adbPillEl = card.querySelector('.roam-pill');
		this.adbPill(st);
		return card;
	},

	/* Allowed websites: check whether a domain is blocked, and allow it. */
	allowCard(list) {
		const input = E('input', { 'type': 'text', 'placeholder': 'example.com', 'autocapitalize': 'off', 'spellcheck': 'false', 'aria-label': 'Website' });
		const result = E('p', { 'class': 'roam-small', 'style': 'min-height:1.4em' });
		const ul = E('ul', { 'class': 'roam-list' });
		const clean = () => input.value.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[\/:?#].*$/, '');
		const draw = () => ul.replaceChildren(...(list.length ? list.map((d) => E('li', {}, [
			E('span', { 'class': 'grow roam-mono' }, [ d ]),
			E('button', { 'class': 'btn cbi-button', 'title': 'Block ' + d + ' again', 'click': ui.createHandlerFn(this, () =>
				fs.exec(ADB, [ 'unallow', d ]).then((r) => { if (r.code == 0) { list = list.filter((x) => x != d); draw(); } else rc.note(r.stderr || 'Failed.', 'warning'); })) }, [ 'Remove' ])
		])) : [ E('li', { 'class': 'roam-muted' }, [ 'No websites allowed yet.' ]) ]));
		draw();
		const check = () => {
			const d = clean();
			if (!d) return;
			return fs.exec(ADB, [ 'check', d ]).then((r) => {
				if (r.code != 0) { result.textContent = r.stderr || 'Not a website name.'; return; }
				const x = json(r);
				result.textContent = x.allowed ? d + ' is allowed.' : x.blocked ? d + ' is blocked' + (x.by && x.by != d ? ' (because ' + x.by + ' is).' : '.') + ' Click Allow if you trust it.' : d + ' is not blocked.';
			});
		};
		const allow = () => {
			const d = clean();
			if (!d) return;
			return fs.exec(ADB, [ 'allow', d ]).then((r) => {
				if (r.code != 0) return rc.note(r.stderr || 'Failed.', 'warning');
				if (list.indexOf(d) < 0) list.push(d);
				draw(); input.value = '';
				result.textContent = d + ' is allowed now. Devices may need a minute (or turning Wi-Fi off and on) to notice.';
			});
		};
		input.addEventListener('keydown', (ev) => { if (ev.key == 'Enter') check(); });
		return rc.card({ icon: 'check', title: 'Allowed websites', body: [
			E('p', { 'class': 'roam-muted roam-small', 'style': 'margin-top:0' }, [ 'If a website or app stops working with ad blocking on, enter its address to check it and allow it. Allowing a domain also allows everything under it.' ]),
			E('div', { 'style': 'display:flex;gap:8px;flex-wrap:wrap' }, [ E('div', { 'style': 'flex:1;min-width:12em' }, [ input ]),
				E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, check) }, [ 'Check' ]),
				E('button', { 'class': 'btn cbi-button-action', 'click': ui.createHandlerFn(this, allow) }, [ 'Allow' ]) ]),
			result, ul
		] });
	},

	/* ---- Tripwire ----------------------------------------------------------------- */
	tripCard(st, rows) {
		const s = sw('Watch for intruders', st.enabled !== false);
		const decoy = (st.decoys || [])[0];
		const list = E('ul', { 'class': 'roam-list' }, rows.length ? rows.slice(0, 10).map((r) => E('li', {}, [
			E('div', { 'class': 'grow' }, [
				E('strong', {}, [ (r.name || r.src) + (r.name ? ' (' + r.src + ')' : '') ]),
				E('span', { 'class': 'roam-small roam-muted' }, [ new Date(r.time * 1000).toLocaleString() + ' · ' + r.what ])
			])
		])) : [ E('li', { 'class': 'roam-muted' }, [ 'Nothing has touched the tripwire.' ]) ]);
		const save = () => {
			uci.set('roam', 'tripwire', 'enabled', s.input.checked ? '1' : '0');
			return uci.save().then(() => callUciCommit('roam')).then(refreshChanges).then(() => fs.exec(TRIP, [ 'apply' ])).then((r) => {
				if (r.code != 0) throw new Error(r.stderr || 'failed');
				rc.note(s.input.checked ? 'The tripwire is on.' : 'The tripwire is off.', 'info');
			}).catch((e) => rc.note('Saving failed: ' + ((e && e.message) || e), 'danger'));
		};
		if (!uci.get('roam', 'tripwire')) uci.add('roam', 'tripwire', 'tripwire');
		return rc.card({ icon: 'eye', title: 'Tripwire', pill: st.active ? 'Watching' : 'Off', pillClass: st.active ? 'ok' : '', body: [
			E('p', { 'class': 'roam-muted', 'style': 'margin-top:0' }, [ 'Sets traps that no normal device ever touches: a decoy address on each of your networks' + (decoy ? ' (such as ' + decoy + ')' : '') + ' and the ports worms and attackers try first. If something on your network touches one, it is probably infected or scanning for targets, and you get an alert. Nothing is opened: the traps cannot be attacked.' ]),
			s.node,
			E('div', { 'class': 'roam-section-title' }, [ 'Recent alerts' ]),
			list,
			decoy ? E('p', { 'class': 'roam-muted roam-small' }, [ 'To test it, open http://' + decoy + ' in a browser on a device connected to this router: an alert appears here within a minute (and on your phone, if notifications are set up).' ]) : ''
		], actions: [
			E('button', { 'class': 'btn cbi-button-action', 'click': ui.createHandlerFn(this, save) }, [ 'Save' ]),
			E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, () => fs.exec(TRIP, [ 'check' ]).then(() => window.location.reload())) }, [ 'Refresh' ]),
			rows.length ? E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, () => fs.exec(TRIP, [ 'clear' ]).then(() => window.location.reload())) }, [ 'Clear list' ]) : ''
		] });
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
