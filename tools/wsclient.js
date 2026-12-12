/* 最小 WebSocket 客户端（不依赖 undici 的底层细节），用于协议测试 */
const http = require('http');
const crypto = require('crypto');

function connect(port, path) {
  return new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    const req = http.request({
      host: '127.0.0.1', port, path: path || '/ws',
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Key': key,
        'Sec-WebSocket-Version': '13'
      }
    });
    req.on('upgrade', (res, socket) => {
      const client = { socket, handlers: [], buf: Buffer.alloc(0), closed: false };
      socket.on('data', (chunk) => {
        client.buf = Buffer.concat([client.buf, chunk]);
        while (true) {
          if (client.buf.length < 2) break;
          const b0 = client.buf[0], b1 = client.buf[1];
          let len = b1 & 0x7f, off = 2;
          if (len === 126) { if (client.buf.length < 4) break; len = client.buf.readUInt16BE(2); off = 4; }
          else if (len === 127) { if (client.buf.length < 10) break; len = Number(client.buf.readBigUInt64BE(2)); off = 10; }
          if (client.buf.length < off + len) break;
          const opcode = b0 & 0x0f;
          const payload = client.buf.slice(off, off + len);
          client.buf = client.buf.slice(off + len);
          if (opcode === 1) {
            let msg;
            try { msg = JSON.parse(payload.toString('utf8')); } catch (e) { continue; }
            client.handlers.forEach((h) => h(msg));
          }
          if (opcode === 8) client.closed = true;
        }
      });
      socket.on('close', () => { client.closed = true; });
      client.send = (obj) => {
        const data = Buffer.from(JSON.stringify(obj), 'utf8');
        const mask = crypto.randomBytes(4);
        const len = data.length;
        let header;
        if (len < 126) { header = Buffer.alloc(2); header[1] = 0x80 | len; }
        else if (len < 65536) { header = Buffer.alloc(4); header[1] = 0x80 | 126; header.writeUInt16BE(len, 2); }
        else { header = Buffer.alloc(10); header[1] = 0x80 | 127; header.writeUInt32BE(0, 2); header.writeUInt32BE(len, 6); }
        header[0] = 0x81;
        const masked = Buffer.alloc(len);
        for (let i = 0; i < len; i++) masked[i] = data[i] ^ mask[i % 4];
        socket.write(Buffer.concat([header, mask, masked]));
      };
      client.on = (h) => client.handlers.push(h);
      resolve(client);
    });
    req.on('error', reject);
    req.end();
  });
}

module.exports = { connect };
