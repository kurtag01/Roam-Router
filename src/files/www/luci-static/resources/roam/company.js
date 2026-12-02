'use strict';
'require baseclass';
'require uci';
'require fs';

/* Which company is behind the connection: the Internet provider, from the network's name;
   the VPN company, from the WireGuard configuration (its network's name is often that of
   a company renting out servers). Badge: the first letter, or a logo if the owner put one
   into /etc/roam/logos (<id>.svg or .png); none come with Roam. Names only identify. */

/* VPN companies. domains: of their servers' names. Only sure signs; else the owner picks. */
const VPNS = [
	[ 'proton', 'Proton VPN', [ 'protonvpn.net', 'protonvpn.com' ] ],
	[ 'pia', 'Private Internet Access', [ 'privacy.network', 'privateinternetaccess.com' ] ],
	[ 'mullvad', 'Mullvad VPN', [ 'mullvad.net' ] ],
	[ 'nordvpn', 'NordVPN', [ 'nordvpn.com' ] ],
	[ 'surfshark', 'Surfshark', [ 'surfshark.com' ] ],
	[ 'expressvpn', 'ExpressVPN', [ 'expressvpn.com' ] ],
	[ 'windscribe', 'Windscribe', [ 'windscribe.com', 'whiskergalaxy.com' ] ],
	[ 'ivpn', 'IVPN', [ 'ivpn.net' ] ],
	[ 'airvpn', 'AirVPN', [ 'airvpn.org', 'airservers.org' ] ],
	[ 'cyberghost', 'CyberGhost', [ 'cyberghostvpn.com' ] ],
	[ 'hideme', 'hide.me', [ 'hide.me', 'hideservers.net' ] ],
	[ 'torguard', 'TorGuard', [ 'torguard.com', 'torguard.org' ] ],
	[ 'own', 'My own server', [] ]
];
/* Internet providers under the name people know: [ id, name, network name ] */
const ISPS = [
	[ 'ting', 'Ting', /\bting\b/i ],
	[ 'xfinity', 'Xfinity (Comcast)', /\bcomcast\b/i ],
	[ 'spectrum', 'Spectrum', /\bcharter\b|\bspectrum\b/i ],
	[ 'att', 'AT&T', /\bat&t\b/i ],
	[ 'verizon', 'Verizon', /\bverizon\b/i ],
	[ 'tmobile', 'T-Mobile', /\bt-mobile\b/i ],
	[ 'cox', 'Cox', /\bcox communications\b/i ],
	[ 'centurylink', 'CenturyLink / Quantum Fiber', /\bcenturylink\b|\bqwest\b|\blumen\b/i ],
	[ 'frontier', 'Frontier', /\bfrontier communications\b/i ],
	[ 'optimum', 'Optimum', /\bcablevision\b|\baltice usa\b|\bcsc holdings\b/i ],
	[ 'googlefiber', 'Google Fiber', /\bgoogle fiber\b/i ],
	[ 'starlink', 'Starlink', /\bspacex\b|\bstarlink\b/i ],
	[ 'mediacom', 'Mediacom', /\bmediacom\b/i ],
	[ 'windstream', 'Windstream', /\bwindstream\b/i ],
	[ 'ziply', 'Ziply Fiber', /\bziply\b/i ]
];
const LEGAL = /[ ,]+(inc|llc|ltd|limited|corp|corporation|company|co|gmbh|ag|sa|s\.a|bv|b\.v|plc|ab|as|oy|srl|pty)\.?(?=$|[ ,])/ig;

const logos = {};   // file name -> Promise of an object URL

function letter(name) { const m = String(name || '').match(/[\p{L}\p{N}]/u); return m ? m[0].toUpperCase() : '?'; }
function hue(id) { let h = 0; for (const c of String(id)) h = (h * 31 + c.codePointAt(0)) % 360; return h; }

return baseclass.extend({
	vpns: VPNS,

	/* Told apart by the configuration itself; null if not sure. */
	guessVpn() {
		const host = (uci.get('network', 'wgclient_peer', 'endpoint_host') || '').toLowerCase();
		for (const v of VPNS)
			if (v[2].some((d) => host == d || host.endsWith('.' + d))) return v;
		/* Proton's own IPv6 range, in every file that has IPv6. */
		const a = L.toArray(uci.get('network', 'wgclient', 'addresses')).concat(L.toArray(uci.get('network', 'wgclient', 'dns')));
		if (a.some((x) => /^2a07:b944:/i.test(x))) return VPNS[0];
		return null;
	},

	/* { id, name, chosen } or null */
	vpn() {
		const c = uci.get('roam', 'main', 'vpn_company');
		const v = c ? VPNS.filter((x) => x[0] == c)[0] : this.guessVpn();
		return v ? { id: v[0], name: v[1], chosen: !!c } : null;
	},

	/* From the comments in a configuration file. */
	fromFile(text) {
		return /^\s*#.*\b(NetShield|VPN Accelerator|Moderate NAT)\b/mi.test(text) ? 'proton' : null;
	},

	isp(network) {
		if (!network) return null;
		for (const i of ISPS) if (i[2].test(network)) return { id: i[0], name: i[1] };
		const name = network.replace(LEGAL, '').replace(/[ ,.]+$/, '') || network;
		return { id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''), name: name };
	},

	/* The company for an answer of /usr/libexec/roam/isp, or null. */
	of(i) {
		if (!i || i.state != 'online') return null;
		return (i.via == 'wgclient' && this.vpn()) || this.isp(i.provider);
	},

	/* Badge for a card's icon place. files: names in /etc/roam/logos. */
	badge(company, files) {
		const el = E('div', { 'class': 'roam-ico roam-badge', 'title': company.name, 'data-company': company.id,
			'style': '--roam-hue:' + hue(company.id) }, [ letter(company.name) ]);
		const f = [ company.id + '.svg', company.id + '.png' ].filter((x) => (files || []).indexOf(x) >= 0)[0];
		if (f) {
			logos[f] = logos[f] || fs.read_direct('/etc/roam/logos/' + f, 'blob')
				.then((b) => URL.createObjectURL(new Blob([ b ], { type: /svg$/.test(f) ? 'image/svg+xml' : 'image/png' })))
				.catch(() => null);
			logos[f].then((url) => {
				if (!url) return;
				const img = E('img', { 'src': url, 'alt': company.name, 'width': 26, 'height': 26 });
				img.addEventListener('error', () => { el.classList.remove('roam-logo'); el.textContent = letter(company.name); });
				el.classList.add('roam-logo');
				el.replaceChildren(img);
			});
		}
		return el;
	}
});
