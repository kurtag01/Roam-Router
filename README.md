# Roam: OpenWrt travel router for Raspberry Pi 5, 4 and 3

Stock **OpenWrt 25.12.6** (same packages, kernel and security updates as the official
image) with a simpler, card-based web interface laid out like a commercial travel router.
The full OpenWrt interface (LuCI) is still there,
under **Advanced Settings** in the sidebar.

**Download:** the newest images are on the [Releases page](https://github.com/kurtag01/Roam-Router/releases/latest):
- `roam-host-<version>.img.xz`: Pi 4 or Pi 5 as router **plus Games (RomM), Plex and Jellyfin**. Flash to an SD card ([Roam host](#roam-host-router--games--plex-on-raspberry-pi-os)).
- `roam-<version>-rpi5-factory.img.gz`: Pi 5 as a router only. Flash to an SD card. See [Raspberry Pi 5](#raspberry-pi-5).
- `roam-<version>-rpi4-factory.img.gz`: Pi 4 as a router only. Flash to an SD card.
- `roam-<version>-rpi3-factory.img.gz`: Pi 3 as a router only. Flash to an SD card. See [Supported boards](#supported-boards).

Installed routers update themselves from the same page: see [Updates](#updates).

## Supported boards

| Board | Router only | Router + Games + Plex | Notes |
|---|---|---|---|
| Pi 5 | Yes | Yes | 4 GB model tested. Needs a 5 V / 5 A power supply. See [Raspberry Pi 5](#raspberry-pi-5). |
| CM5 | Same image as the Pi 5 | Not tested | Not tested. |
| Pi 4 | Yes | Yes | 8 GB model tested. |
| Pi 3 Model B | Yes | No (1 GB RAM) | Tested. 2.4 GHz built-in Wi-Fi, 100 Mbps Ethernet. |
| Pi 3B+ | Same image as the Pi 3 | No | Not tested. 2.4 and 5 GHz built-in Wi-Fi. |
| Pi 3A+, Zero 2 W | Same image as the Pi 3 | No | Not tested. No Ethernet port: set up over Wi-Fi. |
| Pi 2 v1.2 | Same image as the Pi 3 | No | Not tested. No built-in Wi-Fi: needs a USB adapter to broadcast. |

**The Pi's built-in Wi-Fi does one job only** (it cannot reliably broadcast and join a
network at the same time):
- **Pi 3, 4 and 5:** it joins the hotel's Wi-Fi, and a **USB Wi-Fi adapter broadcasts
  yours**. Without an adapter there is no Wi-Fi network: connect by Ethernet.
- **Pi Zero 2 W and 3A+** (no Ethernet port): it broadcasts your Wi-Fi, and a USB adapter
  joins the hotel's. Without an adapter, the Internet comes from a USB-tethered phone.

All routers use `192.168.8.1`, so connect a computer to only one of them at a time.

**Tested on a Pi 3 Model B Rev 1.2** (1.0.9 test image, 2026-12-01), with a Netgear A8000
broadcasting on 5 GHz:
- **Start:** first-run password, Ethernet and Repeater worked; no low-voltage reports, about 51 °C, about 60 MB of RAM in use.
- **Speed:** Internet through the built-in 2.4 GHz Wi-Fi about 30 Mbps, with the processor mostly idle (link rate 65–72 Mbps). Ethernet about 88 Mbps.
- **Updates:** the upgrade check accepted the Pi 3 image and refused the Pi 4 image.
- **Not tested:** devices on its Wi-Fi, VPN speed, ad blocking and banIP, a restart, and a real update.

## Raspberry Pi 5

Tested on a **Pi 5 4 GB** (2026-12-01/02) with an official-spec 5 V / 5 A power supply (a weaker one caused under-voltage and hangs):
- **Router only** (`rpi5` image): first start, Ethernet, Repeater, WireGuard VPN, and restoring the settings of a Pi 4 all worked.
- **Router + Games + Plex** (host image): the router container, Repeater, VPN, RomM and Plex all worked. The image sets what the Pi 5 needs automatically: the 4 KB-page kernel (`kernel=kernel8.img`; OpenWrt does not run on the Pi 5's default 16 KB-page kernel) and the PCIe connector.
- **Jellyfin** (host image, 2026-12-04): turned on from the Apps page with a new account (up in about 25 s); the account, the three libraries and LAN-only listening checked; while it set up and restarted, it wasn't reachable from the LAN, and attempts from the LAN to create an account were refused. Off, on again and restarts of the apps kept the chosen state.
- **Your own Wi-Fi needs a USB Wi-Fi adapter** (see [USB Wi-Fi adapters](#usb-wi-fi-adapters)), as on the Pi 4: the built-in radio only joins networks. Tested 2026-12-04: with both jobs on the built-in radio the access point never started, or the chip dropped the hotel connection when it did.

**PCIe HATs** (for example a HAT with a 2.5 Gb Ethernet port and an M.2 Wi-Fi slot): the `rpi5` image switches on the PCIe connector (`dtparam=pciex1`) and includes drivers for Realtek 2.5 Gb Ethernet (r8169) and for MediaTek (MT7915/MT7916/MT7921/MT7922), Intel (iwlwifi), Qualcomm (ath9k/ath10k) and Realtek (rtw88) Wi-Fi cards. If a 2.5 Gb port is found at the first start, it becomes the Internet port and the built-in port stays on your network.
- **Not tested yet:** the HAT we tried never brought up its PCIe link (on Raspberry Pi OS either), so the HAT's Ethernet and Wi-Fi are untested.
- **Wi-Fi cards:** a MediaTek MT7922 (e.g. AMD RZ616, M.2 2230) is the best choice. Intel cards can't broadcast a 5 GHz network on Linux, and Intel "CNVi" cards (9560NGW, AX201, AX211 and similar) can't work in a Pi at all.

## Flash it

Image: `roam-<version>-rpi4-factory.img.gz`, `roam-<version>-rpi5-factory.img.gz` or `roam-<version>-rpi3-factory.img.gz` (built locally: `output/openwrt-*-roam-*-rpi-4-squashfs-factory.img.gz`, `...-rpi-5-...`, `...-rpi-3-...`)

- **Raspberry Pi Imager:** Choose OS › Use custom › pick the `.img.gz` › choose the SD card › Write.
  (balenaEtcher works the same way.)
- **Linux terminal:** `gunzip -c <image>.img.gz | sudo dd of=/dev/sdX bs=4M conv=fsync status=progress`
  Check `/dev/sdX` with `lsblk` first: this erases that disk.

Use the **sysupgrade** image (same folder) to upgrade a Pi that already runs this firmware,
from Advanced Settings › System › Backup / Flash Firmware.

## First start

1. Plug the USB wireless adapter in **before** powering on. The first boot takes about 1–2 minutes.
2. Connect to the router with a cable to the Ethernet port. **Wi-Fi is off until you set it up** (step 5), so nothing is broadcast with a password that every Roam router shares.
   - **Pis without an Ethernet port** (Zero 2 W, 3A+): the Wi-Fi `Roam-XXXX` starts with a password unique to this router. It is in `roam-wifi.txt` on the SD card's boot partition (readable on any computer). The Dashboard reminds you to replace it.
3. Open **http://192.168.8.1**. The first page asks you to **choose the admin password** (also used for SSH as `root`), then signs you straight in.
   - **Strong passwords are required by default:** at least 14 characters; 3 of lower case, upper case, numbers and symbols (or 20+ characters); no runs like `aaaa` or `1234`; no common words like "password". A meter and checklist show progress, and **Suggest a strong password** fills in a random one (save it in a password manager).
   - **The "Require a strong password" switch** can be turned off; then any non-empty password is accepted. The choice is remembered for System › Admin password, which uses the same rules.
   - **Until a password is chosen, nobody can sign in or SSH in:** first boot gives `root` a random password nobody knows (stock OpenWrt has none, so any password would work). The router checks the rules itself, and only accepts the form from its own page, so another website can't set the password for you.
4. **Internet › Repeater › Scan for networks** connects the router to hotel or home Wi-Fi.
5. **Wireless › My Wi-Fi:** choose the network name and your own password, tick **Enabled** and press **Save**. The Dashboard shows **Set up Wi-Fi** until then. The setup passwords (`roam-pi-setup` and the like) are refused.

The router uses **192.168.8.x** for its own network, so it doesn't clash with the
192.168.1.x networks that most hotels and homes use.

## What's in the interface

| Page | What it does |
|---|---|
| Dashboard | Internet source, Wi-Fi networks, client count, VPN and system status (refreshes live). |
| Internet | **Repeater:** scan and join, hidden networks, disconnect. **MAC address of the repeater radio:** Factory, Random (kept on the same network, see [Same address after a dropout](#same-address-after-a-dropout)) or Custom, with "copy from device" to get through captive portals. **Ethernet:** use the port as LAN or as Internet (DHCP, static IP or PPPoE). **USB tethering:** status for Android and iPhone. **Internet provider:** the provider's name, public IP and country as the Internet sees them, changing to the VPN's when it connects (see [Internet provider](#internet-provider)). |
| Wireless | **My Wi-Fi**, **Guest Wi-Fi** (guest is isolated) and **Smart devices Wi-Fi** (gadgets that can't reach your other devices, see [Smart-device network](#smart-device-network)): name, security (WPA2, WPA2/WPA3 or WPA3), password, hidden. **MAC address (BSSID) of each broadcast network:** Factory, Random (the default on new installations) or Custom. **Wi-Fi identity:** new names and addresses for each trip, see [Wi-Fi identity](#wi-fi-identity). **Radios:** channel and country, which radio broadcasts and which connects to the Internet, and **broadcast power** (High by default, Medium ≈ 14 dBm, Low ≈ 8 dBm; the card shows the power the radio reports). |
| Clients | Connected devices with name, IP, MAC and signal; block and unblock. |
| VPN | Add a WireGuard configuration from any provider: drag the `.conf` file onto the WireGuard card or the import window, choose it, paste it, or type the values into a form. Everything is checked before it is saved (an OpenVPN `.ovpn` is recognised and sent to the OpenVPN page). On/off, handshake and traffic. The status updates by itself, and a message says when the VPN connected, did not connect (with the likely reason), or lost its connection. **UniFi Teleport** (experimental): paste an invite link from your UniFi gateway to use your home connection. **Kill switch.** OpenVPN is under Advanced. |
| Network | **Encrypted DNS** (DNS-over-HTTPS): off, Cloudflare, Quad9, Mullvad (optionally with ad blocking), AdGuard, Google or a custom server. Also: router LAN address, DHCP range and lease time, plain custom DNS, DNS rebind protection. |
| System | **Hostname**, time zone, admin password (strong-password rules with an on/off switch, password generator), restart, links to backup, firmware and software. |
| Dashboard sign-in | When a hotel or airport network needs a sign-in, the Internet card says so and **Sign in on this device** lets just that device through (past the VPN and kill switch) until you are signed in. See [Hotel sign-in pages](#hotel-sign-in-pages). |
| Security | **Ad and tracker blocking** for every device, with Standard/Strict levels, **Pause 15 minutes** and **Allowed websites** (check whether a site is blocked, allow it). **Threat blocking** (banIP): stops every device from reaching known botnet, malware and attacker addresses, also through the VPN. Standard or Strict lists, updated daily. **Country blocking**, a list of recently blocked connections with an **Allow** button. **Tripwire**: decoys that raise an alert when something on your network probes them. See [Ad blocking](#ad-and-tracker-blocking), [Security](#security-threat-and-country-blocking) and [Tripwire](#tripwire). |
| Notifications | Alerts to your phone (**ntfy** app, scan the QR code) and/or **email** (Gmail, iCloud, Yahoo, Fastmail or any SMTP server), with **Send test** buttons. Choose what to send: new devices, VPN drops, failed sign-ins, blocked threats, tripwire alerts, updates, restarts. See [Notifications](#notifications). |
| Updates | Current Roam and OpenWrt version, **Check for updates**, **Install update** with progress, daily automatic check (on by default). The Dashboard shows when an update is available. See [Updates](#updates). |
| Advanced Settings | All of standard OpenWrt LuCI: firewall, routing, VLANs, packages, logs, SSH and so on. |

**Radio roles** (set automatically on first boot, changeable on the Wireless page within these rules):
- **Pi 3, 4 and 5:** a USB adapter (or PCIe card) broadcasts your Wi-Fi, and the Pi's built-in radio connects to the upstream network. The built-in radio is never offered for broadcasting. Without an adapter your Wi-Fi networks are off ("No adapter" on the Dashboard and Wireless page), and come back on when one is plugged in.
- **Pi Zero 2 W and 3A+:** the built-in radio broadcasts, and a USB adapter connects. Without an adapter the Repeater is off.
- **Adapters only** (no built-in Wi-Fi): one broadcasts and another connects; a single adapter does both, on the upstream network's channel.
- Older settings that break these rules are put right automatically (at start-up and within a minute).

**Wi-Fi watchdog:** every minute the router checks that each Wi-Fi network it counts as on is really on the air. If one is not, it starts that radio again after 3 minutes, restarts all Wi-Fi after 8 minutes (and sends a "system" notification if notifications are on), then tries that radio once an hour. Before this, a network could be off for days while every page showed it as on.

**Country:** every radio gets the same country (US on first start; change it on the Wireless page). OpenWrt writes the country of the last radio that has one into all access points' settings, so an adapter plugged in later with no country ("00") stopped the Wi-Fi from starting; a radio without a country now gets the others' one.

**Automatic channel** (two radios; Radios card, "Avoid my Internet connection's channel", on by default): when your Wi-Fi would share channels with the Wi-Fi network the router is connected to, the router moves yours: to the other half of the 5 GHz band (36 or 149), or to the farthest of 1, 6 and 11 on 2.4 GHz.
- It checks when the router joins a network and every 5 minutes (`/usr/libexec/roam/autochannel`), moves only on a real overlap, at most every 10 minutes, never to radar channels, and never while a settings change is waiting to be confirmed. Devices disconnect for a few seconds.
- If your Wi-Fi does not start on the new channel, or the radio's activity counter stands still (Panda RT5572 with a failing USB link), it goes back. Some drivers (MT7921) have no such counter.
- Choosing a channel for the broadcasting radio by hand turns it off.
- **Tested** on the Pi (Nighthawk A8000, uplink on 40 and on 157): moved both ways, held for 10 minutes, off switch, by reconnecting and by the 5-minute check; 4,624 channel combinations checked; failed moves with a simulated radio; the Wireless page in the VM.

**A swapped adapter:** if the broadcasting adapter was replaced while the router was off, the router moves your Wi-Fi to the new USB adapter at start-up (`radios boot`).

**A different adapter in the same USB port** gets band and width settings it can do, instead of the old adapter's, and the old settings return when an adapter that can do them does. Adapters that cannot broadcast change nothing.

**Restarts and updates:** the host takes the radios back as the router stops (`lxc-stop-host`) and hands them over again; for 5 minutes it also passes on radios that return late (`roam-hotplug watch`). Before 1.0.8 an open connection to the router (such as a browser on its page) kept the radios away for about a minute, and the restarted router stayed without Wi-Fi. Reproduced in a VM with simulated radios (including updates from 1.0.7); on the Pi 18 restarts with open connections, self-restarts and full ones, brought the Wi-Fi back in 14–18 s. One full restart of an early build did not come up (cause not found; the start hook has time limits since). A router that restarted itself also gets its link to the Pi (192.168.8.2) back. An update after which the Wi-Fi is missing says so.

**Use a good power supply** (5.1 V, 3 A): with low voltage ("Undervoltage detected!" in the system log) a Panda RT5572 lost its USB link and stopped transmitting while the router still showed it as on.

A Wi-Fi 6E adapter that would default to 6 GHz is set to 5 GHz, because 6 GHz only allows WPA3 and many devices can't see it.

## USB Wi-Fi adapters

The image includes drivers and firmware for these chipset families (run `lsusb` over SSH to see which chip yours has):
- **RT3070, RT5372, RT5572:** `rt2800usb`
- **MT7610U:** `mt76x0u`
- **MT7612U:** `mt76x2u`
- **MT7921AU:** `mt7921u`

Tested adapters:

| Adapter | Chip | Bands | Networks at once | Notes |
|---|---|---|---|---|
| Panda PAU06 / PAU09 class (RT5372) | RT5372 | 2.4 GHz | up to 8 | My Wi-Fi, Guest and Smart devices Wi-Fi at the same time. Tested on the real Pi. |
| **Netgear Nighthawk A8000** (AXE3000, USB ID `0846:9065`) | MT7921AU | 2.4, 5, 6 GHz | **1** | Broadcasts My Wi-Fi only: the Wireless page won't turn on Guest or Smart devices Wi-Fi alongside it. The driver always reports 3 dBm broadcast power in access-point mode, so the Wireless page doesn't show the reading; the real power is normal. Tested on the real Pi, 2026-11-30. |
| **Alfa AWUS036AXML** (AXE3000, USB ID `0e8d:7961`) | MT7921AU | 2.4, 5, 6 GHz | **1** | Same behavior as the Nighthawk A8000. Broadcasts on 5 GHz (channel 36, Wi-Fi 6, 80 MHz) when it takes over from a 2.4 GHz-only adapter. Tested on the real Pi, 2026-11-30, including unplug and replug. |
| Panda PAU0F (AXE3000) | MT7921AU | 2.4, 5, 6 GHz | 1 (same chip as the A8000) | Driver included; not tested. |
| **TP-Link** with RTL8188EU (USB ID `0bda:8179`) | RTL8188EU | 2.4 GHz | **0: not supported** | Its Linux driver (`rtl8xxxu`) can connect to networks but not broadcast one. Roam keeps your Wi-Fi off it and says so on the Wireless page. |

Adapters with the same chip should behave the same. **Swapping adapters while the router runs works:** the host moves the new adapter into the router, and the router sets it up (`/usr/libexec/roam/radios added`). In the same USB port (and USB interface) it takes over the old adapter's settings; otherwise My Wi-Fi moves to it, on 5 GHz channel 36 if it has 5 GHz (or 2.4 GHz channel 6). Guest and Smart devices Wi-Fi are turned off if the new adapter can broadcast only one network. Allow about 30–40 seconds. Only the radios whose settings change start again, so a Repeater connection on the built-in Wi-Fi stays up (before 1.0.17 every radio restarted, which dropped the hotel connection for about 35 seconds each time an adapter reconnected).

**Power:** a Pi 5 gives its USB ports 600 mA in total unless it runs from a 5 V / 5 A supply. A bus-powered hard disk spinning up can trip that limit, and every USB device, the Wi-Fi adapter included, then drops off and reconnects (`over-current change` in the system log). Use a powered hub or a disk with its own supply.

## Security

- Firewall: the upstream networks (repeater, Ethernet in Internet mode, tethering and the VPN) are in OpenWrt's `wan` zone, so nothing from them can reach the router or your devices.
- The web interface and SSH are only reachable from your own network.
- No TRIM or telemetry has been added.
- Guest Wi-Fi gets Internet access only. Guests can't see each other or your devices, and can't reach the router's interface.
- HTTPS for the web interface is available at `https://192.168.8.1` with a self-signed certificate. It isn't forced.
- Rollback protection: changes made in the interface roll back automatically if they make the router unreachable.
- Wi-Fi is off until the owner sets it up, and never broadcasts with a shared default password (see First start).
- Roam host: Plex is installed but **stays off until it is linked to your Plex account**. An unlinked Plex server can be claimed by anyone who reaches it.
- Roam host: Jellyfin is installed but **stays off until you turn it on** on the Apps page, which asks for its admin account. The Pi does Jellyfin's first-run setup while Jellyfin is reachable from the Pi only, and opens it to your network afterwards, so nobody else can create the admin account first.
- Roam host: Roam-Photos (Immich) **stays off until you turn it on** and is set up the same way: your admin account is created while it is reachable from the Pi only, and afterwards sign-up is switched off entirely.
- Security fixes ahead of OpenWrt releases: when OpenWrt has fixed a package on its branch but not yet in a release, Roam builds the fixed package itself (currently Mbed TLS 3.6.8). The router also drops TCP packets with IPv4 options addressed to itself, which blocks the Linux TCP flaw CVE-2026-98432 until OpenWrt ships a fixed kernel.
- Roam host: Debian and Raspberry Pi OS updates install automatically every day. If one needs a restart (a new kernel), the Pi restarts at 4 a.m. in the router's time zone (set it under System), and the router and Wi-Fi are down for about 2 minutes.
- Roam host: if the router container stops, the Pi takes the Ethernet port back (DHCP) so you can repair it. On that port a firewall then allows only SSH (key only), so Plex, RomM and the rest can't be reached from that network.

## Appearance

The moon/sun button in the top bar switches between **Auto** (follows your device's light or dark setting), **Dark** and **Light**. Each browser remembers its own choice. Dark mode also applies to the full OpenWrt pages under Advanced Settings.

## Encrypted DNS

Network › Encrypted DNS sends every DNS lookup, from the router and from your devices, to the chosen provider over HTTPS. It uses OpenWrt's `https-dns-proxy` package. Devices that try to use their own DNS server are redirected to it.

- **Off by default.** Hotel and airport sign-in pages usually need the network's own DNS: turn this off, sign in, then turn it back on.
- **Your settings come back.** Turning it off restores your previous DNS settings.
- **No third-party check.** The package's startup lookup of `heartbeat.mossdef.org` is disabled.

## VPN kill switch

VPN › Kill switch makes sure your devices (main and guest Wi-Fi, LAN) can reach the Internet **only through the VPN tunnel** (WireGuard or UniFi Teleport). If the tunnel drops or hasn't connected yet, their traffic and DNS lookups are blocked instead of going out over the hotel or home network.

`/usr/libexec/roam/killswitch on|off|status` implements it:
- **Firewall:** the tunnel gets its own firewall zone, and LAN and guest may only forward to that zone. Their forwardings to `wan` are disabled.
- **DNS:** the uplinks stop supplying DNS servers, so lookups use the VPN's DNS (Quad9 and Cloudflare if the config has none).
- **Extra DNS protection:** a firewall rule stops the router from sending any DNS out the uplink, except to one bootstrap server. That server is only used to look up the VPN server's hostname, so the tunnel can still connect.
- **The router itself keeps its connection,** so it can always rebuild the tunnel.

Turning the VPN off or removing it also turns the kill switch off, because otherwise there would be no Internet at all. For hotel sign-in pages you no longer need to turn the kill switch off: use **Sign in on this device** on the Dashboard (see [Hotel sign-in pages](#hotel-sign-in-pages)).

**Tested** in the VM with a real WireGuard server and a test "laptop" on the LAN:

| Situation | Laptop result |
|---|---|
| Kill switch on, tunnel up | Online through the VPN |
| Kill switch on, tunnel down | Traffic and DNS blocked |
| Kill switch off, tunnel down | Traffic leaks out unprotected (what the kill switch prevents) |
| VPN removed | Everything restored |

The kill switch covers UniFi Teleport the same way.

## Clock and VPN

The Pi has no battery clock: after a start, its clock goes on from the last saved time. A WireGuard server ignores a client whose clock is behind that client's last connection, and time requests go through the VPN, so a router could stay without Internet after a restart (found on a Pi 3: 59 minutes behind, no answer from the server, connected 10 s after the clock was set). `/usr/libexec/roam/clock` prevents that:
- **Saved time:** every 10 minutes, while the clock is known to be right.
- **If a VPN is on and does not answer** (20 s after it starts, then every 10 minutes): the router asks the same servers the [sign-in check](#hotel-sign-in-pages) asks anyway, past the VPN, over HTTPS. The certificate proves the answer, so a network cannot forge the time, and the clock is only moved forward. (A forged future time would be worse than none: the VPN server would ignore the router until then.) The VPN is kept silent while an unproven time is tried.
- **The kill switch stays on** and needs no exception. In the Pi image with Games and Plex, Raspberry Pi OS keeps and saves the time.

**Tested:** on a Pi 3 one hour and 200 days behind (connected within 12 s), and a forged time refused; in a VM also with the kill switch on, without Internet, with an unreachable VPN server, with a clock that is ahead (left alone), and a complete start 7 months behind.

## UniFi Teleport (experimental)

VPN › UniFi Teleport connects the router to your home UniFi gateway, so everything on Roam's Wi-Fi uses your home Internet connection and can reach your home network.

**To set it up:**
1. In UniFi Network, open Settings › VPN › Teleport, turn Teleport on and create an invitation.
2. Paste the `https://teleport.ui.link/…` link into Roam.
3. Roam appears in UniFi as **Roam travel router**. You can change the name before connecting.

**How it works:**
- **Invitations work once and expire after 24 hours.** After pairing, Roam saves a session in `/etc/teleport/` and deletes the invite. The session is kept across updates, and later connections use it.
- **Getting through hotel networks.** Teleport finds a path through NAT, like UniFi's own app. A failed invite is not retried; Roam waits for a new one. Other failures retry with growing pauses, so a broken setup never floods Ubiquiti's servers.
- **Recovery after an outage.** If the tunnel stops answering, Roam first tries the known paths, then negotiates a fresh connection.
- **IPv4 only.** Internet IPv6 is blocked while Teleport is on, so nothing goes around the tunnel.

**The software:**
- It's built on [teleport-client](https://github.com/sinnet3000/teleport-client) (MIT, licence in `/usr/share/licenses/teleport-client/`), an independent implementation that Ubiquiti doesn't support.
- Roam adds a kernel network interface so the whole LAN can use the tunnel, marked sockets so the client's own traffic bypasses it, status reporting and netifd integration. These changes are in `src/teleport/roam-tun.patch`.
- `src/teleport/build.sh` builds it with a pinned, checksum-verified Go (see `versions.env`).
- Ubiquiti may change Teleport at any time, which is why the feature is marked experimental.

**Tested** in the VM against a UniFi Dream Machine Pro Max, with a test "laptop" on the LAN:

| Situation | Result |
|---|---|
| Pairing with a fresh invite | Paired; session saved; invite removed |
| Restart | Reconnects from the saved session, no new invite |
| LAN laptop | Public IP is the home connection; home network reachable; 5 MB download in 2 s |
| Kill switch on, tunnel frozen or down | Traffic blocked |
| Kill switch on, tunnel restarted | Connects through the bootstrap DNS server; laptop back online |
| Uplink blocked for 45 s | Renegotiated on its own; laptop back online about 80 s after the uplink returned |
| Invalid or used invite | Clear error in the UI; no retries |

## Hotel sign-in pages

Hotel, airport and café networks often hold you at a sign-in page before letting you out. Roam's VPN, kill switch and encrypted DNS normally get in the way of that page. Roam handles it like this:

1. **Detect.** When an uplink comes up, and every 3 minutes after, `/usr/libexec/roam/portal check` asks Google's and Cloudflare's captive-portal check addresses (`generate_204`, `cp.cloudflare.com`). It goes out the uplink directly, past the VPN, using the network's DNS (or the kill switch's bootstrap server). A `204` means online; a redirect or a page means a sign-in page; no answer means no Internet.
2. **Show.** The Dashboard's Internet card says **This network needs a sign-in** and names the sign-in host.
3. **Sign in on this device.** Only the device you clicked from goes out directly for up to 10 minutes:
   - its own routing table straight to the uplink;
   - its DNS sent to the network's DNS server;
   - a forwarding exception past the kill switch.

   Its operating system then shows the sign-in page as usual, or you can use **Open sign-in page** (neverssl.com). Every other device stays protected, and the router's own traffic is unchanged.
4. **Back to normal.** Every 10 seconds Roam checks whether the network is online. As soon as it is, the exception ends, the VPN reconnects (Teleport straight away, without waiting out its retry pause), and a notification is sent. **Done / cancel** ends it early, and it also ends by itself after 10 minutes.

**How it's built:**
- The firewall exception uses fw4 includes (`firewall.roam_portal_*`) whose files exist in `/var/run` only during sign-in. After a power cut nothing is left behind, and nothing is written to flash.
- The routing rules sit at preferences 5299/5300, with table 5460 for the uplink.

**Tested** in the VM against a simulated hotel network, with the kill switch on. The simulated network redirects every web request to a sign-in page and blocks everything but DNS until "login".
- **Detection:** it reported a sign-in page and named the host.
- **Before sign-in:** the kill switch blocked the test device.
- **During sign-in:** the device could resolve names and reached the sign-in page; other traffic stayed blocked.
- **After "login":** the exception ended on its own within 18 seconds, every rule was removed, and the kill switch blocked the device again.
- **On the Dashboard:** the banner, **Sign in on this device**, and **Done / cancel** worked.

### Same address after a dropout

Hotel sign-in pages remember a device by its MAC address. With the Repeater's MAC set to **Random**, OpenWrt picked a new address every time the radio started, so each Wi-Fi restart, USB adapter hiccup or reboot meant signing in again. Now the Repeater keeps its random address while it stays on the same network and equipment:

- **Kept:** when the router connects, `/usr/libexec/roam/wwan-mac check` (also every minute) stores the address with the network name, the access points (BSSIDs) it joined and the MAC address of the network's gateway, in `/etc/roam/wwan-mac/`. A Wi-Fi restart or reboot reuses it: `/etc/init.d/roam-privacy` adds this to OpenWrt's interface setup (`/usr/share/ucode/wifi/iface.uc`) at every boot.
- **Same equipment** means an access point joined before, or the same gateway. Shared virtual gateway addresses (VRRP, HSRP, locally administered) don't count, because other sites can use them too.
- **Somewhere else:** a network with the same name on other equipment (hotel chains) gets a new address: the radio restarts with one, at most once every 10 minutes. The check runs once connected, so that network sees the old address once.
- **Expiry:** an address is forgotten 3 days after the last connection. Changing the MAC setting under Internet › Repeater forgets all of them.

Factory and Custom addresses are not affected.

## Security: threat and country blocking

The Security page runs [banIP](https://github.com/openwrt/packages/tree/master/net/banip), which drops connections using nftables sets.

**What it blocks:**
- **Outgoing connections are what matter on a travel router.** Roam has no open ports, so the useful part is stopping a device on your Wi-Fi from talking to a botnet command server or malware host.
- **Standard** (default): Spamhaus DROP, Feodo Tracker, HaGeZi threat IPs and ThreatView. Very few false positives.
- **Strict:** adds Emerging Threats, malware servers, ET compromised hosts, CINS, IPsum, blocklist.de and GreenSnow.
- **Countries:** blocked in both directions.
- **Advanced › banIP** has every other option. If you choose your own lists there, the page shows "Custom".

**What it deliberately doesn't do:**
- **No FireHOL level 1.** It contains the private address ranges hotel and home networks use.
- **No `vpn`, `vpndc`, `dns` or `doh` lists.** They would block your VPN or encrypted DNS.
- **No banning after failed logins.** One typo would lock out your own laptop. Notifications report failed sign-ins instead.

**Roam's glue** is `/usr/libexec/roam/banip`. banIP normally watches only the single interface holding the main default route, which is the hotel uplink and never the VPN tunnel, so with the VPN on nothing would be checked. And if banIP is set to watch an interface that no longer exists (for example after you remove the VPN), it stops completely.
- `banip sync` sets banIP's interfaces and devices to every uplink plus WireGuard/Teleport that exist right now, and restarts banIP if the list changed or it isn't running.
- It runs when an uplink or VPN comes up or goes down (`/etc/hotplug.d/iface/40-roam-banip`), and every 5 minutes as a safety net.
- `banip refresh` updates the lists daily at a random minute.
- `status`, `recent` and `allow` feed the Security page.

**Tested** in the VM:
- **Standard:** about 46,000 addresses.
- **Strict:** about 83,000 addresses, loading in 3–6 s and using about 25 MB of RAM.
- **Coverage:** the outgoing check covers every uplink and the `teleport` device.
- **Botnet block:** a LAN device trying two Feodo botnet addresses was refused both times. Both blocks show on the page, and exactly one "Blocked a dangerous connection" alert arrived via ntfy.
- **Recovery:** removing a watched interface made banIP fail at its next start, and `banip sync` restored it.

## Ad and tracker blocking

The Security page runs [adblock](https://github.com/openwrt/packages/tree/master/net/adblock) in the router's DNS (dnsmasq), so every device on every Roam network is covered: TVs, consoles and phone apps included. It is **off** until you switch it on.
- **Standard:** HaGeZi Multi PRO, about 240,000 ad, tracker, malware and phishing domains. Rarely breaks a site.
- **Strict:** HaGeZi PRO++ plus threat intelligence, pop-up ads and the built-in tracking of Amazon, Samsung, Roku and LG TVs. Blocks more; a site or app feature breaks now and then.
- **Works with everything else:** encrypted DNS and the VPN (dnsmasq answers before forwarding), and the kill switch. A device signing in to a hotel page uses the hotel's DNS directly, so sign-in pages are never blocked.
- **When a site breaks:** **Pause 15 minutes** (resumes by itself), or enter the address under **Allowed websites**, click **Check** to see whether it is blocked and by which domain, then **Allow**. Allowing a domain allows everything under it.
- **Lists** download when blocking starts, again daily, and again when an uplink comes up if a download failed (for example behind a hotel sign-in page). **Advanced › Adblock** has every other option; your own choices there show as "Custom".

**Glue:** `/usr/libexec/roam/adblock` (`apply`, `status`, `refresh`, `retry`, `pause`, `resume`, `check`, `allow`, `unallow`, `allowlist`). Defaults: `/etc/uci-defaults/99-roam-adblock`.

**Tested** in the VM: 238,601 domains loaded in 12 s and about 25 MB of RAM. Ad domains (`pagead2.googlesyndication.com`, `googleads.g.doubleclick.net`) answer NXDOMAIN while normal sites resolve; allow, remove, pause and automatic resume all work.

## Smart-device network

A third Wi-Fi network, **Smart devices Wi-Fi** (`<name>-Devices`, 192.168.7.0/24, off until turned on), for TVs, streaming sticks, cameras and smart plugs.
- **Isolated:** devices on it reach the Internet (through the VPN and kill switch like everything else) but not your main network, guests, the router's settings or the Roam host. A hacked gadget cannot get at your laptop.
- **Your main network can reach them,** to cast to a TV or open a camera's page.
- **Internet** switch: turn it off for gadgets that only need to work locally.
- **Discovery** switch (on by default): an mDNS reflector (avahi, only on `br-lan` and `br-iot`, announcing nothing itself) so your phone can find Chromecasts, AirPlay receivers and printers. Casting starts from the phone; a few apps that need the gadget to connect back to the phone may not work.
- The Wireless page refuses to switch on a network that still has its setup password.

**Glue:** `/usr/libexec/roam/iot` (`apply`, `schedule`, `status`, `wifi-iface`), defaults `/etc/uci-defaults/99-roam-iot`, kill switch, sign-in helper, Clients page and notifications know the new network.

**Tested** in the VM with a simulated gadget on `br-iot`: DHCP and DNS work; Internet works and stops with the switch off; the gadget cannot reach a main-network device, the router's web page or SSH, or the Roam host; a main-network device opens the gadget's web page; the kill switch moves the network to VPN-only and back; turning the network on from the browser applied the firewall and started discovery.

## Tripwire

Traps that no normal device ever touches. **On by default.** Nothing listens on them, so they cannot be attacked.
- **A decoy address on each network:** 192.168.8.254, 192.168.9.254 (guest), 192.168.7.254 (smart devices). No device has it, so only something sweeping the network for targets reaches it (connection attempts and pings; discovery traffic is ignored).
- **Decoy ports on the router:** FTP, Telnet, Windows file sharing, SQL Server, MySQL, Remote Desktop, Android debugging, VNC, TR-069 and Winbox. Worms and attackers try these first; the router runs none of them.
- **A hit** is listed on the Security page with the device's name, and sends a **Tripwire** notification (once an hour per device).
- **Test it:** open `http://192.168.8.254` in a browser on a connected device.

**How:** nftables table `inet roam_tripwire` (fw4 include `/etc/roam/tripwire.nft`, reload-safe) remembers hits in sets for an hour; `notifyd` runs `/usr/libexec/roam/tripwire check` every 30 s. It doesn't depend on kernel logging, which a router running in a container may not see.

**Tested** in the VM: pings and connections to the decoy, and Telnet and SMB to the router, from a LAN device and a smart device were all listed, with exactly one ntfy alert per device; the router's real web page did not trigger it.

## Notifications

The Notifications page sends alerts to your phone and/or by email.

**Phone (ntfy):** install the free ntfy app and subscribe to the topic shown on the page, or scan its QR code.
- The page generates a random topic name.
- Anyone who knows the name can read its messages, so keep it private, or use your own ntfy server with an access token.
- Messages go out over HTTPS with the router's built-in `wget`.

**Email:** sent with `msmtp` over SSL/TLS or STARTTLS, and certificates are checked.
- Presets for Gmail, iCloud, Yahoo and Fastmail. These need an *app password*, not your normal password.
- **Other** takes any SMTP server.

**Events,** each with its own switch:

| Event | Sent when |
|---|---|
| New devices | A device gets an address on the main, guest or smart-device network for the first time. Devices already there when notifications start are not reported. |
| VPN | The active VPN (WireGuard or Teleport) stays down for more than a minute, and again when it reconnects. The message says whether the kill switch is keeping your devices offline. |
| Failed sign-ins | A wrong password on the web page or over SSH, with the source address. |
| Blocked threats | Threat blocking stopped a device from reaching a botnet or malware address (once an hour per device). Country blocks are not reported. |
| Tripwire | A device touched a decoy address or decoy port (once an hour per device). See [Tripwire](#tripwire). |
| Updates | A new Roam version is available (once per version), or the router was updated. |
| Router restarts | The router started, for example after a power cut. |

**How it behaves:**
- **Retries:** a message that can't be sent right away (no Internet, kill switch, hotel sign-in page) is queued and retried for 24 hours.
- **Limits:** repeats are held back (one message per device, one per sign-in source every 15 minutes, a 10-minute cooldown for VPN drops), and there are at most 30 messages an hour.
- **Untrusted input:** device names reported over DHCP are cleaned before use, and ntfy messages are built as JSON. Email recipients are checked, and line breaks in titles are removed, so nothing can be injected.
- **History:** the page shows the last messages and whether they were delivered.

**Under the hood:**
- `/usr/libexec/roam/notify` (`event`, `test`, `flush`, `log`) sends the messages.
- The `roam-notify` service (`/usr/libexec/roam/notifyd`) watches the system log and checks the VPN and new devices every 30 seconds.
- The list of known devices (`/etc/roam/known-devices`) is kept across updates.
- Settings are in `uci show roam.notify`. The email password is kept there too, readable only by root.

**Tested** in the VM:
- **ntfy:** test, new device, failed sign-ins and VPN lost/reconnected all received from ntfy.sh.
- **Repeats:** two web plus one SSH failures from one address gave one message.
- **Untrusted names:** a hostile DHCP hostname arrived as plain text.
- **Email:** delivered to two recipients through a test SMTP server. A title with an injected `Bcc:` stayed in the Subject, and wrong addresses or an unreachable server gave clear errors.

## Privacy on upstream networks

**Appear as a Windows PC (default):** routers that fingerprint devices, such as UniFi and eero, identify a device by its DHCP request, mainly the list of options it asks for (option 55) and its vendor tag (option 60). BusyBox's list (`1,3,6,12,15,28,42,121`) is labeled "OpenWrt". With this profile, the DHCP request matches a Windows 10/11 PC:
- option 55 is `1,3,6,15,31,33,43,44,46,47,119,121,249,252`
- the vendor tag is "MSFT 5.0"
- the client ID is derived from the (randomized) MAC
- the router's TTL is 128

The DHCP packets themselves still carry TTL 64, because BusyBox sets that itself.

Switch under System › Privacy on other networks. **Minimal** sends even less information, but its pattern is recognizable as OpenWrt or Linux. `/usr/libexec/roam/dhcp-profile windows|minimal 0|1` makes the same change from the command line.

On hotel, home and phone networks (Repeater, Ethernet in Internet mode, tethering), the router also:
- **No hostname:** doesn't send one by default. You can switch this under System › Privacy on other networks.
- **No DHCP client ID (option 61):** doesn't send one. The default OpenWrt client ID is a fixed ID that stays the same even when the MAC address changes.
- **No vendor class (option 60):** doesn't send "udhcp <version>", which is what labels a device as OpenWrt. OpenWrt has no setting for this, so `/etc/init.d/roam-privacy` adds a `novendorid` option to its DHCP client at every boot.
- **Generic time servers:** uses `pool.ntp.org`, not `openwrt.pool.ntp.org`.

The MAC address is the only identifier left. Set it to Random or Custom under Internet › Repeater. Random stays the same on the same network and equipment (see [Same address after a dropout](#same-address-after-a-dropout)).

## Internet provider

The Dashboard and the Internet page show who the Internet sees: your provider, or the VPN's exit once the VPN is connected. `/usr/libexec/roam/isp` asks only while one of them is open (when the way out changes, and every 5 minutes):
- **Public address and country:** Cloudflare (`www.cloudflare.com`), over HTTPS.
- **Provider's name:** Team Cymru's DNS directory of networks, asked for the surrounding `/24` and not for the address itself. DNS answers are not authenticated, so a hostile network could change the name, but not the address.

The request is tied to the interface the traffic really takes, and an answer that arrives after that changed is dropped. Nothing is asked while a VPN is on but not answering. IPv4 only.

**Company and badge:** VPN companies often rent servers, so the network's name can be a hosting company's. The VPN company is recognized from the WireGuard configuration where that is certain (the server's domain, Proton's address range or file comments); otherwise choose it under VPN › WireGuard › VPN company. It is shown with the first letter of its name. No logos come with Roam: to use one, put `<id>.svg` or `<id>.png` into `/etc/roam/logos` (ids: `resources/roam/company.js`; kept across updates).

## Wi-Fi identity

Anyone nearby can record a network's name and address (BSSID), and public databases collect them by location. So a new installation (or a factory reset) starts with:
- **A random name,** `Roam-XXXX`. It no longer contains part of the Pi's hardware address.
- **A random broadcast address,** new each time Wi-Fi starts. Addresses are marked as locally assigned, as phones' private addresses are.

An update keeps the settings of an installed router. **Wireless › Wi-Fi identity › New identity** changes both for a trip: an ordinary-looking name (such as `MapleRidge42`, which you can edit) and new random addresses. By default it waits until the router next starts, so the new name is never seen at the place you are leaving; it can also change at once (the radios are off while it does, so old and new are never on the air together). Passwords stay the same; devices join the new name once. Smart devices Wi-Fi is left out unless ticked, since each gadget has to be set up again.

**Limits:** the address towards hotel networks is a separate setting (Internet › Repeater). The devices you carry, the radio's capabilities and signal, and a name you keep using can still be recognised.

The hostname itself can't be blank: Linux needs one, and OpenWrt replaces a blank name with "OpenWrt". It stays on the router unless you allow sending it.

## How it was tested

- An x86 build of this firmware ran in a QEMU VM with two simulated Wi-Fi radios (`mac80211_hwsim`) and was driven through the web interface in Firefox.
- **Login and first-boot setup:** the login page, first-boot setup and the default Wi-Fi all worked.
- **Repeater:** scan, then join a WPA2 network. The router got an address from that network.
- **Repeater MAC:** set to a custom MAC and confirmed on the radio interface.
- **Broadcast MAC (BSSID):** set to a custom value and confirmed on the interface.
- **Hostname:** changed, and confirmed in the system config and the kernel.
- **WireGuard:** importing a config created the interface, split default routes and the firewall zone.
- **Admin password:** set, then a wrong password was rejected and the new one logged in.
- **Other pages:** Dashboard, Clients, Network and VPN all rendered, and the mobile layout works.
- **Pi image:** checked to contain all drivers, firmware and interface files.
- **Real hardware:** this list is the first version's VM testing. For tests on real boards see [Supported boards](#supported-boards), [USB Wi-Fi adapters](#usb-wi-fi-adapters) and the [Roam host](#roam-host-router--games--plex-on-raspberry-pi-os) section.

## Updates

Routers update only from **this project's GitHub releases**, never straight from OpenWrt (a stock OpenWrt image would remove Roam, and upgrading packages one by one on a router is unsafe). Each release is OpenWrt plus Roam, built by GitHub Actions, tested by a maintainer, and **signed**: the router checks the signature (Ed25519, OpenWrt's `usign`) and the file's checksum before changing anything.

- **Where:** the router's **Updates** page. It checks daily (a random time between 03:00 and 09:00, and 10 minutes after boot); nothing installs until you click **Install update**.
- **Standalone Pi:** the router downloads the release's sysupgrade image, verifies it, and flashes it with OpenWrt's `sysupgrade`; settings are kept. Keep it powered during the ~2 minutes. If anything fails before flashing, nothing changes.
- **Roam host (Pi OS + router + apps):** the Pi does the update (`/usr/local/lib/roam/roam-update`, started by `roam-update.path` when the Updates page asks): it downloads and verifies everything first, saves the router settings (`sysupgrade -b`), swaps in the new router, and checks it answers. **If the new router doesn't come up within 3 minutes, or the update stops halfway, the Pi puts the previous router and host files back.** New app versions are downloaded before the swap. Log: `/var/log/roam-update.log`; settings saved before each update: `/var/lib/roam-settings-before-<version>.tgz` (newest 3).
- **Release key:** `keys/roam-release.pub` (built into every image). The secret key is the `ROAM_SIGNING_KEY` repository secret; maintainers: see [RELEASING.md](RELEASING.md).
- **Testing:** `uci set roam.update.base_url=http://host:port/dir` (router) or `ROAM_UPDATE_BASE=...` in `/etc/roam/host.conf` (Pi) points the updater at a folder with release files instead of GitHub.

**Tested** (x86 VMs, local release server):
- **Standalone:** 1.0.0 → 1.0.1 from the Updates page. Wi-Fi name, broadcast power, admin password and update settings were kept; the page followed the restart and reconnected. A checksum list with an added line was refused (bad signature), and a corrupted firmware under a valid signature was refused before flashing.
- **Roam host:** updates started from the router's page through `roam-update.path`. 1.0.0 → 1.0.1 → 1.0.3 kept the router's settings and password. A release whose router can't start (1.0.2) was rolled back after 3 minutes, and the router showed "Update undone". An updater stopped on purpose right after the swap rolled back within seconds.
- **Bugs found by these tests and fixed:** under systemd, `lxc-attach` couldn't find `/bin/sh` (systemd's PATH), so every update from the page would have failed or rolled back; and the update overwrote the running updater script, which crashed it with the router stopped. The updater now runs from a copy and has the stop-halfway rollback.

## Software sources

**The router** (the standalone image, and the container in the Pi image):

| What | Source | How it is checked |
|---|---|---|
| All installed packages (LuCI, WireGuard, OpenVPN, banIP, Adblock, https-dns-proxy, ...) | Official OpenWrt feeds, `downloads.openwrt.org`, version in `versions.env` | Image Builder by OpenWrt's SHA-256 list; packages by OpenWrt's signatures |
| `teleport-client` (UniFi Teleport, experimental; **not an OpenWrt package**) | [sinnet3000/teleport-client](https://github.com/sinnet3000/teleport-client) (unofficial, MIT), built from source with `src/teleport/roam-tun.patch` | Pinned to a commit; Go toolchain by SHA-256 |
| Roam's pages, theme and scripts | This repository | |

**The Pi image** (Roam host) adds:

| What | Source | How it is checked |
|---|---|---|
| Operating system, kernel, Wi-Fi drivers and firmware | Raspberry Pi OS Lite (64-bit) | SHA-256 pinned in `versions.env` |
| LXC, Docker, `iw`, `usbmuxd` and other host tools | Raspberry Pi OS package sources (Debian and Raspberry Pi); newest at build time, so two builds can differ slightly | Signatures of those sources |
| RomM, MariaDB | Docker Hub (`rommapp/romm`, `mariadb`) | Digest pinned in `src/host/apps/compose.yml` |
| Plex (closed source) | LinuxServer.io (`lscr.io/linuxserver/plex`) | Digest pinned in `src/host/apps/compose.yml` |
| Jellyfin | Docker Hub (`jellyfin/jellyfin`, the official image) | Digest pinned in `src/host/apps/compose.yml` |
| Roam-Photos: Immich server and its Postgres | GitHub Container Registry (`ghcr.io/immich-app/immich-server`, `ghcr.io/immich-app/postgres`), with Valkey from Docker Hub; the versions in Immich's own `docker-compose.yml` for that release | Digest pinned in `src/host/apps/compose.yml`; downloaded when first turned on |

**Downloaded while running:** blocklists (Adblock: HaGeZi; banIP: the lists you choose), which are data and not programs, and Roam updates from this project's GitHub releases (see Updates).

## Rebuild

```
./build.sh            # Raspberry Pi 4 image  -> output/
./build.sh rpi5       # Raspberry Pi 5 image (also CM5; PCIe HAT drivers)
./build.sh rpi3       # Raspberry Pi 3 image (also 3A+/3B+/Zero 2 W/Pi 2 v1.2)
./build.sh x86test    # x86 VM test image with simulated radios (+ a fake "HotelWiFi")
./build.sh release    # everything for a GitHub release -> output/release/ (see RELEASING.md)
```

Versions (Roam, OpenWrt, Raspberry Pi OS and its checksum) are set in `versions.env`; app image versions and digests are pinned in `src/host/apps/compose.yml`.

The OpenWrt Image Builder is downloaded to `~/openwrt-ib/` and checked against OpenWrt's sha256sums. Its Makefiles can't handle the space in this folder's name, which is why it lives there.

**Where things live:**
- Interface source: `src/files/`
  - Theme: `usr/share/ucode/luci/template/themes/roam/` and `www/luci-static/roam/`
  - Pages: `www/luci-static/resources/view/roam/`
  - First-boot defaults: `etc/uci-defaults/95-roam-defaults`
  - Wi-Fi setup and MAC helpers: `usr/libexec/roam/`
- Test-only files: `src/test-files/`
- Package list: the top of `build.sh`

---

# Roam host: router + games + Plex on Raspberry Pi OS

Instead of the standalone image, a Pi 4 or Pi 5 can run **Raspberry Pi OS (64-bit)**. On top of that:
- **The router:** Roam OpenWrt runs as an LXC container, with the same interface and features. The container gets the Pi's Ethernet port, both Wi-Fi radios and USB tethering devices.
- **The apps:** they run in Docker next to the router and are reachable only from the router's own network:

| What | Address |
|---|---|
| Router | http://192.168.8.1 |
| Games (RomM, play in the browser) | http://games.lan (or http://192.168.8.2) |
| Plex | http://plex.lan:32400/web |
| Jellyfin (off until turned on) | http://jellyfin.lan:8096 |
| Roam-Photos (off until turned on) | http://photos.lan:2283 (or http://192.168.8.2:2283) |
| The Pi itself (SSH) | 192.168.8.2 |

The router's **Dashboard** gets an **Apps** card showing whether Games, Plex, Jellyfin and Roam-Photos are running (apps you left off don't count as missing), with their addresses and buttons to open the ones that run. The buttons open the Pi's address (192.168.8.2) rather than the `.lan` names: those need the router's DNS, which a device's VPN, iCloud Private Relay or the browser's own secure DNS can bypass ("server not found"). The sidebar's **Apps** page has the details: where to put ROMs and media, and what to do on the first visit. The router itself checks the status (`/usr/libexec/roam/app-status`), so it works over HTTPS and from any device.

## Roam-Photos (your own photo backup)

**Roam-Photos** is [Immich](https://immich.app), a self-hosted photo and video library. The Immich app on an iPhone or Android phone backs up new photos and videos to the router whenever the phone is on its Wi-Fi, instead of to iCloud or Google Photos. Albums, the timeline and shared albums work in the app and in a browser at http://photos.lan:2283.

- **Off until you turn it on:** Apps › Roam-Photos › **Turn on Roam-Photos**. It is not in the ready-to-flash image: the Pi downloads it then (about 1 GB, by digest like the other apps), so the router needs Internet once.
- **Your account first:** the first account in Immich becomes its admin. The Pi creates yours while Immich is reachable from the Pi only (127.0.0.1), then opens it to your network with sign-up switched off entirely (`IMMICH_ALLOW_SETUP=false`), so nobody else can create an admin account.
- **On a USB drive, never the SD card:** photos go on the drive the apps were installed with (`/srv/roam/photos`), or on any USB drive with a file system (exFAT, NTFS, ext4, FAT32), which the Pi mounts on `/srv/roam-photos` and uses the folder `Roam-Photos`. Nothing on the drive is erased. The database stays on the SD card (`/var/lib/roam-apps/photos-db`), because Postgres needs a Linux file system. If the drive is missing at a start, Roam-Photos stays off (**USB drive missing**) rather than filling the SD card.
- **Settings it gets:** no face or object recognition (Immich's machine-learning container is not installed; too heavy for a Pi), no check for new Immich versions (Roam updates it), no online map tiles, and Immich's nightly database backup on, next to the photos. Before an update restarts it with a new Immich version, the Pi saves another copy of the database there (`backups/roam-before-<version>.sql.gz`).
- **Warnings on the Apps page:** free space, FAT32's 4 GB file limit, and power: on a Pi 5 without a 5 V / 5 A supply, the USB ports share 600 mA, and a bus-powered hard disk can drop off while it spins up. The card says so for a hard disk, and counts the times the USB ports hit their limit.
- **Only copy:** unless you keep another copy (for example, copy the drive to a computer now and then), a failed drive loses the photos on it.
- **Turn off** stops it (Immich, its database and Redis); photos and the account stay. To start over with a new account (photos stay on the drive): `sudo systemctl stop roam-apps && sudo rm -f /var/lib/roam-apps/photos/setup-done && sudo find /var/lib/roam-apps/photos-db -mindepth 1 -delete && sudo systemctl start roam-apps`, then turn it on again.
- **Jobs one at a time:** thumbnails and file details are made one file at a time, so a big first sync is slower but Immich's memory stays around 1 GB on a 4 GB Pi.

**Tested** on a Pi 5 4 GB (1.0.17, 2026-12-08, 3 A supply, Samsung FIT flash drive): turned on from the Apps page in 3½ minutes including the download; the account was the only one, a second admin sign-up was refused, the setup address was closed afterwards and the settings applied. The iPhone app backed up photos and videos (84 items) with no restarts, no under-voltage or USB over-current, at least 1.4 GB of memory left during the sync and the processor at most 67 °C. Off, on again and a missing drive at start tested in Docker on a PC.

## How it fits together

```
 hotel/home Wi-Fi ── brcmfmac ┐                          ┌─ Panda (AP) ── your devices
 phone (USB tether) ──────────┤   OpenWrt container      ├─ eth0 (LAN port)
                              │   192.168.8.1            └─ lanhost ═══ rhost (Pi OS, 192.168.8.2)
                                                                          ├─ RomM  :80
                                                                          ├─ Plex  :32400
                                                                          ├─ Jellyfin :8096
                                                                          └─ Roam-Photos :2283
```

- **The host is a LAN client.** Its internet goes through the router, so the router's firewall, VPN, kill switch and encrypted DNS also cover the Pi and its apps.
- **Hot-plugged devices** (a re-plugged Wi-Fi adapter, a USB-tethered phone) are handed to the router automatically through a udev rule.
- **If the router container stops or fails,** the Ethernet port goes back to Pi OS on DHCP, so the Pi can still be reached for repairs.
- **Storage:** app settings are on the SD card in `/var/lib/roam-apps`. Media and games are on the USB drive mounted at `/srv/roam`:
  - `media/{Movies,TV Shows,Music}`
  - `games/library/roms/<console>`

## Ready-to-flash image (easiest)

`output/roam-host-<version>.img.xz` (for the Pi 4 and the Pi 5) is Raspberry Pi OS Lite (64-bit, trixie) with everything bundled: the router, RomM, Plex, Jellyfin and all the packages they need. It needs no Internet to set up.

1. **Flash it** to an SD card of 8 GB or more. In Raspberry Pi Imager choose "Use custom" (or use `xz -dc … | sudo dd of=/dev/sdX bs=4M`). Don't apply OS customisation: the image already has cloud-init settings on the boot partition (`user-data`: user `roam`, hostname `roam-host`, SSH by key only). **For SSH access, add your public key to `user-data` on the boot partition before the first boot** (instructions are in the file); then `ssh roam@192.168.8.2`. Builds use `src/host-image/boot/user-data` if you create one (it is not in git, since it holds your key), otherwise the template `user-data.example`.
2. **Boot the Pi.** The first start takes about 5–10 minutes:
   1. The SD card's root partition is expanded.
   2. The bundled packages are installed.
   3. **The router starts.** http://192.168.8.1 works from a device plugged into the Ethernet port. Wi-Fi stays off until you set it up there (see First start).
   4. The app images are loaded, and RomM starts. Plex and Jellyfin are installed but stay off until you link or turn them on (steps 4 and 5). Roam-Photos is downloaded only when you turn it on (step 6).

   While this runs, the router's Dashboard shows **"Setting up"** with the current step. The log is in `/var/log/roam-firstboot.log`. If something fails, the setup runs again at the next boot.
3. **Optional:** options for `install.sh` can go in `roam-options.txt` on the boot partition, on one line, e.g. `--plex-claim claim-xxxx`.
4. **Link Plex to your Plex account** (once): Apps › Plex › **Link your Plex account**. Get a code at https://plex.tv/claim (valid 4 minutes), paste it, and the Pi starts Plex and links it (the first start takes a minute or two); then add libraries in Plex. Until then Plex shows **Off until linked** and isn't running: an unlinked Plex server can be taken over by anyone who reaches it. If linking fails, Plex is stopped again.
5. **Jellyfin (optional):** Apps › Jellyfin › **Turn on Jellyfin**, then choose a user name and password. In about half a minute the Pi sets Jellyfin up with that account (remote access off) and adds Movies, TV Shows and Music libraries from the same media folders Plex uses (read-only). Sign in at http://jellyfin.lan:8096 or with the Jellyfin app. Unlike Plex it needs no online account and works with no Internet at all. **Turn off** stops it and frees its memory (about 200–400 MB); the account and libraries stay. To start over with a new account: `sudo systemctl stop roam-apps && sudo find /var/lib/roam-apps/jellyfin -mindepth 2 -delete && sudo systemctl start roam-apps`.
6. **Roam-Photos (optional):** plug a USB drive into the Pi, then Apps › Roam-Photos › **Turn on Roam-Photos** and choose an email, name and password. See [Roam-Photos](#roam-photos-your-own-photo-backup).

**If Games stays "Starting / stopped"** while Plex runs (an image built before 26 Nov 2026), the game database's one-time setup timed out. If you haven't created a RomM account yet, reset it on the Pi: `sudo systemctl stop roam-apps && sudo find /var/lib/roam-apps/romm-db -mindepth 1 -delete && sudo systemctl start roam-apps`, then allow about 3 minutes. Newer images set up and check the database before starting the apps.

Afterwards, to put media and games on a USB drive: `sudo /opt/roam-setup/install.sh --usb /dev/sda1` (settings are kept), then reboot.

Build it with `./build.sh ct-arm64 && ./build.sh host-bundle && ./build.sh host-image`. This needs Docker, and no root on the build machine:
- **Images:** pulls the arm64 app images by digest and `docker save`s them.
- **Packages:** downloads the Pi OS packages with apt, resolved against the image's own package database, and checks that they install offline.
- **Assembly:** grows and fills the image inside a throw-away privileged container.

## Install on an existing Raspberry Pi OS

1. **Flash Raspberry Pi OS Lite (64-bit)** to an SD card with Raspberry Pi Imager. Under "OS customisation":
   - set hostname `roam-host`, a username and a password
   - enable SSH with public-key login
   - leave Wi-Fi unconfigured
2. **Connect the Pi's Ethernet to a network with Internet,** plug in the USB drive, and boot.
3. **Copy `output/roam-host/` to the Pi and run:** `sudo ./install.sh --usb /dev/sda1` (add `--plex-claim claim-…` if you like). Nothing on the network changes yet.
4. **Optional:** bring over your settings from the standalone router with `sudo ./migrate-settings.sh <backup>.tar.gz`.
5. **Run `sudo reboot`.** From then on the Pi is the router.

**Tested** in an x86 Debian 13 VM with simulated Wi-Fi:
- **Install and boot:** the install runs and OpenWrt boots inside the container.
- **Wi-Fi:** the radios are handed over and the access point comes up.
- **Uplink:** the router went online through a handed-over uplink NIC.
- **Host link:** the host reached the internet through the router, and `games.lan` / `plex.lan` resolved.
- **Apps:** RomM and Plex served their pages.
- **Hotplug:** a newly appearing tethering device was moved into the router.
- **Restarts:** stopping and restarting the router (Ethernet returned to the host and moved back), and a full reboot, all came back on their own.
- **Real Pi 4 (8 GB):** deployed and survived an unattended reboot.
  - **Router:** Wi-Fi uplink with random MAC, access point, and settings migrated from the standalone router.
  - **Apps and memory:** RomM and Plex reachable as `games.lan` and `plex.lan`; about 740 MB of RAM in use.
  - **Fix found on real hardware:** Pi OS's NetworkManager keeps Wi-Fi soft-blocked until a country is set. The installer and the start hook now run `nmcli radio wifi on`.
- **First-start path** (`install.sh --images … --start`, which the image's first boot uses), tested in the VM: router up first, app images loaded from the archive, apps started, all services enabled, and the Dashboard progress file cleared.
- **First flash on the real Pi failed:** the router never came up. `apt-get install ./debs/*.deb` preferred its online sources for the same package versions, so with no internet it failed. The build-time `apt -s` check couldn't catch this, because simulation never downloads. Now:
  - **Install:** first boot installs the bundle with `dpkg -i`.
  - **Build check:** apt sees only a local repository made from the bundled packages and must resolve the whole install. It was confirmed to fail when a package is removed.
  - **Result:** after the fix, the same Pi finished setting up offline, with router, games and Plex all answering.
- **Second flash on the real Pi: router and Plex fine, Games stuck on "Starting".** MariaDB creates RomM's database and user only on its very first start, and gives up if its temporary server takes over 30 s, which happened on the busy first boot. Every later start reused the half-built database, so RomM was refused ("Host … is not allowed to connect"). The installer now does that first start on its own, waits for MariaDB's "init process done", and wipes and retries if it failed. Tested on the Pi: database ready in 37 s, Games answering about 2½ minutes later.
- **RomM "No scan worker is listening" (real Pi):** the Pi has no battery-backed clock, so it boots with an old time and jumps forward once the router has internet. RomM's job queue (Valkey) expires keys by wall-clock time, so the jump wiped the workers' registrations. Their next heartbeats recreated records that listed no queues, so RomM saw no scan worker. `roam-clock-jump.timer` (`OnClockChange`) now runs `/usr/local/lib/roam/clock-jump`, which restarts RomM after any jump of more than 60 s. Tested on the Pi: a 2-minute jump triggered the restart, and the scan worker came back.
- **Third flash: Plex "no access", scan worker gone again.** Plex Media Server was running but unclaimed (no claim code in the image), so signing in was refused. The Apps page now links it with a plex.tv/claim code: the router posts it to Plex's `/myplex/claim`, which Plex accepts from its local network (tested with a fake code: plex.tv answered 403 and the page showed the error). The clock-jump watcher had been enabled during first boot but only starts at the next boot, so the first boot's NTP jump wasn't caught; first boot now starts it.
- **First-run password, tested in the x86 VM:** setup page shown on a fresh boot. Sign-in with an empty or made-up password was refused, and SSH refused `root` with no password. Requests from another site, a DNS-rebinding host name, or without Origin/Referer were rejected; each strong-password rule was enforced by the router. A suggested password signed straight in, then worked for sign-in and SSH, and setup mode ended. With the switch off, `abc` was accepted.
- **Fourth flash: Games stuck on "Starting" again.** The clock-jump watcher restarted RomM while RomM was still building its database on first boot (the router got Internet in the middle of it). MariaDB can't undo half-applied table changes, so every later start failed ("Duplicate key"). The watcher now waits until RomM's page answers before restarting it (up to 20 minutes). Tested on the Pi: a jump during RomM's startup was held until RomM was up, then RomM restarted cleanly and the scan worker registered.
- **Watchdog fix found in the VM:** OpenWrt's procd grabbed the host's hardware watchdog, so the VM hard-reset about 30 s after the router stopped. The container is now denied `/dev/watchdog` (`lxc.cgroup2.devices.deny = c 10:130`). On a Pi, Pi OS's systemd holds the watchdog anyway.

**Limits:**
- **Plex and Jellyfin transcoding:** the Pi 4 and Pi 5 can't hardware-encode video for them. Direct play is fine; software transcoding manages about one 1080p stream.
- **Firmware upgrades:** use the router's **Updates** page (the stock firmware-flash page doesn't apply to the container). `install.sh` on an existing installation keeps the current router; it does not upgrade it.
