const toHexBytes = s => [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, "0")).join("");
const intToHex = (n, bytes) => (n >>> 0).toString(16).padStart(bytes * 2, "0");
const ipToHex = ip => {
    const o = String(ip).trim().split(".").map(x => Math.max(0, Math.min(255, +x || 0)));
    while (o.length < 4) o.push(0);
    return o.slice(0, 4).map(x => intToHex(x, 1)).join("");
};
const isValidIp = ip => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(String(ip).trim());
const macHex = m => {
    const c = cleanHex(m);
    return c.length === 12 ? c : "000000000000";
};
const fmtMac = m => cleanHex(m).padEnd(12, "0").slice(0, 12).match(/.{2}/g).join(":");

const onesChecksum = h => {
    if (h.length % 4) h += "00";
    let s = 0;
    for (let i = 0; i < h.length; i += 4) s += parseInt(h.slice(i, i + 4), 16);
    while (s >>> 16) s = (s & 0xffff) + (s >>> 16);
    return intToHex(~s & 0xffff, 2);
};
const ipv4Checksum = onesChecksum;
const l4Checksum = (srcIp, dstIp, protoNum, l4HexNoCs) => {
    const len = l4HexNoCs.length / 2;
    const pseudo = ipToHex(srcIp) + ipToHex(dstIp) + "00" + intToHex(protoNum, 1) + intToHex(len, 2);
    const cs = onesChecksum(pseudo + l4HexNoCs);
    return protoNum === 17 && cs === "0000" ? "ffff" : cs;
};
const crc32Hex = hex => {
    let c = 0xffffffff;
    for (let i = 0; i < hex.length; i += 2) {
        c ^= parseInt(hex.slice(i, i + 2), 16);
        for (let b = 0; b < 8; b++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    const v = (~c) >>> 0;
    return [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff]
        .map(x => intToHex(x, 1)).join("");
};
const encodeDnsName = domain => {
    const labels = String(domain || "osi.alimad.co").trim().toLowerCase().replace(/\.$/, "").split(".").filter(Boolean);
    return labels.map(l => intToHex(l.length, 1) + toHexBytes(l)).join("") + "00";
};
const P = (name, bytes, color, desc) => ({ name, length: bytes * 8, color, desc });

const STATE = {
    host: "osi.alimad.co",
    ttl: 64,
    clientPort: 54321,
    serverPort: 443,
    dnsPort: 40213
};

const NODES = {
    laptop:   { x: 65,  y: 150, l: "your device",    ip: "192.168.1.42",    mac: "08:00:27:8e:75:11" },
    router:   { x: 195, y: 150, l: "home router",    ip: "192.168.1.1",     mac: "00:1a:2b:3c:4d:5e" },
    isp:      { x: 325, y: 150, l: "your isp",       ip: "203.0.113.1",     mac: "aa:bb:cc:11:22:33" },
    resolver: { x: 455, y: 65,  l: "cloudflare dns", ip: "1.1.1.1",         mac: "24:a4:3c:01:01:01" },
    root:     { x: 605, y: 28,  l: "root server",    ip: "198.41.0.4",      mac: "02:42:c6:29:00:04" },
    tld:      { x: 700, y: 88,  l: ".co server",     ip: "156.154.100.25",  mac: "02:42:9c:9a:64:19" },
    auth:     { x: 700, y: 150, l: "dina.ns.cf",     ip: "108.162.192.104", mac: "f4:52:14:c0:a8:68" },
    web:      { x: 565, y: 225, l: "osi.alimad.co",  ip: "104.21.55.112",   mac: "24:a4:3c:68:15:37" }
};

const LAYER_COLOR = {
    l2: "#e63946",
    l3: "#0077b6",
    l4: "#ee43e8",
    l7: "#06d6a0"
};

const EDGES = [
    ["laptop", "router"], ["router", "isp"], ["isp", "resolver"],
    ["resolver", "root"], ["resolver", "tld"], ["resolver", "auth"], ["isp", "web"]
];

const route = (a, b) => {
    const q = [[a]], seen = new Set([a]);
    while (q.length) {
        const p = q.shift(), n = p.at(-1);
        if (n === b) return p;
        for (const [x, y] of EDGES) {
            const m = x === n ? y : y === n ? x : null;
            if (m && !seen.has(m)) { seen.add(m); q.push([...p, m]); }
        }
    }
};

function syncTopoLabels(root = document) {
    const tldPart = (STATE.host.split(".").pop() || "co").toLowerCase();

    NODES.laptop.l   = NODES.laptop.ip === "192.168.1.42"  ? "your device"    : "client";
    NODES.router.l   = NODES.router.ip === "192.168.1.1"   ? "home router"    : "router";
    NODES.isp.l      = NODES.isp.ip === "203.0.113.1"      ? "your isp"       : "isp";
    NODES.resolver.l = NODES.resolver.ip === "1.1.1.1"     ? "cloudflare dns" : "dns";
    NODES.root.l     = NODES.root.ip === "198.41.0.4"      ? "root server"    : "root dns";
    NODES.tld.l      = `.${tldPart} server`;
    NODES.auth.l     = NODES.auth.ip === "108.162.192.104" ? "dina.ns.cf"     : "auth dns";
    NODES.web.l      = STATE.host;

    root.querySelectorAll(".topo-svg").forEach(svg => {
        Object.entries(NODES).forEach(([k, n]) => {
            const g = svg.querySelector(`g[data-n="${k}"]`);
            if (!g) return;
            g.querySelector(".t1").textContent = n.l;
            g.querySelector(".t2").textContent = n.ip || "gateway";
        });
    });
    syncPageVars();
}

function syncPageVars() {
    document.querySelectorAll("[data-var]").forEach(el => {
        const k = el.dataset.var;
        if (k === "host") el.textContent = STATE.host;
        else if (k === "webIp") el.textContent = NODES.web.ip;
        else if (k === "webIpHex") el.textContent = ipToHex(NODES.web.ip).match(/../g).join(" ");
        else if (k === "clientPort") el.textContent = STATE.clientPort;
        else if (k === "serverPort") el.textContent = STATE.serverPort;
        else if (k === "resolverIp") el.textContent = NODES.resolver.ip;
        else if (k === "url") el.textContent = `https://${STATE.host}`;
    });
}

function drawTopo(el) {
    el.innerHTML = `<svg viewBox="0 0 770 265" class="topo-svg">
        <defs>
            <marker id="arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#06d6a0"/>
            </marker>
        </defs>
        ${EDGES.map(([a, b]) => `<line data-e="${a}-${b}" x1="${NODES[a].x}" y1="${NODES[a].y}" x2="${NODES[b].x}" y2="${NODES[b].y}"/>`).join("")}
        <line class="flow-line" x1="-20" y1="-20" x2="-20" y2="-20" marker-end="url(#arr)"/>
        ${Object.entries(NODES).map(([k, n]) => `
            <g data-n="${k}">
                <rect x="${n.x - 54}" y="${n.y - 19}" width="108" height="38" rx="2"/>
                <text x="${n.x}" y="${n.y - 3}" class="t1">${n.l}</text>
                <text x="${n.x}" y="${n.y + 11}" class="t2">${n.ip || "gateway"}</text>
            </g>
        `).join("")}
        <circle r="6" cx="-20" cy="-20" class="pk"/>
    </svg>`;
    return el.querySelector(".pk");
}

function pkt(o) {
    const S = NODES[o.from], D = NODES[o.to], app = o.app || { hex: "", parts: [] };
    const hopSrc = NODES[o.hopFrom || o.from];
    const hopDst = NODES[o.hopTo || o.to];
    const sm = hopSrc.mac, dm = hopDst.mac;
    const hopIdx = o.hopIdx || 0;
    const ttl = Math.max(0, (o.ttl ?? STATE.ttl) - hopIdx);

    let l4, l4p;
    if (o.proto === "udp") {
        const len = 8 + app.hex.length / 2;
        const l4NoCs = intToHex(o.sp, 2) + intToHex(o.dp, 2) + intToHex(len, 2) + "0000" + app.hex;
        const uCs = l4Checksum(S.ip, D.ip, 17, l4NoCs);
        l4 = intToHex(o.sp, 2) + intToHex(o.dp, 2) + intToHex(len, 2) + uCs;
        l4p = [
            P("source port", 2, LAYER_COLOR.l4, `${o.sp}, randomly assigned to the app on our computer so replies know which app to go back to`),
            P("dest port", 2, LAYER_COLOR.l4, `${o.dp}${o.dp === 53 ? ", dns servers listen on this port" : ""}`),
            P("length of content", 2, LAYER_COLOR.l4, `${len} bytes including this udp header and the message inside`),
            P("checksum", 2, LAYER_COLOR.l4, `0x${uCs}, makes sure data has not been corrupted in transit`)
        ];
    } else {
        const hdrNoCs = intToHex(o.sp, 2) + intToHex(o.dp, 2) + o.seq + o.ack + "50" + o.flags + "faf0" + "0000" + "0000";
        const tCs = l4Checksum(S.ip, D.ip, 6, hdrNoCs + app.hex);
        l4 = intToHex(o.sp, 2) + intToHex(o.dp, 2) + o.seq + o.ack + "50" + o.flags + "faf0" + tCs + "0000";
        l4p = [
            P("source port", 2, LAYER_COLOR.l4, `${o.sp}, randomly assigned to the app on our computer so replies know which app to go back to`),
            P("dest port", 2, LAYER_COLOR.l4, `${o.dp}${o.dp === STATE.serverPort ? ", https web servers usually listen on this port" : ""}`),
            P("seq number", 4, LAYER_COLOR.l4, "tracks the position of this piece of data in the conversation"),
            P("ack number", 4, LAYER_COLOR.l4, "tells the other computer the next byte we expect to receive"),
            P("hdr len + flags", 2, LAYER_COLOR.l4, o.fl),
            P("window", 2, LAYER_COLOR.l4, "how many bytes this computer can buffer before asking the sender to slow down"),
            P("checksum", 2, LAYER_COLOR.l4, `0x${tCs}, makes sure data has not been corrupted in transit`),
            P("urgent ptr", 2, LAYER_COLOR.l4, "0x0000, unused in normal web traffic")
        ];
    }

    const pay = l4 + app.hex;
    const protoHex = o.proto === "udp" ? "11" : "06";
    const noCs = "4500" + intToHex(20 + pay.length / 2, 2) + "1c46" + "4000" + intToHex(ttl, 1) + protoHex + "0000" + ipToHex(S.ip) + ipToHex(D.ip);
    const cs = ipv4Checksum(noCs);
    const ip = noCs.slice(0, 20) + cs + noCs.slice(24);
    const frameBody = macHex(dm) + macHex(sm) + "0800" + ip + pay;
    const fcs = crc32Hex(frameBody);
    const hex = frameBody + fcs;

    const parts = [
        P("destination mac", 6, LAYER_COLOR.l2, `${dm} (${hopDst.l}), rewritten at every hop for the next device`),
        P("source mac", 6, LAYER_COLOR.l2, `${sm} (${hopSrc.l}), the device handing off the frame right now`),
        P("ethertype / protocol", 2, LAYER_COLOR.l2, "0x0800, tells the receiver there is an ipv4 packet inside"),
        P("ip header", 12, LAYER_COLOR.l3, `ipv4, ttl = ${ttl} hops left, protocol = ${o.proto === "udp" ? "17 (udp)" : "6 (tcp)"}, checksum 0x${cs}`),
        P("source ip", 4, LAYER_COLOR.l3, `${S.ip} (${S.l}), stays the same from start to finish`),
        P("dest ip", 4, LAYER_COLOR.l3, `${D.ip} (${D.l}), the final destination on the internet`),
        ...l4p,
        ...app.parts,
        P("frame checksum (crc-32)", 4, LAYER_COLOR.l2, `0x${fcs}, makes sure the whole frame was not corrupted on this link`)
    ];
    return { binary: hex2bin(hex), parts };
}

function icmpTimeExceeded(routerKey, dstKey, droppedIpAndL4Hex, hop = null) {
    const S = NODES[routerKey], D = NODES[dstKey];
    const hopSrc = NODES[hop?.hopFrom || routerKey];
    const hopDst = NODES[hop?.hopTo || dstKey];
    const ttl = Math.max(0, 64 - (hop?.hopIdx || 0));
    const quoted = droppedIpAndL4Hex.slice(0, 56);
    const icmpNoCs = "0b00" + "0000" + "00000000" + quoted;
    const icmpCs = onesChecksum(icmpNoCs);
    const icmp = "0b00" + icmpCs + "00000000" + quoted;

    const noCs = "4500" + intToHex(20 + icmp.length / 2, 2) + "1c46" + "4000" + intToHex(ttl, 1) + "01" + "0000" + ipToHex(S.ip) + ipToHex(D.ip);
    const ipCs = ipv4Checksum(noCs);
    const ip = noCs.slice(0, 20) + ipCs + noCs.slice(24);
    const frameBody = macHex(hopDst.mac) + macHex(hopSrc.mac) + "0800" + ip + icmp;
    const fcs = crc32Hex(frameBody);

    return {
        binary: hex2bin(frameBody + fcs),
        parts: [
            P("destination mac", 6, LAYER_COLOR.l2, `${hopDst.mac} (${hopDst.l}), next hop on the way back`),
            P("source mac", 6, LAYER_COLOR.l2, `${hopSrc.mac} (${hopSrc.l}), the device forwarding this error`),
            P("ethertype / protocol", 2, LAYER_COLOR.l2, "0x0800, tells the receiver there is an ipv4 packet inside"),
            P("ip header", 12, LAYER_COLOR.l3, `ipv4, ttl = ${ttl} hops left, protocol = 1 (icmp), checksum 0x${ipCs}`),
            P("source ip", 4, LAYER_COLOR.l3, `${S.ip} (${S.l}), the router that dropped the packet`),
            P("dest ip", 4, LAYER_COLOR.l3, `${D.ip} (${D.l}), sending the error back to the original sender`),
            P("icmp type + code", 2, LAYER_COLOR.l4, "type 11, code 0 = time exceeded (ttl hit 0 so the packet was dropped)"),
            P("icmp checksum", 2, LAYER_COLOR.l4, `0x${icmpCs}, makes sure this error message was not corrupted`),
            P("unused", 4, LAYER_COLOR.l4, "0x00000000, reserved empty space"),
            P("dropped packet quote", quoted.length / 2, LAYER_COLOR.l7, "copy of the dropped ipv4 header + first 8 bytes so the sender knows which packet died"),
            P("frame checksum (crc-32)", 4, LAYER_COLOR.l2, `0x${fcs}, makes sure the whole frame was not corrupted on this link`)
        ]
    };
}

const dnsQ = () => {
    const dnsName = encodeDnsName(STATE.host);
    return {
        hex: "1a2b" + "0100" + "0001000000000000" + dnsName + "00010001",
        parts: [
            P("dns id", 2, LAYER_COLOR.l7, "unique number for this question, the answer repeats it so we can match them up"),
            P("flags", 2, LAYER_COLOR.l7, "standard query, recursion desired (asks the resolver to do the lookup for us)"),
            P("counts", 8, LAYER_COLOR.l7, "1 question, 0 answers"),
            P(`name: ${STATE.host}`, dnsName.length / 2, LAYER_COLOR.l7, "the website name we want the ip address for"),
            P("type + class", 4, LAYER_COLOR.l7, "A (asking for an ipv4 address), IN (internet)")
        ]
    };
};

const dnsA = () => {
    const dnsName = encodeDnsName(STATE.host);
    const ansIpHex = ipToHex(NODES.web.ip);
    return {
        hex: "1a2b" + "8180" + "0001000100000000" + dnsName + "00010001" + "c00c" + "00010001" + "0000012c" + "0004" + ansIpHex,
        parts: [
            P("dns id", 2, LAYER_COLOR.l7, "same id as the question so your device knows this is the reply"),
            P("flags", 2, LAYER_COLOR.l7, "response, recursion available"),
            P("counts", 8, LAYER_COLOR.l7, "1 question, 1 answer"),
            P("question", dnsName.length / 2 + 4, LAYER_COLOR.l7, "the original question, repeated back"),
            P("answer name", 2, LAYER_COLOR.l7, "0xc00c, shortcut pointing to the same website name above"),
            P("type + class", 4, LAYER_COLOR.l7, "A (ipv4 address), IN (internet)"),
            P("cache ttl", 4, LAYER_COLOR.l7, "0x12c = remember this answer for 300 seconds before asking again"),
            P("rdlength", 2, LAYER_COLOR.l7, "4 bytes follow (the size of an ipv4 address)"),
            P("ip address", 4, LAYER_COLOR.l7, `${ansIpHex.match(/../g).join(" ")} = ${NODES.web.ip}, the answer we needed`)
        ]
    };
};

const tlsRec = (type, body) => "16" + "0303" + intToHex(body.length / 2 + 4, 2) + type + intToHex(body.length / 2, 3) + body;
const clientHello = () => {
    const sni = toHexBytes(STATE.host), entry = "00" + intToHex(sni.length / 2, 2) + sni;
    const list = intToHex(entry.length / 2, 2) + entry;
    const exts = "0000" + intToHex(list.length / 2, 2) + list + "002b0003020304";
    const body = "0303" + "ab".repeat(32) + "00" + "0002" + "1301" + "0100" + intToHex(exts.length / 2, 2) + exts;
    return {
        hex: tlsRec("01", body),
        parts: [
            P("tls record hdr", 5, LAYER_COLOR.l7, "marks this as a tls handshake message"),
            P("handshake hdr", 4, LAYER_COLOR.l7, "type 1 = clienthello, starting the encrypted setup"),
            P("random", 34, LAYER_COLOR.l7, "tls version + 32 random bytes used later to build shared keys"),
            P("session + ciphers", 9, LAYER_COLOR.l7, "lists the encryption methods we support (TLS_AES_128_GCM_SHA256)"),
            P("extensions", exts.length / 2, LAYER_COLOR.l7, `includes sni = ${STATE.host}, sent unencrypted so the server picks the right certificate`)
        ]
    };
};

const serverHello = () => {
    const body = "0303" + "cd".repeat(32) + "00" + "1301" + "00" + "0006" + "002b00020304";
    return {
        hex: tlsRec("02", body),
        parts: [
            P("tls record hdr", 5, LAYER_COLOR.l7, "marks this as a tls handshake message"),
            P("handshake hdr", 4, LAYER_COLOR.l7, "type 2 = serverhello, the server's reply"),
            P("random", 34, LAYER_COLOR.l7, "server's own 32 random bytes for building the encryption keys"),
            P("chosen cipher", 4, LAYER_COLOR.l7, "0x1301, the encryption method the server picked from our list"),
            P("extensions", 8, LAYER_COLOR.l7, "confirms tls 1.3 will be used")
        ]
    };
};

const encApp = (txt) => {
    const h = toHexBytes(txt), enc = h.replace(/../g, (b, i) => intToHex(parseInt(b, 16) ^ ((0xa5 + i / 2) & 0xff), 1));
    return {
        hex: "17" + "0303" + intToHex(enc.length / 2, 2) + enc,
        parts: [
            P("tls record hdr", 5, LAYER_COLOR.l7, "0x17 = encrypted application data"),
            P("encrypted http", enc.length / 2, LAYER_COLOR.l7, "scrambled so nobody on the wire can read it (simple xor demo here, real tls uses aes-gcm)")
        ]
    };
};

const getHREQ = () => `GET / HTTP/1.1\r\nHost: ${STATE.host}\r\n\r\n`;
const HRES = "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n\r\n<html><body>hey there!</body></html>";
const plainApp = (txt, c1, c2) => {
    const i = txt.indexOf("\r\n\r\n") + 4;
    return {
        hex: toHexBytes(txt),
        parts: [
            P("http headers", i, c1, txt.slice(0, i - 4).replace(/\r\n/g, " | ")),
            ...(i < txt.length ? [P("html body", txt.length - i, c2, "the actual webpage content")] : [])
        ]
    };
};

const A0 = 0xa1b2c3d5, B0 = 0x5e6f7a8c;
const tcp = (from, to, seq, ack, flags, fl, app, hop) => pkt({
    proto: "tcp", from, to,
    sp: from === "laptop" ? STATE.clientPort : STATE.serverPort,
    dp: from === "laptop" ? STATE.serverPort : STATE.clientPort,
    seq: intToHex(seq, 4), ack: intToHex(ack, 4), flags, fl, app,
    ...(hop || {})
});
const chL = () => clientHello().hex.length / 2, shL = () => serverHello().hex.length / 2;
const rqL = () => encApp(getHREQ()).hex.length / 2;

const getSteps = id => ({
    dns: [
        {
            label: "question", from: "laptop", to: "resolver",
            title: "dns query | ",
            cap: () => `“what's the ip of ${STATE.host}?”`,
            extra: () => {
                const tld = (STATE.host.split(".").pop() || "co").toLowerCase();
                return [
                    ["resolver", "root", `resolver asks root: who runs .${tld}?`],
                    ["root", "resolver", `root: ask the .${tld} tld server (${NODES.tld.ip})`],
                    ["resolver", "tld", `resolver asks .${tld}: who runs ${STATE.host}?`],
                    ["tld", "resolver", `.${tld}: ask ${NODES.auth.l}`],
                    ["resolver", "auth", `resolver asks ${NODES.auth.l}: whats the ip of ${STATE.host}?`],
                    ["auth", "resolver", `${NODES.web.ip} is the ip!`]
                ];
            },
            build: hop => pkt({ proto: "udp", from: "laptop", to: "resolver", sp: STATE.dnsPort, dp: 53, app: dnsQ(), ...(hop || {}) })
        },
        {
            label: "answer", from: "resolver", to: "laptop",
            title: "dns answer | ",
            cap: () => `${NODES.web.ip} travels back to your device`,
            build: hop => pkt({ proto: "udp", from: "resolver", to: "laptop", sp: 53, dp: STATE.dnsPort, app: dnsA(), ...(hop || {}) })
        }
    ],
    tcp: [
        { label: "syn", from: "laptop", to: "web", title: "tcp syn", cap: () => "SYN: “hi, can we talk?”", build: hop => tcp("laptop", "web", A0, 0, "02", "SYN flag: asking to open a connection", null, hop) },
        { label: "syn-ack", from: "web", to: "laptop", title: "tcp syn-ack", cap: () => "SYN-ACK: “sure, got your hello”", build: hop => tcp("web", "laptop", B0, A0 + 1, "12", "SYN + ACK flags: confirming your hello and replying", null, hop) },
        { label: "ack", from: "laptop", to: "web", title: "tcp ack", cap: () => "ACK: “great, connected”", build: hop => tcp("laptop", "web", A0 + 1, B0 + 1, "10", "ACK flag: connection is now open", null, hop) }
    ],
    tls: [
        { label: "clienthello", from: "laptop", to: "web", title: `tls clienthello | tcp ${STATE.serverPort}`, cap: () => `your browser says hello and names ${STATE.host} (sni)`, build: hop => tcp("laptop", "web", A0 + 1, B0 + 1, "18", "PSH + ACK flags: sending handshake data now", clientHello(), hop) },
        { label: "serverhello", from: "web", to: "laptop", title: `tls serverhello | tcp ${STATE.serverPort}`, cap: () => "server picks a cipher and sends its reply", build: hop => tcp("web", "laptop", B0 + 1, A0 + 1 + chL(), "18", "PSH + ACK flags: sending handshake reply now", serverHello(), hop) }
    ],
    http: [
        { label: "request (on the wire)", from: "laptop", to: "web", title: `http request, encrypted | tcp ${STATE.serverPort}`, cap: () => `GET / (${STATE.host}) goes out scrambled`, build: hop => tcp("laptop", "web", A0 + 1 + chL(), B0 + 1 + shL(), "18", "PSH + ACK flags: sending encrypted request", encApp(getHREQ()), hop) },
        { label: "response (on the wire)", from: "web", to: "laptop", title: `http response, encrypted | tcp ${STATE.serverPort}`, cap: () => "200 OK + the html comes back scrambled", build: hop => tcp("web", "laptop", B0 + 1 + shL(), A0 + 1 + chL() + rqL(), "18", "PSH + ACK flags: sending encrypted response", encApp(HRES), hop) },
        { label: "request (decrypted)", from: "laptop", to: "web", title: "what the server sees after decrypting", cap: () => "after decrypting, the server reads this", quiet: 1, build: () => { const a = plainApp(getHREQ(), LAYER_COLOR.l7, LAYER_COLOR.l7); return { binary: hex2bin(a.hex), parts: a.parts }; } },
        { label: "response (decrypted)", from: "web", to: "laptop", title: "what your browser sees after decrypting", cap: () => "and your browser reads this", quiet: 1, build: () => { const a = plainApp(HRES, LAYER_COLOR.l7, LAYER_COLOR.l7); return { binary: hex2bin(a.hex), parts: a.parts }; } }
    ]
})[id];

async function fly(w, a, b, cap, isActive = () => true, onHop = null, getPaused = () => false, baseTtl = STATE.ttl) {
    const path = route(a, b);
    if (!path || path.length < 2) return true;
    const flowLine = w.querySelector(".flow-line");
    const dot = w.querySelector(".pk");

    const waitUnpaused = async () => {
        while (getPaused() && isActive()) await delay(60);
        return isActive();
    };

    for (let i = 0; i < path.length - 1; i++) {
        if (!(await waitUnpaused())) return false;
        const from = path[i], to = path[i + 1];
        const A = NODES[from], B = NODES[to];
        w.querySelectorAll("line[data-e]").forEach(l => l.classList.remove("on"));
        w.querySelectorAll("g[data-n]").forEach(g => g.classList.remove("active"));

        const ln = w.querySelector(`[data-e="${from}-${to}"],[data-e="${to}-${from}"]`);
        if (ln) ln.classList.add("on");
        w.querySelector(`g[data-n="${from}"]`)?.classList.add("active");
        w.querySelector(`g[data-n="${to}"]`)?.classList.add("active");

        const dx = B.x - A.x, dy = B.y - A.y, dist = Math.hypot(dx, dy) || 1;
        const pad = 28;
        flowLine.setAttribute("x1", A.x + (dx / dist) * (pad * 0.4));
        flowLine.setAttribute("y1", A.y + (dy / dist) * (pad * 0.4));
        flowLine.setAttribute("x2", B.x - (dx / dist) * pad);
        flowLine.setAttribute("y2", B.y - (dy / dist) * pad);
        flowLine.classList.add("show");

        const curTtl = Math.max(0, baseTtl - i);
        w.querySelector(".cap").textContent = `${cap}`;

        if (curTtl === 0) {
            w.querySelector(".cap").textContent = `dropped at ${from}: ttl hit 0 — sending icmp time exceeded back to ${a}`;
            if (onHop) onHop({ hopFrom: from, hopTo: to, hopIdx: i, expired: true });
            return { expired: true, at: from, hopIdx: i };
        }

        if (onHop) onHop({ hopFrom: from, hopTo: to, hopIdx: i, from, to, ttl: baseTtl });

        const ok = await new Promise(r => {
            const dur = 1150;
            let elapsed = 0, last = performance.now();
            const f = n => {
                if (!isActive()) return r(false);
                if (!getPaused()) elapsed += n - last;
                last = n;
                const t = Math.min(elapsed / dur, 1);
                const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
                dot.setAttribute("cx", A.x + dx * e);
                dot.setAttribute("cy", A.y + dy * e);
                t < 1 ? requestAnimationFrame(f) : r(true);
            };
            requestAnimationFrame(f);
        });
        if (!ok) return false;

        let waited = 0;
        while (waited < 260) {
            if (!(await waitUnpaused())) return false;
            await delay(40);
            if (!getPaused()) waited += 40;
        }
    }
    if (isActive()) flowLine.classList.remove("show");
    return true;
}

function buildEditor(el, onChange) {
    const rows = [
        { id: "host",       k: "host",        label: "target host", ph: "osi.alimad.co",      val: STATE.host,        info: "looks up the real dns record and updates the diagram" },
        { id: "webIp",      n: "web", f: "ip", label: "target ip",  ph: "104.21.55.112",      val: NODES.web.ip,      info: "ip address of the website we are connecting to" },
        { id: "laptopIp",   n: "laptop", f: "ip", label: "your ip", ph: "192.168.1.42",       val: NODES.laptop.ip,   info: "your device's local ipv4 address" },
        { id: "resolverIp", n: "resolver", f: "ip", label: "resolver ip", ph: "1.1.1.1",      val: NODES.resolver.ip, info: "ip address of the dns server we ask first" },
        { id: "ttl",        k: "ttl",         label: "ttl",         ph: "64",                 val: STATE.ttl,         type: "number", min: 1, max: 255, info: "drops by 1 at every hop, stops the packet at 0" },
        { id: "clientPort", k: "clientPort",  label: "client port", ph: "54321",              val: STATE.clientPort,  type: "number", min: 1, max: 65535, info: "random port your browser uses for this tab" },
        { id: "serverPort", k: "serverPort",  label: "server port", ph: "443",                val: STATE.serverPort,  type: "number", min: 1, max: 65535, info: "port the web server listens on (443 = https)" },
        { id: "dnsPort",    k: "dnsPort",     label: "dns port",    ph: "40213",              val: STATE.dnsPort,     type: "number", min: 1, max: 65535, info: "random udp port your device uses for dns" },
        { id: "laptopMac",  n: "laptop", f: "mac", label: "your mac",   ph: "08:00:27:8e:75:11", val: NODES.laptop.mac, info: "hardware address of your network card" },
        { id: "routerMac",  n: "router", f: "mac", label: "router mac", ph: "00:1a:2b:3c:4d:5e", val: NODES.router.mac, info: "hardware address of your home router" },
        { id: "ispMac",     n: "isp",    f: "mac", label: "isp mac",    ph: "aa:bb:cc:11:22:33", val: NODES.isp.mac,    info: "hardware address of your isp router" },
        { id: "webMac",     n: "web",    f: "mac", label: "target mac", ph: "24:a4:3c:68:15:37", val: NODES.web.mac,    info: "hardware address of the final server's router" }
    ];

    const wrap = document.createElement("div");
    wrap.className = "net-edit";
    wrap.innerHTML = rows.map(r => `
        <div class="net-row" data-row="${r.id}">
            <label class="row-label" for="inp-${r.id}">${r.label}</label>
            <input
                id="inp-${r.id}"
                ${r.k ? `data-k="${r.k}"` : `data-n="${r.n}" data-f="${r.f}"`}
                type="${r.type || "text"}"
                ${r.min ? `min="${r.min}" max="${r.max}"` : ""}
                placeholder="${r.ph}"
                value="${r.val}"
            >
            <p class="row-info">${r.info}</p>
        </div>
    `).join("");

    const ttlInput = wrap.querySelector('input[data-k="ttl"]');
    const ttlInfo = ttlInput.nextElementSibling;
    const webIpInput = wrap.querySelector('input[data-n="web"][data-f="ip"]');
    const webIpInfo = webIpInput.nextElementSibling;

    wrap.querySelectorAll(".net-row").forEach(row => {
        const inp = row.querySelector("input");
        const infoEl = row.querySelector(".row-info");
        const { k, n, f } = inp.dataset;

        inp.addEventListener("input", () => {
            if (k === "host") {
                const domain = inp.value.trim();
                STATE.host = domain || "osi.alimad.co";
                syncTopoLabels();
                onChange();

                clearTimeout(infoEl._d);
                if (!domain) { typewrite(infoEl, "enter a domain name to resolve."); return; }
                typewrite(infoEl, `resolving ${domain}...`);
                infoEl._d = setTimeout(async () => {
                    const res = await resolveHostIp(domain);
                    if (inp.value.trim() !== domain) return;
                    if (res.ok) {
                        NODES.web.ip = res.ip;
                        webIpInput.value = res.ip;
                        webIpInput.classList.remove("bad");
                        syncTopoLabels();
                        typewrite(infoEl, `resolved to ${res.ip} (ttl ${res.ttl}s)`);
                        typewrite(webIpInfo, `updated from dns for ${domain}`);
                        onChange();
                    } else {
                        typewrite(infoEl, res.error);
                    }
                }, 350);
                return;
            }

            if (k) {
                const v = parseInt(inp.value, 10);
                if (!isNaN(v)) {
                    STATE[k] = k === "ttl" ? Math.max(1, Math.min(255, v)) : Math.max(1, Math.min(65535, v));
                    if (k === "ttl") typewrite(infoEl, `starting ttl set to ${STATE.ttl}`);
                    else typewrite(infoEl, `port updated to ${STATE[k]}`);
                }
                onChange();
                return;
            }

            if (n && f) {
                if (f === "ip") {
                    if (!isValidIp(inp.value)) {
                        inp.classList.add("bad");
                        typewrite(infoEl, "invalid ipv4 address");
                        return;
                    }
                    inp.classList.remove("bad");
                    NODES[n][f] = inp.value.trim();
                    syncTopoLabels();
                    typewrite(infoEl, `updated to ${NODES[n][f]}`);
                    onChange();
                } else if (f === "mac") {
                    const cleaned = cleanHex(inp.value);
                    if (!isHex(cleaned, 12)) {
                        inp.classList.add("bad");
                    } else {
                        inp.classList.remove("bad");
                        NODES[n][f] = fmtMac(inp.value);
                        syncTopoLabels();
                        onChange();
                    }
                    clearTimeout(infoEl._d);
                    if (cleaned.length < 6) {
                        typewrite(infoEl, "enter at least 6 hex chars for vendor lookup");
                        return;
                    }
                    typewrite(infoEl, "looking up mac vendor...");
                    infoEl._d = setTimeout(async () => {
                        const txt = formatMac(await getMacInfo(cleaned));
                        if (cleanHex(inp.value) === cleaned) typewrite(infoEl, txt);
                    }, 250);
                }
            }
        });
    });

    el.insertBefore(wrap, el.querySelector("button.submit"));

    const setVisible = (stepId, from, to, quiet) => {
        let show = [];
        if (quiet) {
            show = ["host"];
        } else if (stepId === "dns") {
            show = from === "laptop"
                ? ["host", "laptopIp", "resolverIp", "dnsPort", "ttl", "laptopMac", "routerMac"]
                : ["host", "webIp", "resolverIp", "laptopIp", "dnsPort", "ttl", "routerMac", "laptopMac"];
        } else {
            show = from === "laptop"
                ? ["host", "laptopIp", "webIp", "clientPort", "serverPort", "ttl", "laptopMac", "routerMac"]
                : ["host", "webIp", "laptopIp", "serverPort", "clientPort", "ttl", "ispMac", "routerMac", "laptopMac"];
        }
        const set = new Set(show);
        wrap.querySelectorAll(".net-row").forEach(row => {
            row.classList.toggle("hidden", !set.has(row.dataset.row));
        });
    };

    const setLocked = locked => {
        wrap.classList.toggle("locked", locked);
        wrap.querySelectorAll("input").forEach(inp => { inp.disabled = locked; });
    };

    return {
        setVisible,
        setLocked,
        setLiveTtl: (hopTtl, from, to) => {
            ttlInput.value = hopTtl;
            typewrite(ttlInfo, `hop ${from} -> ${to} · ttl now ${hopTtl}`);
        },
        resetTtl: () => {
            ttlInput.value = STATE.ttl;
            ttlInfo.textContent = "drops by 1 at every hop, stops the packet at 0";
        }
    };
}

function buildStep(el) {
    const id = el.dataset.step;
    el.className = "widget";
    el.innerHTML = `<div class="topo"></div><p class="cap">&nbsp;</p><div class="chips"></div><div class="binary-c" id="b-${id}"><div class="binary"></div></div><button class="submit"><b>${el.dataset.next || "continue"} &rarr;</b></button>`;
    drawTopo(el.querySelector(".topo"));
    const bc = el.querySelector(".binary-c"), chips = el.querySelector(".chips");
    let run = 0, activeIdx = 0, lastHop = null, paused = false, inFlight = false;

    const getS = () => getSteps(id);
    const getTitle = v => (typeof v.title === "function" ? v.title() : v.title);
    const rerenderCurrent = () => {
        const S = getS(), v = S[activeIdx];
        if (!v) return;
        const k = v.build(lastHop || undefined);
        renderBinary(bc, k.binary, getTitle(v), k.parts, iG(`hex_${bc.id}`) === null ? true : null);
    };

    const editor = buildEditor(el, rerenderCurrent);

    const btns = getS().map((v, i) => {
        const b = document.createElement("button");
        b.className = "chip";
        b.textContent = v.label;
        b.onclick = () => play(i);
        chips.appendChild(b);
        return b;
    });

    const pauseBtn = document.createElement("button");
    pauseBtn.className = "chip";
    pauseBtn.textContent = "pause";
    pauseBtn.onclick = () => {
        paused = !paused;
        pauseBtn.textContent = paused ? "play" : "pause";
        pauseBtn.classList.toggle("on", paused);
        el.classList.toggle("paused", paused);
        if (inFlight) editor.setLocked(!paused);
    };
    chips.appendChild(pauseBtn);

    const play = async i => {
        activeIdx = i;
        lastHop = null;
        paused = false;
        pauseBtn.textContent = "pause";
        pauseBtn.classList.remove("on");
        el.classList.remove("paused");
        const me = ++run, S = getS(), v = S[i];
        const isActive = () => me === run;
        btns.forEach((b, j) => b.classList.toggle("on", j === i));
        editor.setVisible(id, v.from, v.to, !!v.quiet);

        const renderHop = hop => {
            if (!isActive()) return;
            lastHop = hop || null;
            if (hop?.expired) {
                const orig = v.build({ ...hop, ttl: 0 });
                const origHex = orig.binary.match(/.{1,8}/g).map(b => parseInt(b, 2).toString(16).padStart(2, "0")).join("");
                const icmp = icmpTimeExceeded(hop.hopFrom, v.from, origHex.slice(28), hop);
                renderBinary(bc, icmp.binary, `icmp time exceeded | dropped at ${hop.hopFrom}`, icmp.parts, iG(`hex_${bc.id}`) === null ? true : null);
                editor.setLiveTtl(0, hop.hopFrom, hop.hopTo);
                return;
            }
            const k = v.build(hop);
            renderBinary(bc, k.binary, getTitle(v), k.parts, iG(`hex_${bc.id}`) === null ? true : null);
            if (hop) editor.setLiveTtl(Math.max(0, (hop.ttl ?? STATE.ttl) - hop.hopIdx), hop.hopFrom, hop.hopTo);
        };

        if (v.quiet) {
            inFlight = false;
            renderHop();
            editor.resetTtl();
            editor.setLocked(false);
            el.querySelector(".flow-line").classList.remove("show");
            el.querySelector(".cap").textContent = typeof v.cap === "function" ? v.cap() : v.cap;
            return true;
        }

        inFlight = true;
        editor.setLocked(true);
        const res = await fly(el, v.from, v.to, typeof v.cap === "function" ? v.cap() : v.cap, isActive, renderHop, () => paused);
        if (!isActive()) return false;

        if (res && res.expired) {
            await delay(450);
            if (!isActive()) return false;

            const orig = v.build({ hopFrom: res.at, hopTo: v.to, hopIdx: res.hopIdx, ttl: 0 });
            const origHex = orig.binary.match(/.{1,8}/g)
                .map(b => parseInt(b, 2).toString(16).padStart(2, "0")).join("");

            await fly(
                el,
                res.at,
                v.from,
                `icmp time exceeded from ${res.at}`,
                isActive,
                hop => {
                    if (!isActive()) return;
                    const icmp = icmpTimeExceeded(res.at, v.from, origHex.slice(28), hop);
                    renderBinary(
                        bc,
                        icmp.binary,
                        `icmp time exceeded | ${res.at} -> ${v.from}`,
                        icmp.parts,
                        iG(`hex_${bc.id}`) === null ? true : null
                    );
                    editor.setLiveTtl(Math.max(0, 64 - hop.hopIdx), hop.hopFrom, hop.hopTo);
                },
                () => paused,
                64
            );

            if (isActive()) {
                inFlight = false;
                editor.resetTtl();
                editor.setLocked(false);
            }
            return isActive();
        }

        if (!res) {
            if (isActive()) inFlight = false;
            return false;
        }

        const extra = typeof v.extra === "function" ? v.extra() : (v.extra || []);
        for (const [a, b, c] of extra) {
            if (!(await fly(el, a, b, c, isActive, hop => {
                if (!isActive()) return;
                renderHop({ ...hop, from: a, to: b });
            }, () => paused, 64))) {
                if (isActive()) inFlight = false;
                return false;
            }
        }

        if (isActive()) {
            inFlight = false;
            editor.resetTtl();
            editor.setLocked(false);
        }
        return isActive();
    };

    const startRun = run;
    (async () => {
        const len = getS().length;
        for (let i = 0; i < len; i++) {
            if (!(await play(i))) return;
            let waited = 0;
            while (waited < 800) {
                if (run !== startRun + i + 1) return;
                while (paused) {
                    if (run !== startRun + i + 1) return;
                    await delay(60);
                }
                await delay(40);
                if (!paused) waited += 40;
            }
        }
    })();
}
