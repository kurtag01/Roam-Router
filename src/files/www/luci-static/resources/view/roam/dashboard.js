'use strict';
'require view';
'require network';
'require rpc';
'require uci';
'require poll';
'require fs';
'require ui';
'require roam.common as rc';
'require roam.apps as apps';
'require roam.vpnstate as vs';
'require roam.isp as isp';

const callSystemInfo = rpc.declare({ object: 'system', method: 'info' });
const callBoard = rpc.declare({ object: 'system', method: 'board' });
const callLeases = rpc.declare({ object: 'luci-rpc', method: 'getDHCPLeases', expect: { '': {} } });
const PORTAL = '/usr/libexec/roam/portal';
const SIGNIN_PAGE = 'http://neverssl.com';

const UPLINKS = {
	wan: 'Ethernet', wwan: 'Repeater', tether: 'USB tethering', tether_ios: 'iPhone tethering', wgclient: 'WireGuard VPN', teleport: 'UniFi Teleport'
};

return view.extend({
	load() {
		return Promise.all([
			network.getNetworks(),
			network.getWifiNetworks(),
			network.getWANNetworks(),
			L.resolveDefault(callSystemInfo(), {}),
			L.resolveDefault(callBoard(), {}),
			L.resolveDefault(callLeases(), {}),
			uci.load([ 'wireless', 'system', 'network', 'roam' ]),
			vs.status(),
			isp.get()
		]).then((r) => {
			const wifis = r[1];
			return Promise.all([
				Promise.all(wifis.map((w) => L.resolveDefault(w.getAssocList(), []))),
				L.resolveDefault(fs.read('/tmp/run/roam-portal.json'), '').then((t) => { try { return JSON.parse(t) || {}; } catch (e) { return {}; } })
			]).then((x) => {
				r.push(x[0], x[1]);
				return r;
			});
		});
	},

	renderCards(data) {
		const nets = data[0], wifis = data[1], wans = data[2], info = data[3], board = data[4], leases = data[5], vpn = data[7], provider = data[8], assoc = data[9], portal = data[10] || {};
		const byName = {};
		nets.forEach((n) => byName[n.getName()] = n);

		/* ---- Internet ---- */
		const wan = wans.filter((n) => n.getName() != 'wgclient' && n.getName() != 'teleport')[0] || wans[0];
		let inet;
		if (wan) {
			const name = wan.getName();
			let via = UPLINKS[name] || name;
			if (name == 'wwan') {
				const sta = wifis.filter((w) => w.getMode() == 'sta' && w.isUp())[0];
				if (sta && sta.getActiveSSID()) via += ' · ' + sta.getActiveSSID();
			}
			const signin = this.portalBox(portal);
			const blocked = portal.state == 'portal' || portal.state == 'offline' || portal.signin_ip;
			inet = rc.card({ icon: 'globe', badge: isp.badge(provider), title: 'Internet', pill: portal.signin_ip ? 'Signing in' : portal.state == 'portal' ? 'Sign-in needed' : portal.state == 'offline' ? 'No Internet' : 'Connected',
				pillClass: blocked ? 'warn' : 'ok', body: [
				E('div', { 'class': 'roam-big', 'style': 'margin-bottom:10px' }, [ via ]),
				signin,
				rc.kv(isp.rows(provider).concat([
					[ 'Local IP', wan.getIPAddr() ],
					[ 'Gateway', wan.getGatewayAddr() ],
					[ 'DNS', (wan.getDNSAddrs() || []).join(', ') ]
				]))
			], actions: [ E('a', { 'class': 'btn cbi-button', 'href': L.url('admin/roam/internet') }, [ 'Manage' ]) ] });
		} else {
			inet = rc.card({ icon: 'globe', off: true, title: 'Internet', pill: 'Not connected', pillClass: 'bad', body: [
				E('p', { 'class': 'roam-muted' }, [ 'Connect to a Wi-Fi network (Repeater), plug in a phone for tethering, or switch the Ethernet port to Internet mode.' ])
			], actions: [ E('a', { 'class': 'btn cbi-button-action', 'href': L.url('admin/roam/internet') }, [ 'Connect to Internet' ]) ] });
		}

		/* ---- Wi-Fi ---- */
		const aps = wifis.filter((w) => w.getMode() == 'ap' && !w.isDisabled());
		const apRows = aps.map((w) => E('li', {}, [
			E('span', { 'class': 'grow' }, [ E('strong', {}, [ w.getActiveSSID() || w.getSSID() || '?' ]),
				E('span', { 'class': 'roam-muted roam-small' }, [ ({ guest: 'Guest · ', iot: 'Smart devices · ' }[w.getNetworkNames()[0]] || '') + (w.getActiveBSSID() || '') ]) ]),
			E('span', { 'class': 'roam-pill ' + (w.isUp() ? 'ok' : 'warn') }, [ w.isUp() ? 'On' : 'Starting' ])
		]));
		const apKey = uci.get('wireless', 'ap', 'key') || '';
		/* First start: Wi-Fi is off until the owner sets it up (never on with the setup password). */
		const setup = uci.get('wireless', 'ap', 'disabled') == '1' && apKey == 'roam-pi-setup';
		const defKey = !setup && apKey == 'roam-pi-setup';
		const tmpKey = apKey != '' && apKey == uci.get('roam', 'main', 'wifi_setup_key');
		/* A Pi 3/4/5 without a USB adapter: the built-in Wi-Fi only connects to networks. */
		const noRadio = rc.noBroadcastRadio();
		const wifiCard = rc.card({ icon: 'wifi', title: 'Wi-Fi', off: !aps.length, pill: aps.length ? aps.length + ' network' + (aps.length > 1 ? 's' : '') : (noRadio ? 'No adapter' : 'Off'),
			pillClass: aps.length ? 'ok' : 'warn', body: [
				noRadio ? E('p', { 'class': 'roam-muted' }, [ 'Plug in a USB Wi-Fi adapter to broadcast your Wi-Fi. The Pi\'s built-in Wi-Fi only connects to networks.' ]) :
				setup ? E('p', { 'class': 'roam-muted' }, [ 'Wi-Fi is off until you set it up with your own name and password.' ]) : '',
				aps.length ? E('ul', { 'class': 'roam-list' }, apRows) : ((setup || noRadio) ? '' : E('p', { 'class': 'roam-muted' }, [ 'No Wi-Fi network is being broadcast.' ])),
				defKey ? E('div', { 'class': 'alert-message warning', 'style': 'margin:12px 0 0' }, [ 'The Wi-Fi password is still the default. Change it on the Wireless page.' ]) : '',
				tmpKey ? E('div', { 'class': 'alert-message warning', 'style': 'margin:12px 0 0' }, [ 'Wi-Fi still uses its first-start password (roam-wifi.txt on the SD card). Choose your own on the Wireless page.' ]) : ''
			], actions: [ (setup && !noRadio) ? E('a', { 'class': 'btn cbi-button-action', 'href': L.url('admin/roam/wireless') }, [ 'Set up Wi-Fi' ])
				: E('a', { 'class': 'btn cbi-button', 'href': L.url('admin/roam/wireless') }, [ 'Manage' ]) ] });

		/* ---- Clients ---- */
		let wifiClients = 0;
		wifis.forEach((w, i) => { if (w.getMode() == 'ap') wifiClients += (assoc[i] || []).length; });
		const nLeases = (leases.dhcp_leases || []).length;
		const clientCard = rc.card({ icon: 'users', title: 'Clients', body: [
			E('div', { 'class': 'roam-big' }, [ String(wifiClients) ]),
			E('div', { 'class': 'roam-muted', 'style': 'margin-bottom:10px' }, [ 'connected over Wi-Fi' ]),
			rc.kv([ [ 'Devices with an address (DHCP)', String(nLeases) ] ])
		], actions: [ E('a', { 'class': 'btn cbi-button', 'href': L.url('admin/roam/clients') }, [ 'View clients' ]) ] });

		/* ---- VPN ---- */
		const wg = byName.wgclient;
		const wgOn = wg && uci.get('network', 'wgclient', 'disabled') != '1';
		let wgLive = wgOn && vs.live('wgclient', vpn);
		let vpnText = !wg ? 'Import a WireGuard configuration from your VPN provider to route all traffic through it.'
			: (wgLive ? 'All traffic leaves through the WireGuard tunnel.' : (wgOn ? 'Waiting for the VPN server to answer.' : 'The WireGuard tunnel is off.'));
		let vpnOn = wgOn, vpnSet = !!wg;
		/* UniFi Teleport (experimental), when it is the VPN in use */
		const tp = byName.teleport;
		if (tp && uci.get('network', 'teleport', 'disabled') != '1') {
			vpnOn = vpnSet = true;
			const tps = (vpn && vpn.teleport) || {};
			wgLive = vs.live('teleport', vpn);
			vpnText = wgLive ? 'All traffic goes through your home UniFi gateway' + (tps.console ? ' (' + tps.console + ')' : '') + ' with UniFi Teleport.'
				: 'UniFi Teleport is connecting to your home gateway.';
		} else if (tp && !wgOn) vpnSet = true;
		const vpnCard = rc.card({ icon: 'shield', title: 'VPN', off: !wgLive,
			pill: !vpnSet ? 'Not set up' : (wgLive ? 'Protected' : (vpnOn ? 'Connecting' : 'Off')),
			pillClass: !vpnSet ? '' : (wgLive ? 'ok' : (vpnOn ? 'warn' : '')), body: [
				E('p', { 'class': 'roam-muted' }, [ (tp && !vpnOn) ? 'The VPN is off.' : vpnText ]),
				uci.get('roam', 'main', 'killswitch') == '1' ? E('p', { 'class': 'roam-small' }, [ E('span', { 'class': 'roam-pill ' + (wgLive ? 'ok' : 'warn') }, [ wgLive ? 'Kill switch on' : 'Kill switch on \u2013 devices offline until VPN connects' ]) ]) : ''
			], actions: [ E('a', { 'class': 'btn cbi-button', 'href': L.url('admin/roam/vpn') }, [ 'Manage' ]) ] });

		/* ---- System ---- */
		const mem = info.memory || {};
		const memPct = mem.total ? Math.round(100 * (mem.total - (mem.available || mem.free)) / mem.total) : 0;
		const load = (info.load || [0])[0] / 65536;
		const sysCard = rc.card({ icon: 'cpu', title: 'System', body: [
			rc.kv([
				[ 'Hostname', board.hostname ],
				[ 'Model', board.model ],
				[ 'Firmware', (this.upd && this.upd.current) ? 'Roam ' + this.upd.current + ' (OpenWrt ' + (this.upd.openwrt_current || '?') + ')'
					: (board.release ? board.release.description : null) ],
				[ 'Uptime', rc.duration(info.uptime) ],
				[ 'Load', load.toFixed(2) ],
				[ 'Memory', memPct + '% used' ]
			]),
			E('div', { 'class': 'roam-bar' }, [ E('span', { 'style': 'width:' + memPct + '%' }) ]),
			(this.upd && this.upd.newer === true) ? E('div', { 'class': 'alert-message notice', 'style': 'margin:12px 0 0' }, [
				'Roam ' + this.upd.latest + ' is available. ', E('a', { 'href': L.url('admin/roam/update') }, [ 'See Updates' ]) ]) : ''
		], actions: [ E('a', { 'class': 'btn cbi-button', 'href': L.url('admin/roam/system') }, [ 'Manage' ]),
			E('a', { 'class': 'btn cbi-button', 'href': L.url('admin/roam/update') }, [ 'Updates' ]) ] });

		/* ---- Apps (Roam host only) ---- */
		const cards = [ inet, wifiCard, clientCard, vpnCard ];
		if (apps.enabled()) cards.push(apps.card(this.appStatus));
		cards.push(sysCard);

		return E('div', { 'class': 'roam-grid' }, cards);
	},

	render(data) {
		this.appStatus = null;
		this.upd = null;
		L.resolveDefault(fs.exec_direct('/usr/libexec/roam/update', [ 'cached' ], 'json'), null).then((u) => {
			this.upd = u; holder.replaceChildren(this.renderCards(last));
		});
		const holder = E('div', {}, [ this.renderCards(data) ]);
		let last = data;

		if (apps.enabled()) {
			const check = () => apps.status().then((st) => {
				this.appStatus = st;
				holder.replaceChildren(this.renderCards(last));
			});
			check();
			poll.add(check, 15);
		}

		poll.add(() => {
			/* Wait for the new data: without it, every update would show the previous one. */
			return Promise.resolve(network.flushCache()).then(() => this.load()).then((d) => {
				last = d; vs.track(d[7]); holder.replaceChildren(this.renderCards(d));
			});
		}, 5);

		return E('div', {}, [
			E('p', { 'class': 'roam-intro' }, [ 'Your travel router at a glance. Everything here updates automatically.' ]),
			holder
		]);
	},

	/* Hotel sign-in pages (see /usr/libexec/roam/portal). */
	portalBox(st) {
		const me = window.roamClientIP || '';
		const fresh = st.checked && (Date.now() / 1000 - st.checked) < 900;
		if (st.signin_ip) {
			const left = Math.max(0, Math.round((st.signin_until - Date.now() / 1000) / 60));
			return E('div', { 'class': 'roam-alert', 'role': 'status' }, [
				E('strong', {}, [ st.signin_ip == me ? 'Sign in on this device now' : 'Sign-in mode is on for ' + st.signin_ip ]),
				E('p', { 'class': 'roam-small' }, [ 'Open any web page and the network\'s sign-in page appears (if it does not, use the button). Protection comes back on by itself as soon as you are signed in, or in ' + left + ' min.' ]),
				E('div', { 'class': 'roam-actions', 'style': 'margin-top:8px' }, [
					E('a', { 'class': 'btn cbi-button-action', 'href': SIGNIN_PAGE, 'target': '_blank', 'rel': 'noopener' }, [ 'Open sign-in page' ]),
					E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, () => fs.exec(PORTAL, [ 'end' ])) }, [ 'Done / cancel' ])
				])
			]);
		}
		if (!fresh || (st.state != 'portal' && st.state != 'offline')) return '';
		return E('div', { 'class': 'roam-alert', 'role': 'status' }, [
			E('strong', {}, [ st.state == 'portal' ? 'This network needs a sign-in' : 'Connected, but the Internet cannot be reached' ]),
			E('p', { 'class': 'roam-small' }, [ st.state == 'portal'
				? 'Hotel and airport networks show a sign-in page' + (st.portal ? ' (' + st.portal + ')' : '') + ' before they let you out. Your VPN cannot connect until then.'
				: 'If this network has a sign-in page, sign in here. Otherwise the network itself may be down.',
				' Sign-in lets only this device past the VPN and kill switch for up to 10 minutes; everything else stays protected.' ]),
			E('div', { 'class': 'roam-actions', 'style': 'margin-top:8px' }, [
				E('button', { 'class': 'btn cbi-button-action', 'click': ui.createHandlerFn(this, () => {
					if (!/^\d+\.\d+\.\d+\.\d+$/.test(me))
						return rc.note('Open this page at http://' + (uci.get('network', 'lan', 'ipaddr') || '192.168.8.1') + ' (not by name or IPv6) and try again.', 'warning');
					return fs.exec(PORTAL, [ 'signin', me ]).then((r) => {
						if (r.code != 0) return rc.note((r.stderr || 'Sign-in mode could not start.').trim(), 'danger');
						return L.resolveDefault(fs.read('/tmp/run/roam-portal.json'), '').then(() => location.reload());
					});
				}) }, [ 'Sign in on this device' ]),
				E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, () => fs.exec(PORTAL, [ 'check' ])) }, [ 'Check again' ])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
