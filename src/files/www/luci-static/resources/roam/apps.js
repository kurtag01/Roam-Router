'use strict';
'require baseclass';
'require fs';
'require uci';
'require roam.common as rc';

/* Apps hosted next to the router on the Roam host (Raspberry Pi OS + Docker).
   Only used when the router runs as a container (roam.main.container = 1).
   Status comes from the router itself (/usr/libexec/roam/app-status), so it works
   over HTTPS and from any client. */

const APPS = [
	{ id: 'games', icon: 'games', title: 'Games', name: 'RomM game library',
	  url: () => 'http://games.lan/', alt: (ip) => 'http://' + ip + '/',
	  text: 'Your game library. Open it on any phone, tablet or laptop connected to this router and play right in the browser (keyboard, touch, or a controller paired with that device).' },
	{ id: 'plex', icon: 'plex', title: 'Plex', name: 'Plex Media Server',
	  url: () => 'http://plex.lan:32400/web', alt: (ip) => 'http://' + ip + ':32400/web',
	  text: 'Movies, TV and music from the "media" folder. Use the Plex app or a browser on any device connected to this router.' },
	{ id: 'jellyfin', icon: 'film', title: 'Jellyfin', name: 'Jellyfin media server',
	  url: () => 'http://jellyfin.lan:8096/', alt: (ip) => 'http://' + ip + ':8096/',
	  text: 'The same "media" folder, without an online account: works with no Internet at all. Use the Jellyfin app or a browser on any device connected to this router.' },
	{ id: 'photos', icon: 'image', title: 'Roam-Photos', name: 'Roam-Photos (Immich)',
	  url: () => 'http://photos.lan:2283/', alt: (ip) => 'http://' + ip + ':2283/',
	  text: 'Your own photo cloud: the Immich app on your phone backs up photos and videos to a USB drive on this router, instead of iCloud or Google Photos.' }
];

/* Roam-Photos' report from the Pi: { state, error, step, setup, drive: {...}, power: {...} } */
function ph(st) { return (st && st.photos_status) || {}; }

