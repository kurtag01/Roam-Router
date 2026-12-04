'use strict';
'require view';
'require network';
'require uci';
'require ui';
'require fs';
'require roam.common as rc';

/* Broadcast networks (main, guest, smart devices), their MAC addresses (BSSID), and which radio
   does what (broadcasting vs. connecting to the Internet). */

const SECURITY = [
	[ 'psk2', 'WPA2-Personal (most compatible)' ],
	[ 'sae-mixed', 'WPA2/WPA3-Personal' ],
	[ 'sae', 'WPA3-Personal (most secure)' ],
	[ 'none', 'Open (no password)' ]
];
/* Broadcast power for the radio that carries My Wi-Fi + Guest Wi-Fi (uci txpower, dBm).
   High = no limit: the radio's maximum allowed for the country (usually ~20 dBm). */
const POWER = [
	[ 'high', 'High (strongest signal, best range)', null ],
	[ 'medium', 'Medium (about half the range)', '14' ],
	[ 'low', 'Low (about one room)', '8' ]
];
function powerLevel(txpower) {
	if (txpower == null || txpower === '') return 'high';
	const p = POWER.filter((x) => x[2] == String(txpower))[0];
	return p ? p[0] : 'custom';
}

const CHANNELS = {
	'2g': [ 'auto', '1', '6', '11' ],
	'5g': [ 'auto', '36', '40', '44', '48', '149', '153', '157', '161', '165' ],
	'6g': [ 'auto', '5', '21', '37', '53', '69', '85' ]
};

/* Neutral network names: no brand, nothing from the hardware, like an ordinary home network. */
const WORDS_A = [ 'Amber', 'Autumn', 'Birch', 'Blue', 'Bright', 'Cedar', 'Cherry', 'Clear', 'Coral', 'Copper', 'Crystal', 'Desert', 'Golden', 'Granite', 'Green', 'Harbor', 'Hazel', 'Indigo', 'Ivory', 'Juniper', 'Lake', 'Maple', 'Meadow', 'Misty', 'North', 'Ocean', 'Olive', 'Orchard', 'Pine', 'Prairie', 'Quiet', 'River', 'Rose', 'Silver', 'South', 'Spruce', 'Stone', 'Summer', 'Sunny', 'Valley', 'Violet', 'West', 'Willow', 'Winter' ];
const WORDS_B = [ 'Acres', 'Bay', 'Bend', 'Bluff', 'Bridge', 'Brook', 'Canyon', 'Cottage', 'Cove', 'Creek', 'Crest', 'Dale', 'Falls', 'Field', 'Forest', 'Gardens', 'Glen', 'Grove', 'Heights', 'Hill', 'Hollow', 'House', 'Isle', 'Lane', 'Lodge', 'Manor', 'Mill', 'Park', 'Peak', 'Place', 'Point', 'Pond', 'Ridge', 'Shore', 'Spring', 'Terrace', 'Trail', 'View', 'Villa', 'Way', 'Woods', 'Yard' ];
function randomName() {
	const r = new Uint32Array(3);
	window.crypto.getRandomValues(r);
	return WORDS_A[r[0] % WORDS_A.length] + WORDS_B[r[1] % WORDS_B.length] + (10 + r[2] % 90);
}

function sel(options, value) {
	const s = E('select', {}, options.map((o) => E('option', { 'value': o[0] }, [ o[1] ])));
	s.value = value;
	if (s.value != value && value != null) { s.appendChild(E('option', { 'value': value }, [ value ])); s.value = value; }
	return s;
}
function field(label, el, help) {
	return E('div', { 'class': 'cbi-value' }, [
		E('label', { 'class': 'cbi-value-title' }, [ label ]),
		E('div', { 'class': 'cbi-value-field' }, [ el, help ? E('div', { 'class': 'cbi-value-description' }, [ help ]) : '' ])
	]);
}

