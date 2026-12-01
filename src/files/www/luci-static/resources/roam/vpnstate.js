'use strict';
'require baseclass';
'require fs';
'require roam.common as rc';

/* VPN state shared by the VPN page and the Dashboard, and the messages that say whether
   a VPN connected. Applying a change reloads the page, so a connection attempt is
   remembered in this browser tab (sessionStorage). */

const KEY = 'roam-vpn-attempt';
const NAMES = { wgclient: 'WireGuard', teleport: 'UniFi Teleport' };
const LIMIT = { wgclient: 45, teleport: 75 };   /* seconds until an attempt counts as failed */
const FORGET = 1800;
let wasLive = {}, quiet = false, shown = null;

function load() {
	try { return JSON.parse(window.sessionStorage.getItem(KEY)); } catch (e) { return null; }
}
function store(a) {
	try { a ? window.sessionStorage.setItem(KEY, JSON.stringify(a)) : window.sessionStorage.removeItem(KEY); } catch (e) {}
}
/* Only the newest VPN message stays on the page. */
function say(msg, type) {
	if (shown && shown.parentNode) shown.parentNode.removeChild(shown);
	shown = rc.note(msg, type);
}
function elapsed(a) { return Math.max(0, Math.round((Date.now() - a.t) / 1000)); }

return baseclass.extend({
	/* -> the router's answer, or null if it did not answer. */
	status() {
		return L.resolveDefault(fs.exec_direct('/usr/libexec/roam/vpn-status', [], 'json'), null)
			.then((s) => (s && typeof(s) == 'object' && s.now) ? s : null);
	},

	live(name, st) {
		const v = st && st[name];
		if (!v || !v.on || !v.up) return false;
		if (name == 'teleport') return v.state == 'connected';
		return v.handshake > 0 && (st.now - v.handshake) < 180;
	},

	/* The VPN is being switched on (or, without a name, off/changed): call before applying. */
	begin(name) {
		quiet = true;
		store(name ? { n: name, t: Date.now() } : null);
	},

	/* Why a VPN that is on is not connected, in words. */
	reason(name, st) {
		const v = st[name] || {};
		if (!st.uplink) return 'This router has no Internet connection. Check the Internet page.';
		if (st.portal == 'portal') return 'The network wants you to sign in first. Use the sign-in button on the Dashboard.';
		if (name == 'teleport') {
			if (v.state == 'refused') return 'Your UniFi gateway no longer accepts this router. Add a new invite link.';
			if (v.state == 'error') return /\b4\d\d\b|ACCESS_GRANTED|invite/i.test(v.error || '')
				? 'The UniFi cloud refused the connection; the invite link may have been used already or expired.'
				: 'It reported: ' + (v.error || 'unknown error') + '.';
			if (v.state == 'handshake' || v.state == 'unhealthy')
				return 'Your UniFi gateway was found, but no working path to it. Teleport often cannot connect from inside the home network it leads to.';
			return 'The UniFi cloud has not answered yet.';
		}
		if (!v.up) return 'The tunnel could not start. The server\'s name may not be found, or a setting in the configuration is wrong.';
		return 'The VPN server has not answered. Check the server address, port and keys; this network may also block VPNs.';
	},

	/* Text for a card while its VPN is connecting, or null. */
	progress(name, st) {
		const a = load();
		if (!st || !st[name] || !st[name].on || this.live(name, st)) return null;
		if (a && a.n == name && !a.failed) return { text: (a.lost ? 'Connection lost. Reconnecting' : 'Connecting') + '… ' + elapsed(a) + ' s', failed: false };
		if (a && a.n == name) return { text: 'Not connected. ' + this.reason(name, st) + ' Roam keeps trying.', failed: true };
		return null;
	},

	/* Compare with the attempt in progress and tell the user what came of it. */
	track(st) {
		if (!st) return;
		Object.keys(NAMES).forEach((n) => {
			const v = st[n] || {}, up = this.live(n, st), on = !!v.on;
			let a = load();
			if (a && a.n == n) {
				const t = elapsed(a);
				/* Right after a change, the old tunnel may still be there for a moment. */
				const isNew = a.lost || v.uptime <= t + 3 || t > 20;
				/* A refusal (reported since the attempt began) needs no waiting. */
				const gaveUp = n == 'teleport' && (v.state == 'refused' || v.state == 'error') && st.now - (v.updated || 0) <= t;
				if (t > FORGET || (!on && t > 20)) store(a = null);
				else if (up && isNew) {
					say(NAMES[n] + (a.lost ? ' is connected again.' : ' is connected. Your traffic is protected.'), 'info');
					store(a = null);
				} else if (!up && on && !a.failed && (t >= LIMIT[n] || gaveUp)) {
					say(NAMES[n] + ' did not connect. ' + this.reason(n, st) + (gaveUp ? '' : ' Roam keeps trying.'), 'warning');
					a.failed = true;
					store(a);
				}
			} else if (!a && on && wasLive[n] && !up && !quiet && !(n == 'wgclient' && v.up && !v.keepalive)) {
				say(NAMES[n] + ' lost its connection. Reconnecting…', 'warning');
				store({ n: n, t: Date.now(), lost: true });
			}
			wasLive[n] = up;
		});
	}
});
