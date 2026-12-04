'use strict';
'require view';
'require uci';
'require poll';
'require fs';
'require ui';
'require roam.common as rc';
'require roam.apps as apps';

/* Apps running next to the router on the Roam host (Raspberry Pi OS + Docker). */

const MORE = {
	games: [ 'Add games: copy ROM files into the matching system folder (games/library/roms/<system>, e.g. snes, gba, psx) on the Pi, then press "Scan" in RomM.',
	         'Controllers connect to the device you play on (USB or Bluetooth), not to the Pi.',
	         'First visit: RomM asks you to create its admin account.' ],
	plex: [ 'Put movies, shows and music in media/Movies, media/TV Shows and media/Music on the Pi.',
	        'Plex Media Server runs on the Pi: it holds your library and streams it to the Plex app on your phone, TV or laptop.',
	        'Plex stays off until you link it to your Plex account (button below): an unlinked Plex server could be taken over by anyone who reaches it. Then add the libraries in Plex: Settings \u203a Libraries.' ],
	jellyfin: [ 'Uses the same media folders as Plex (Movies, TV Shows, Music); Jellyfin only reads them.',
	            'Off until you turn it on: you choose its admin account then, so nobody else can claim it. It runs without any online account.',
	            'The Pi has no video encoder: files your device can play directly work best (for example H.264 or HEVC in MP4/MKV). Converting other files on the fly is slow.' ]
};

