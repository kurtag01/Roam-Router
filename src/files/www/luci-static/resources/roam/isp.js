'use strict';
'require baseclass';
'require fs';
'require roam.company as company';

/* Who the Internet sees: the provider, or the VPN's exit once it is connected.
   /usr/libexec/roam/isp (Internet page and Dashboard) */

const VPN = { wgclient: 'WireGuard', teleport: 'UniFi Teleport' };

return baseclass.extend({
	/* what: 'status' (default) or 'refresh'; null if the router does not answer */
	get(what) {
		return L.resolveDefault(fs.exec_direct('/usr/libexec/roam/isp', [ what || 'status' ], 'json'), null);
	},

	vpn(i) { return VPN[i ? i.via : '']; },

	country(cc) {
		try { return new Intl.DisplayNames([ 'en' ], { type: 'region' }).of(cc); } catch (e) { return cc; }
	},

	/* "Proton VPN (server: Datacamp Limited)", "Ting" */
	who(i, short) {
		const c = company.of(i);
		if (!c) return i.provider || 'Unknown';
		if (!short && i.via == 'wgclient' && company.vpn() && i.provider) return E('span', {}, [ E('strong', {}, [ c.name ]), ' (server: ' + i.provider + ')' ]);
		return E('strong', {}, [ c.name ]);
	},

	/* The card's badge, or null for the usual icon. */
	badge(i) {
		const c = company.of(i);
		return c ? company.badge(c, i.logos) : null;
	},

	/* [label, text] rows for a small card */
	rows(i) {
		const label = this.vpn(i) ? 'VPN' : 'Provider';
		switch (i ? i.state : '') {
		case 'online':
			return [ [ label, this.who(i) ], [ 'Public IP', E('span', { 'class': 'roam-mono' }, [ i.ip ]) ] ];
		case 'checking': return [ [ label, 'Checking…' ] ];
		case 'vpn': return [ [ label, 'VPN connecting…' ] ];
		case 'failed': return [ [ label, 'Unknown' ] ];
		}
		return [];
	}
});