return baseclass.extend({
	APPS: APPS,

	enabled() {
		return uci.get('roam', 'main', 'container') == '1';
	},

	hostIP() {
		return uci.get('roam', 'main', 'host_ip') || '192.168.8.2';
	},

	/* Buttons and first links open the Pi's address: the .lan names need the router's DNS,
	   which a device's VPN, iCloud Private Relay or the browser's own secure DNS bypass. */
	open(a) {
		return a.alt(this.hostIP());
	},

	/* -> { host: bool, games: bool, plex: bool, jellyfin: bool, jellyfin_state, setup: 'text while the host is still setting up' } */
	status() {
		return L.resolveDefault(fs.exec_direct('/usr/libexec/roam/app-status', [], 'json'), null)
			.then((s) => s || { error: true });
	},

	/* Pill text/class for one app. st == null: not checked yet. */
	pill(st, id) {
		if (!st) return [ 'Checking…', '' ];
		if (id == 'plex' && st.plex_link == 'linking') return [ 'Linking…', 'warn' ];
		if (id == 'plex' && st.plex_off) return [ 'Off until linked', '' ];
		if (id == 'plex' && st.plex && st.plex_claimed === false) return [ 'Not linked', 'warn' ];
		if (id == 'jellyfin' && st.jellyfin_state == 'starting') return [ 'Starting…', 'warn' ];
		if (id == 'jellyfin' && !st.jellyfin && (st.jellyfin_state == 'off' || st.jellyfin_state == 'failed' || st.jellyfin_state == 'unknown')) return [ 'Off', '' ];
		if (id == 'photos' && ph(st).state == 'starting') return [ 'Starting…', 'warn' ];
		if (id == 'photos' && !st.photos && ph(st).state == 'missing') return [ 'USB drive missing', 'bad' ];
		if (id == 'photos' && !st.photos && [ 'on', 'starting', 'missing' ].indexOf(ph(st).state || 'off') < 0) return [ 'Off', '' ];
		if (st[id]) return [ 'Running', 'ok' ];
		if (st.setup) return [ 'Setting up', 'warn' ];
		if (st.error || !st.host) return [ 'Host offline', 'bad' ];
		return [ 'Starting / stopped', 'warn' ];
	},

	/* Compact list for the Dashboard card. */
	/* An address: a link while the app runs, plain text otherwise (a link to an app that is
	   off or still starting only leads to "server not found"). */
	addr(st, a, url, text, cls) {
		return (st && st[a.id]) ? E('a', { 'href': url, 'target': '_blank', 'class': cls || '' }, [ text ])
			: E('span', { 'class': cls || '' }, [ text ]);
	},

	list(st) {
		const ip = this.hostIP();
		return E('ul', { 'class': 'roam-list' }, APPS.map((a) => {
			const p = this.pill(st, a.id);
			return E('li', {}, [
				E('span', { 'class': 'roam-ico sm' + (st && st[a.id] ? '' : ' off') }, [ rc.icon(a.icon, 16) ]),
				E('span', { 'class': 'grow' }, [
					E('strong', {}, [ a.title ]),
					E('span', { 'class': 'roam-small' }, [ this.addr(st, a, a.alt(ip), a.alt(ip).replace(/^http:\/\//, '').replace(/\/$/, '')) ]),
					E('span', { 'class': 'roam-muted roam-small' }, [ 'or ' + a.url().replace(/^http:\/\//, '').replace(/\/$/, '') ])
				]),
				E('span', { 'class': 'roam-pill ' + p[1] }, [ p[0] ])
			]);
		}));
	},

	ph: ph,

	/* Apps the owner left off (Plex not linked, Jellyfin or Roam-Photos not turned on) are not "missing". */
	isOff(st, id) {
		return !!st && ((id == 'plex' && st.plex_off) || ((id == 'jellyfin' || id == 'photos') && this.pill(st, id)[0] == 'Off'));
	},

	/* Dashboard card. */
	card(st) {
		const used = st ? APPS.filter((a) => !this.isOff(st, a.id)) : APPS;
		const n = st ? used.filter((a) => st[a.id]).length : 0;
		return rc.card({ icon: 'games', title: 'Apps', off: !n,
			pill: !st ? 'Checking…' : (n == used.length ? 'All running' : (st.setup ? 'Setting up' : n + ' of ' + used.length + ' running')),
			pillClass: !st ? '' : (n == used.length ? 'ok' : 'warn'),
			body: [
				this.list(st),
				st && st.setup ? E('p', { 'class': 'roam-muted roam-small', 'style': 'margin:10px 0 0' }, [ 'First start: ' + st.setup ]) : '',
				st && (st.plex_off || (st.plex && st.plex_claimed === false)) ? E('p', { 'class': 'roam-small', 'style': 'margin:10px 0 0' }, [
					'Plex is off until you link it to your Plex account. ', E('a', { 'href': L.url('admin/roam/apps') }, [ 'Link it on the Apps page' ]), '.' ]) : '',
				st && this.isOff(st, 'jellyfin') ? E('p', { 'class': 'roam-small', 'style': 'margin:10px 0 0' }, [
					'Jellyfin is off. ', E('a', { 'href': L.url('admin/roam/apps') }, [ 'Turn it on on the Apps page' ]), ' if you want it.' ]) : '',
				st && this.isOff(st, 'photos') ? E('p', { 'class': 'roam-small', 'style': 'margin:10px 0 0' }, [
					'Roam-Photos (your own photo backup) is off. ', E('a', { 'href': L.url('admin/roam/apps') }, [ 'Turn it on on the Apps page' ]), ' if you want it.' ]) : '',
				st && ph(st).state == 'missing' ? E('p', { 'class': 'roam-small roam-drop-err', 'style': 'margin:10px 0 0' }, [
					'Roam-Photos is waiting for its USB drive. Plug it in, then restart the Pi or turn Roam-Photos off and on.' ]) : '',
				E('p', { 'class': 'roam-muted roam-small', 'style': 'margin:10px 0 0' }, [ 'Open these from any device on this router\'s Wi-Fi or Ethernet.' ])
			],
			/* Open buttons only for apps that are running. */
			actions: APPS.filter((a) => st && st[a.id]).map((a, i) =>
				E('a', { 'class': 'btn ' + (i ? 'cbi-button' : 'cbi-button-action'), 'href': this.open(a), 'target': '_blank' }, [ a.id == 'games' ? 'Play games' : 'Open ' + a.title ])
			).concat([ E('a', { 'class': 'btn cbi-button', 'href': L.url('admin/roam/apps') }, [ 'Details' ]) ]) });
	}
});