return view.extend({
	load() {
		return Promise.all([
			uci.load([ 'wireless', 'roam' ]),
			network.getWifiDevices(),
			network.getWifiNetworks(),
			/* How many networks each radio can broadcast at once (some adapters: one). */
			L.resolveDefault(fs.exec_direct('/usr/libexec/roam/radios', [ 'aplimits' ], 'json'), {})
		]).then((d) => { this.apLimits = d[3] || {}; return d; });
	},

	/* A message if turning these networks on would exceed what the radio can broadcast at
	   once (on: {ap, guest, iot} -> true/false; radio: the radio carrying them). */
	tooManyNetworks(on, radio) {
		const max = (this.apLimits || {})[radio];
		const names = { ap: 'My Wi-Fi', guest: 'Guest Wi-Fi', iot: 'Smart devices Wi-Fi' };
		const list = [ 'ap', 'guest', 'iot' ].filter((x) => on[x]);
		if (max === 0 && list.length)
			return 'This Wi-Fi adapter cannot broadcast a network, it can only connect to one. Use another adapter for your Wi-Fi (see the list of adapters in the Roam README).';
		if (!max || list.length <= max) return null;
		return 'This Wi-Fi adapter can broadcast only ' + (max == 1 ? 'one network' : max + ' networks') +
			' at a time, and this would turn on ' + list.length + ' (' + list.map((x) => names[x]).join(', ') +
			'). Turn one off first, or use an adapter that supports several networks (see the list of adapters in the Roam README).';
	},

	ssidCard(sid, title, icon, wifis, opts) {
		const s = uci.get('wireless', sid);
		if (!s) return '';
		opts = opts || {};
		const w = wifis.filter((x) => x.getName() == sid)[0];
		const enabled = s.disabled != '1';
		const live = w && w.isUp() ? w.getActiveBSSID() : null;

		const on = E('input', { 'type': 'checkbox', 'checked': enabled ? '' : null });
		const ssid = E('input', { 'type': 'text', 'value': s.ssid || '', 'maxlength': 32 });
		const enc = sel(SECURITY, s.encryption || 'psk2');
		const key = E('input', { 'type': 'password', 'value': s.key || '', 'autocomplete': 'new-password' });
		const show = E('label', { 'class': 'roam-small' }, [ E('input', { 'type': 'checkbox', 'change': (ev) => { key.type = ev.target.checked ? 'text' : 'password'; } }), ' Show' ]);
		const hidden = E('input', { 'type': 'checkbox', 'checked': s.hidden == '1' ? '' : null });
		const mac = rc.macEditor(s.macaddr || '', (!s.macaddr && live) ? live : null, null);

		const keyField = field('Password', E('div', {}, [ key, ' ', show ]));
		const syncEnc = () => { keyField.style.display = (enc.value == 'none') ? 'none' : ''; };
		enc.addEventListener('change', syncEnc); syncEnc();

		const save = () => {
			if (!ssid.value || ssid.value.length > 32) return rc.note('The network name must be 1 to 32 characters.', 'warning');
			if (enc.value != 'none' && (key.value.length < 8 || key.value.length > 63)) return rc.note('The Wi-Fi password must be 8 to 63 characters.', 'warning');
			if (on.checked && enc.value != 'none' && /^roam-(pi|guest|devices)-setup$/.test(key.value))
				return rc.note('Choose your own Wi-Fi password: the setup password is the same on every Roam router.', 'warning');
			if (on.checked && rc.noBroadcastRadio()) return rc.note('Plug in a USB Wi-Fi adapter to broadcast your Wi-Fi: the Pi\'s built-in Wi-Fi only connects to networks (Internet › Repeater). Give the adapter a minute, then reload this page.', 'warning');
			if (on.checked) {
				const want = {};
				[ 'ap', 'guest', 'iot' ].forEach((x) => { want[x] = (x == sid) || (uci.get('wireless', x) && uci.get('wireless', x, 'disabled') != '1'); });
				const msg = this.tooManyNetworks(want, uci.get('wireless', sid, 'device'));
				if (msg) return rc.note(msg, 'warning');
			}
			let m;
			try { m = mac.getValue(); } catch (e) { return rc.note(e.message, 'warning'); }

			uci.set('wireless', sid, 'disabled', on.checked ? '0' : '1');
			uci.set('wireless', sid, 'ssid', ssid.value);
			uci.set('wireless', sid, 'encryption', enc.value);
			if (enc.value == 'none') uci.unset('wireless', sid, 'key'); else uci.set('wireless', sid, 'key', key.value);
			if (enc.value == 'sae' || enc.value == 'sae-mixed') uci.set('wireless', sid, 'ieee80211w', enc.value == 'sae' ? '2' : '1');
			else uci.unset('wireless', sid, 'ieee80211w');
			if (hidden.checked) uci.set('wireless', sid, 'hidden', '1'); else uci.unset('wireless', sid, 'hidden');
			if (m) uci.set('wireless', sid, 'macaddr', m); else uci.unset('wireless', sid, 'macaddr');
			return Promise.resolve(opts.beforeApply ? opts.beforeApply(on.checked) : null)
				.then(() => (m != (s.macaddr || '')) ? rc.applyMac(sid, m) : rc.apply());
		};

		return rc.card({ icon: icon, title: title, off: !enabled,
			pill: !enabled ? (rc.noBroadcastRadio() ? 'No adapter' : 'Off') : (w && w.isUp() ? 'Broadcasting' : 'Starting'), pillClass: !enabled ? '' : (w && w.isUp() ? 'ok' : 'warn'),
			body: [
				field('Enabled', E('label', {}, [ on, ' Broadcast this network' ])),
				field('Network name', ssid),
				field('Security', enc),
				keyField,
				field('Hidden', E('label', {}, [ hidden, ' Don\'t show the name in network lists' ])),
				sid == 'guest' ? E('p', { 'class': 'roam-muted roam-small' }, [ 'Guests get Internet access only: they cannot see each other, your devices, or this router\'s settings.' ]) : '',
				opts.extra || '',
				E('div', { 'class': 'roam-section-title' }, [ 'MAC address (BSSID)' ]),
				live ? E('p', { 'class': 'roam-small roam-muted' }, [ 'Currently broadcasting as ', E('span', { 'class': 'roam-mono' }, [ live ]) ]) : '',
				mac.node
			],
			actions: [ E('button', { 'class': 'btn cbi-button-action', 'click': ui.createHandlerFn(this, save) }, [ 'Save' ]) ]
		});
	},

	/* Smart devices (TVs, streaming sticks, cameras): their own network that cannot reach
	   your laptop and phone. Firewall + discovery: /usr/libexec/roam/iot. */
	iotCard(wifis) {
		if (!uci.get('wireless', 'iot')) return '';
		const inet = E('input', { 'type': 'checkbox', 'checked': uci.get('roam', 'iot', 'internet') != '0' ? '' : null });
		const disc = E('input', { 'type': 'checkbox', 'checked': uci.get('roam', 'iot', 'discover') != '0' ? '' : null });
		const extra = E('div', {}, [
			E('p', { 'class': 'roam-muted roam-small' }, [ 'For TVs, streaming sticks, cameras, smart plugs and other gadgets. They cannot reach your laptop, phone, guests or this router\'s settings, so a hacked gadget cannot get at them. Your main network can still reach the gadgets.' ]),
			field('Internet', E('label', {}, [ inet, ' Devices may use the Internet' ]), 'Turn off for gadgets that only need to work at home or in the room (for example a camera you only view locally).'),
			field('Discovery', E('label', {}, [ disc, ' Let devices on My Wi-Fi find them' ]), 'Needed to cast to a TV or streaming stick, use AirPlay or find a printer from your phone. Casting starts from your phone; a few apps that need the gadget to connect back to the phone may not work.')
		]);
		return this.ssidCard('iot', 'Smart devices Wi-Fi', 'cpu', wifis, {
			extra: extra,
			beforeApply: (on) => {
				const i = inet.checked ? '1' : '0', d = disc.checked ? '1' : '0';
				if (!uci.get('roam', 'iot')) uci.add('roam', 'iot', 'iot');
				uci.set('roam', 'iot', 'internet', i);
				uci.set('roam', 'iot', 'discover', d);
				return fs.exec('/usr/libexec/roam/iot', [ 'schedule', i, d, on ? '0' : '1' ]).catch(() => null);
			}
		});
	},

	radiosCard(radios, wifis) {
		if (!radios.length)
			return rc.card({ icon: 'radio', title: 'Radios', off: true, pill: 'None found', pillClass: 'bad',
				body: [ E('p', { 'class': 'roam-muted' }, [ 'No Wi-Fi hardware detected. Check that the USB adapter is plugged in, then reboot.' ]) ] });

		/* The Pi's built-in Wi-Fi is offered for its one job only (rc.mayBroadcast/mayConnect). */
		const label = (r) => [ r.getName(), r.getName() + ' – ' + r.getI18n() + (rc.builtinRadio(r.getName()) ? ' (built-in)' : '') ];
		const apOpts = radios.filter((r) => rc.mayBroadcast(r.getName())).map(label);
		const staOpts = radios.filter((r) => rc.mayConnect(r.getName())).map(label);
		const pick = (o, cur) => (o.filter((x) => x[0] == cur)[0] || o[0] || [ '' ])[0];
		const apSel = apOpts.length ? sel(apOpts, pick(apOpts, uci.get('wireless', 'ap', 'device'))) : null;
		const staSel = staOpts.length ? sel(staOpts, pick(staOpts, uci.get('wireless', 'wwan', 'device'))) : null;
		const apRadio = apSel ? apSel.value : uci.get('wireless', 'ap', 'device');
		const curTx = uci.get('wireless', apRadio, 'txpower');
		const level = powerLevel(curTx);
		const powerOpts = POWER.map((p) => [ p[0], p[1] ]);
		if (level == 'custom') powerOpts.push([ 'custom', 'Custom (' + curTx + ' dBm, set under Advanced Settings)' ]);
		const powerSel = sel(powerOpts, level);
		const apWifi = (wifis || []).filter((w) => w.getName() == 'ap')[0];
		const nowDbm = apWifi && apWifi.isUp() ? apWifi.getTXPower() : null;
		/* Some drivers (MediaTek MT7921) report a fixed 3 dBm in access-point mode whatever
		   the real power: don't show that. */
		const nowText = (nowDbm != null && nowDbm > 3)
			? 'Right now the radio reports ' + nowDbm + ' dBm (' + Math.round(Math.pow(10, nowDbm / 10)) + ' mW).' : '';

		const rows = radios.map((r) => {
			const n = r.getName();
			const band = uci.get('wireless', n, 'band') || '2g';
			const ch = sel((CHANNELS[band] || [ 'auto' ]).map((c) => [ c, c == 'auto' ? 'Automatic' : 'Channel ' + c ]), uci.get('wireless', n, 'channel') || 'auto');
			const cc = E('input', { 'type': 'text', 'maxlength': 2, 'style': 'width:4em;text-transform:uppercase', 'value': uci.get('wireless', n, 'country') || '' });
			ch.setAttribute('data-radio', n); cc.setAttribute('data-radio', n);
			ch.classList.add('roam-ch'); cc.classList.add('roam-cc');
			return E('tr', {}, [
				E('td', { 'data-title': 'Radio' }, [ E('strong', {}, [ n ]), E('div', { 'class': 'roam-small roam-muted' }, [ r.getI18n() ]) ]),
				E('td', { 'data-title': 'Band' }, [ band.toUpperCase().replace('G', ' GHz') ]),
				E('td', { 'data-title': 'Channel' }, [ ch ]),
				E('td', { 'data-title': 'Country' }, [ cc ]),
				E('td', { 'data-title': 'Status' }, [ E('span', { 'class': 'roam-pill ' + (r.isUp() ? 'ok' : '') }, [ r.isUp() ? 'Up' : 'Down' ]) ])
			]);
		});
		const table = E('table', { 'class': 'roam-table' }, [
			E('thead', {}, [ E('tr', {}, [ 'Radio', 'Band', 'Channel', 'Country', 'Status' ].map((h) => E('th', {}, [ h ]))) ]),
			E('tbody', {}, rows)
		]);

		/* Automatic channel: /usr/libexec/roam/autochannel (on unless turned off). Picking a
		   channel for the broadcasting radio by hand turns it off, or it could be moved again. */
		const auto = E('input', { 'type': 'checkbox', 'checked': uci.get('roam', 'main', 'autochannel') != '0' ? '' : null });
		const autoHint = E('span', { 'class': 'roam-small roam-muted' }, [ '' ]);
		table.querySelectorAll('.roam-ch').forEach((s) => s.addEventListener('change', () => {
			if (!apSel || s.getAttribute('data-radio') != apSel.value || (staSel && apSel.value == staSel.value) || !auto.checked) return;
			auto.checked = false;
			autoHint.textContent = ' Turned off because you chose a channel yourself.';
		}));
		auto.addEventListener('change', () => { autoHint.textContent = ''; });

		const save = () => {
			let bad = false;
			table.querySelectorAll('.roam-cc').forEach((i) => {
				const v = i.value.trim().toUpperCase();
				if (v && !/^[A-Z0-9]{2}$/.test(v)) bad = true;
				else if (v) uci.set('wireless', i.getAttribute('data-radio'), 'country', v);
			});
			if (bad) return rc.note('Country codes are two letters, for example US, CA, GB, DE.', 'warning');
			table.querySelectorAll('.roam-ch').forEach((s) => uci.set('wireless', s.getAttribute('data-radio'), 'channel', s.value));

			const ap = apSel ? apSel.value : uci.get('wireless', 'ap', 'device'), sta = staSel ? staSel.value : uci.get('wireless', 'wwan', 'device');
			const on = {};
			[ 'ap', 'guest', 'iot' ].forEach((x) => { on[x] = !!uci.get('wireless', x) && uci.get('wireless', x, 'disabled') != '1'; });
			const msg = this.tooManyNetworks(on, ap);
			if (msg) return rc.note(msg, 'warning');
			/* Broadcast power goes with the broadcasting radio; a radio that no longer
			   broadcasts goes back to full power (unless it was a custom value). */
			const pw = POWER.filter((p) => p[0] == powerSel.value)[0];
			if (pw) {
				if (pw[2]) uci.set('wireless', ap, 'txpower', pw[2]); else uci.unset('wireless', ap, 'txpower');
			}
			const oldAp = uci.get('wireless', 'ap', 'device');
			if (oldAp && oldAp != ap && powerLevel(uci.get('wireless', oldAp, 'txpower')) != 'custom')
				uci.unset('wireless', oldAp, 'txpower');
			[ 'ap', 'guest', 'iot' ].forEach((x) => { if (uci.get('wireless', x)) uci.set('wireless', x, 'device', ap); });
			if (uci.get('wireless', 'wwan')) uci.set('wireless', 'wwan', 'device', sta);
			[ ap, sta ].forEach((r) => { if (r && (r == ap ? apSel : staSel)) uci.set('wireless', r, 'disabled', '0'); });
			if (apSel) uci.set('roam', 'main', 'ap_radio', ap);
			if (staSel) uci.set('roam', 'main', 'sta_radio', sta);
			/* Both roles on one radio while there was a choice: the owner wants it so, and a
			   USB adapter plugged in later does not take the access point over (radios). */
			if (ap == sta && apOpts.length > 1) uci.set('roam', 'main', 'share_radio', '1');
			else uci.unset('roam', 'main', 'share_radio');
			uci.set('roam', 'main', 'autochannel', auto.checked ? '1' : '0');
			return (auto.checked ? fs.exec('/usr/libexec/roam/autochannel', [ 'schedule' ]).catch(() => null) : Promise.resolve())
				.then(() => rc.apply());
		};

		return rc.card({ icon: 'radio', title: 'Radios', cls: 'roam-wide', body: [
			(this.apLimits || {})[apRadio] === 0 ? E('p', { 'class': 'alert-message warning' }, [ 'Your Wi-Fi is not on the air: the adapter chosen to broadcast it (' + apRadio + ') cannot broadcast a network, it can only connect to one. Use another USB adapter.' ]) : '',
			table,
			E('div', { 'class': 'roam-section-title' }, [ 'Roles' ]),
			field('Broadcast my Wi-Fi with', apSel || E('em', {}, [ 'No radio: plug in a USB Wi-Fi adapter' ]), 'The radio your phones and laptops connect to. The Pi\'s built-in Wi-Fi does one job only: on the Pi 3, 4 and 5 it connects to networks, on the Zero 2 W and 3A+ it broadcasts.'),
			field('Broadcast power', powerSel, E('span', {}, [
				'How far this router\'s Wi-Fi networks reach. Lower power keeps the networks from being seen (and attacked) far outside your room, and uses less energy; High gives the best range and speed at a distance.',
				nowText ? E('br') : '', nowText ])),
			field('Connect to Internet with', staSel || E('em', {}, [ 'No radio: plug in a USB Wi-Fi adapter' ]), 'The radio used by the Repeater to join hotel/home Wi-Fi. Using a different radio than above gives the best speed.'),
			field('Automatic channel', E('label', {}, [ auto, ' Avoid my Internet connection\'s channel', autoHint ]),
				'Moves your Wi-Fi to other channels when it would share them with the Wi-Fi network this router is connected to, which makes both faster. Your devices disconnect for a few seconds when that happens. Needs two radios.'),
			E('p', { 'class': 'roam-muted roam-small' }, [ 'If both roles use the same radio, your Wi-Fi follows the channel of the network you are connected to, and the broadcast power also applies to the connection to the Internet.' ])
		], actions: [ E('button', { 'class': 'btn cbi-button-action', 'click': ui.createHandlerFn(this, save) }, [ 'Save radios' ]) ] });
	},

	/* New identity for the next trip: other names and addresses, same passwords.
	   /usr/libexec/roam/identity */
	identityCard() {
		const waiting = uci.get('roam', 'identity', 'name');
		const run = (args) => fs.exec('/usr/libexec/roam/identity', args);
		const cancel = () => run([ 'cancel' ]).then(() => location.reload());
		return rc.card({ icon: 'eye', title: 'Wi-Fi identity', cls: 'roam-wide',
			pill: waiting ? 'Waiting for restart' : '', pillClass: 'warn', body: [
			waiting ? E('p', {}, [ 'The next time this router starts, its Wi-Fi is called ', E('strong', { 'class': 'roam-mono' }, [ waiting ]), '. Same password as now.' ]) : '',
			E('p', {}, [ 'Anyone nearby can record your network\'s name and address, and recognise this router when the same ones appear somewhere else. Change them before each trip.' ]),
			E('p', { 'class': 'roam-muted roam-small' }, [ 'A new identity is an ordinary-looking name and new random addresses. Your Wi-Fi passwords stay the same, and your devices join the new name once. It cannot hide everything: the devices you carry, and the strength and kind of the radio, can still be noticed.' ])
		], actions: [
			E('button', { 'class': 'btn cbi-button-action', 'click': () => this.newIdentity() }, [ 'New identity…' ]),
			waiting ? E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, cancel) }, [ 'Keep the present one' ]) : ''
		] });
	},

	newIdentity() {
		const base = E('input', { 'type': 'text', 'maxlength': 24, 'value': randomName() });
		const rows = [ [ 'ap', 'My Wi-Fi', '', true ], [ 'guest', 'Guest Wi-Fi', '-Guest', true ], [ 'iot', 'Smart devices Wi-Fi', '-Devices', false ] ]
			.filter((r) => uci.get('wireless', r[0]))
			.map((r) => {
				const box = E('input', { 'type': 'checkbox', 'checked': r[3] ? '' : null });
				const out = E('strong', { 'class': 'roam-mono' });
				const label = E('div', {}, [ E('label', {}, [ box, ' ' + r[1] + ': ' ]), out,
					r[0] == 'iot' ? E('div', { 'class': 'roam-small roam-muted' }, [ 'Each TV, camera or plug has to be set up with the new name.' ]) : '' ]);
				return { sid: r[0], suffix: r[2], box: box, out: out, node: label };
			});
		const sync = () => rows.forEach((r) => { r.out.textContent = r.box.checked ? base.value.trim() + r.suffix : 'not changed'; });
		base.addEventListener('input', sync);
		rows.forEach((r) => r.box.addEventListener('change', sync));
		sync();

		const later = E('input', { 'type': 'radio', 'name': 'when', 'checked': '' });
		const now = E('input', { 'type': 'radio', 'name': 'when' });

		const go = () => {
			const name = base.value.trim(), chosen = rows.filter((r) => r.box.checked);
			if (!name || !chosen.length) return rc.note('Choose a name and at least one network.', 'warning');
			const bytes = (s) => new TextEncoder().encode(s).length;
			if (chosen.some((r) => bytes(name + r.suffix) > 32)) return rc.note('This name is too long.', 'warning');
			return fs.exec('/usr/libexec/roam/identity', [ now.checked ? 'now' : 'later', name ].concat(chosen.map((r) => r.sid))).then((res) => {
				if (res.code) throw new Error(res.stderr || 'The router refused this name.');
				if (!now.checked) return location.reload();
				ui.showModal('New Wi-Fi identity', [
					E('p', {}, [ 'Your Wi-Fi is restarting as ', E('strong', { 'class': 'roam-mono' }, [ name ]), '. Join it with the same password as before, then reload this page.' ]),
					E('div', { 'class': 'right' }, [ E('button', { 'class': 'btn', 'click': () => location.reload() }, [ 'Reload' ]) ])
				]);
			}).catch((e) => rc.note('The identity was not changed: ' + e.message, 'warning'));
		};

		ui.showModal('New Wi-Fi identity', [
			E('p', {}, [ E('strong', {}, [ 'Note the new name.' ]), ' Your devices have to join it once, with the same password as before.' ]),
			field('Network name', E('div', { 'class': 'roam-mac' }, [ base, E('button', { 'class': 'btn cbi-button', 'type': 'button', 'click': () => { base.value = randomName(); sync(); } }, [ 'Another' ]) ])),
			E('div', { 'class': 'roam-identity' }, rows.map((r) => r.node)),
			E('div', { 'class': 'roam-section-title' }, [ 'When' ]),
			E('div', {}, [ E('label', {}, [ later, ' The next time this router starts' ]),
				E('div', { 'class': 'roam-small roam-muted' }, [ 'Best for a trip: the new name is never seen here. Turn the router off when you leave.' ]) ]),
			E('div', {}, [ E('label', {}, [ now, ' Now' ]),
				E('div', { 'class': 'roam-small roam-muted' }, [ 'Your devices disconnect in a few seconds. Someone watching here can tell that one network replaced the other.' ]) ]),
			E('div', { 'class': 'right' }, [
				E('button', { 'class': 'btn', 'click': ui.hideModal }, [ 'Cancel' ]), ' ',
				E('button', { 'class': 'btn cbi-button-positive', 'click': ui.createHandlerFn(this, go) }, [ 'Change identity' ])
			])
		]);
	},

	render(data) {
		const radios = data[1], wifis = data[2];
		const setup = uci.get('wireless', 'ap', 'disabled') == '1' && uci.get('wireless', 'ap', 'key') == 'roam-pi-setup';
		return E('div', {}, [
			rc.noBroadcastRadio() ? E('div', { 'class': 'alert-message notice', 'role': 'status' }, [
				E('strong', {}, [ 'No Wi-Fi adapter' ]), ' ', 'Plug in a USB Wi-Fi adapter to broadcast your Wi-Fi: the Pi\'s built-in Wi-Fi only connects to networks (Internet › Repeater). Give the adapter a minute, then reload this page.' ]) :
			setup ? E('div', { 'class': 'alert-message notice', 'role': 'status' }, [
				E('strong', {}, [ 'Wi-Fi is off until you set it up' ]),
				' Under My Wi-Fi: enter a network name and your own password (8 or more characters), tick Enabled and press Save.' ]) : '',
			E('p', { 'class': 'roam-intro' }, [ 'The Wi-Fi networks this router broadcasts for your devices. To connect the router itself to a Wi-Fi network, use Internet › Repeater.' ]),
			E('div', { 'class': 'roam-grid' }, [
				this.ssidCard('ap', 'My Wi-Fi', 'wifi', wifis),
				this.ssidCard('guest', 'Guest Wi-Fi', 'guest', wifis),
				this.iotCard(wifis)
			]),
			this.identityCard(),
			this.radiosCard(radios, wifis)
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