return view.extend({
	load() {
		return uci.load('roam');
	},

	linkPlex() {
		const code = E('input', { 'type': 'text', 'class': 'cbi-input-text roam-mono', 'placeholder': 'claim-xxxxxxxxxxxxxxxxxxxx',
			'autocomplete': 'off', 'spellcheck': 'false', 'style': 'width:100%;box-sizing:border-box' });
		const err = E('div', { 'class': 'roam-drop-err', 'role': 'alert', 'style': 'display:none' });
		const btn = E('button', { 'class': 'btn cbi-button-action' }, [ 'Link server' ]);
		btn.addEventListener('click', () => {
			const v = code.value.trim();
			if (!/^claim-[A-Za-z0-9_-]{10,64}$/.test(v)) { err.textContent = 'Paste the whole code; it starts with "claim-".'; err.style.display = ''; return; }
			btn.disabled = true; btn.textContent = 'Linking…'; err.style.display = 'none';
			const failed = (msg) => { err.textContent = msg || 'Linking failed.'; err.style.display = ''; btn.disabled = false; btn.textContent = 'Link server'; };
			const CLAIM = '/usr/libexec/roam/plex-claim';
			/* The Pi starts Plex, links it and reports back (first start: up to a few minutes). */
			const wait = (n) => L.resolveDefault(fs.exec_direct(CLAIM, [ 'status' ], 'json'), {}).then((s) => {
				if (s && s.state == 'linked') {
					ui.hideModal();
					ui.addNotification(null, E('p', {}, [ 'Plex is linked to your account and running. Open Plex and add your libraries (Settings \u203a Libraries).' ]), 'info');
					return this.refresh && this.refresh();
				}
				if (s && s.state == 'failed') return failed(s.error);
				if (n > 120) return failed('The Pi did not answer. Check that it is on, then try again with a new code.');
				btn.textContent = 'Starting Plex and linking…';
				window.setTimeout(() => wait(n + 1), 3000);
			});
			L.resolveDefault(fs.exec_direct(CLAIM, [ v ], 'json'), { ok: false, error: 'The router could not run the link step.' }).then((r) => {
				if (r && r.ok) return wait(0);
				failed(r && r.error);
			});
		});
		ui.showModal('Link Plex to your account', [
			E('p', { 'class': 'roam-muted' }, [ 'This makes you the owner of the Plex server on this router, so you can sign in to it from any Plex app. Plex starts once it is linked. You only do this once.' ]),
			E('ol', { 'style': 'margin:0 0 14px 20px;padding:0;line-height:1.6' }, [
				E('li', {}, [ 'Open ', E('a', { 'href': 'https://plex.tv/claim', 'target': '_blank', 'rel': 'noopener' }, [ 'plex.tv/claim' ]), ' and sign in with your Plex account.' ]),
				E('li', {}, [ 'Copy the code it shows (it starts with "claim-" and is valid for 4 minutes).' ]),
				E('li', {}, [ 'Paste it here and click Link server.' ])
			]),
			code, err,
			E('div', { 'class': 'right', 'style': 'margin-top:14px' }, [ E('button', { 'class': 'btn', 'click': ui.hideModal }, [ 'Cancel' ]), ' ', btn ])
		]);
		code.focus();
	},

	/* Turn Jellyfin on (the first time with a new admin account) or off. */
	jellyfin(on, firstTime) {
		const JF = '/usr/libexec/roam/jellyfin';
		const run = (args, btn, err, label) => {
			btn.disabled = true; btn.textContent = on ? 'Starting Jellyfin…' : 'Turning off…'; if (err) err.style.display = 'none';
			const failed = (msg) => {
				btn.disabled = false; btn.textContent = label;
				if (err) { err.textContent = msg || 'That did not work.'; err.style.display = ''; } else rc.note(msg || 'That did not work.', 'warning');
			};
			/* The Pi starts Jellyfin and reports back (first start: a minute or two). */
			const wait = (n) => L.resolveDefault(fs.exec_direct(JF, [ 'status' ], 'json'), {}).then((s) => {
				if (s && s.state == (on ? 'on' : 'off')) {
					ui.hideModal();
					ui.addNotification(null, E('p', {}, [ on ? 'Jellyfin is running. Open it and sign in with the account you chose.' : 'Jellyfin is off.' ]), 'info');
					return this.refresh && this.refresh();
				}
				if (s && s.state == 'failed') return failed(s.error);
				if (n > 300) return failed('The Pi did not answer. Check that it is on, then try again.');
				window.setTimeout(() => wait(n + 1), 3000);
			});
			L.resolveDefault(fs.exec_direct(JF, args, 'json'), { ok: false, error: 'The router could not pass the request on.' }).then((r) => {
				if (r && r.ok) return wait(0);
				failed(r && r.error);
			});
		};
		if (!on) {
			const btn = E('button', { 'class': 'btn cbi-button-negative' }, [ 'Turn off' ]);
			btn.addEventListener('click', () => run([ 'off' ], btn, null, 'Turn off'));
			return ui.showModal('Turn off Jellyfin?', [
				E('p', {}, [ 'Jellyfin stops and frees its memory. Your libraries, watch history and account stay; turn it on again any time.' ]),
				E('div', { 'class': 'right' }, [ E('button', { 'class': 'btn', 'click': ui.hideModal }, [ 'Cancel' ]), ' ', btn ])
			]);
		}
		const err = E('div', { 'class': 'roam-drop-err', 'role': 'alert', 'style': 'display:none' });
		const btn = E('button', { 'class': 'btn cbi-button-action' }, [ 'Turn on' ]);
		if (!firstTime) {
			btn.addEventListener('click', () => run([ 'on' ], btn, err, 'Turn on'));
			return ui.showModal('Turn on Jellyfin', [ E('p', {}, [ 'Jellyfin starts with your libraries and account as you left them.' ]), err,
				E('div', { 'class': 'right' }, [ E('button', { 'class': 'btn', 'click': ui.hideModal }, [ 'Cancel' ]), ' ', btn ]) ]);
		}
		const input = (type, ph) => E('input', { 'type': type, 'class': 'cbi-input-text', 'placeholder': ph, 'autocomplete': type == 'password' ? 'new-password' : 'off',
			'spellcheck': 'false', 'style': 'width:100%;box-sizing:border-box;margin-bottom:8px' });
		const user = input('text', 'User name'), pass = input('password', 'Password (8 or more characters)'), pass2 = input('password', 'Password again');
		btn.addEventListener('click', () => {
			const bad = (m) => { err.textContent = m; err.style.display = ''; };
			if (!/^[A-Za-z0-9._@-]{1,32}$/.test(user.value)) return bad('User name: up to 32 letters, digits and . _ @ -');
			if (pass.value.length < 8 || pass.value.length > 128) return bad('Password: 8 to 128 characters.');
			if (pass.value != pass2.value) return bad('The two passwords are not the same.');
			run([ 'on', user.value, pass.value ], btn, err, 'Turn on');
		});
		ui.showModal('Turn on Jellyfin', [
			E('p', { 'class': 'roam-muted' }, [ 'Choose the account you will sign in to Jellyfin with. The router sets Jellyfin up with it before anyone else can reach it, and adds your Movies, TV Shows and Music folders. This takes a minute or two.' ]),
			user, pass, pass2, err,
			E('div', { 'class': 'right', 'style': 'margin-top:6px' }, [ E('button', { 'class': 'btn', 'click': ui.hideModal }, [ 'Cancel' ]), ' ', btn ])
		]);
		user.focus();
	},

	cards(st) {
		const ip = apps.hostIP();
		return E('div', { 'class': 'roam-grid' }, apps.APPS.map((a) => {
			const p = apps.pill(st, a.id);
			return rc.card({ icon: a.icon, title: a.title, off: !(st && st[a.id]), pill: p[0], pillClass: p[1],
				body: [
					E('p', { 'class': 'roam-muted' }, [ a.text ]),
					rc.kv([ [ 'Address', E('a', { 'href': a.url(), 'target': '_blank' }, [ a.url() ]) ],
						[ 'or', E('a', { 'href': a.alt(ip), 'target': '_blank', 'class': 'roam-mono' }, [ a.alt(ip) ]) ] ]),
					E('ul', { 'class': 'roam-muted roam-small', 'style': 'margin:12px 0 0 18px;padding:0;list-style:disc' }, (MORE[a.id] || []).map((t) => E('li', {}, [ t ])))
				],
				actions: [
					(a.id == 'plex' && st && st.plex_link != 'linking' && (st.plex_off || (st.plex && st.plex_claimed === false)))
						? E('button', { 'class': 'btn cbi-button-action', 'click': () => this.linkPlex() }, [ 'Link your Plex account' ]) : '',
					(a.id == 'jellyfin' && st && st.jellyfin_state != 'starting' && apps.isOff(st, 'jellyfin'))
						? E('button', { 'class': 'btn cbi-button-action', 'click': () => this.jellyfin(true, !st.jellyfin_setup) }, [ 'Turn on Jellyfin' ]) : '',
					(a.id == 'jellyfin' && st && st.jellyfin)
						? E('button', { 'class': 'btn cbi-button', 'click': () => this.jellyfin(false) }, [ 'Turn off' ]) : '',
					st && st.jellyfin_state == 'failed' && a.id == 'jellyfin' && st.jellyfin_error
						? E('p', { 'class': 'roam-small roam-drop-err', 'style': 'width:100%' }, [ 'Last attempt: ' + st.jellyfin_error ]) : '',
					(a.id == 'plex' && st && st.plex_off) || (a.id == 'jellyfin' && st && !st.jellyfin) ? ''
						: E('a', { 'class': 'btn ' + ((a.id == 'plex' && st && st.plex_claimed === false) ? 'cbi-button' : 'cbi-button-action'), 'href': a.url(), 'target': '_blank' }, [ 'Open ' + a.title ])
				] });
		}));
	},

	render() {
		const holder = E('div', {}, [ this.cards(null) ]);
		const note = E('div', {});
		const check = () => apps.status().then((st) => {
			holder.replaceChildren(this.cards(st));
			note.replaceChildren(st && st.setup ? E('div', { 'class': 'alert-message notice' }, [
				'The Pi is still finishing its first start (' + st.setup + '). The apps come up on their own in a few minutes; the router already works.' ]) : '');
		});
		this.refresh = check;
		check();
		poll.add(check, 10);

		return E('div', {}, [
			E('p', { 'class': 'roam-intro' }, [ 'Apps hosted on this router\'s Raspberry Pi (' + apps.hostIP() + '). They are only reachable from your own Wi-Fi and Ethernet, not from the hotel/home network or the guest Wi-Fi.' ]),
			note,
			holder
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
