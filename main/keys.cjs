const { randomBytes, createCipheriv, createDecipheriv, scryptSync } = require('node:crypto');
const bytes = (n) => randomBytes(n);
function seal(key, scope, plain) {
  const nonce = bytes(12),
    c = createCipheriv('aes-256-gcm', key, nonce);
  c.setAAD(Buffer.from(scope));
  return Buffer.concat([nonce, c.update(plain), c.final(), c.getAuthTag()]);
}
function open(key, scope, data) {
  const d = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
  d.setAAD(Buffer.from(scope));
  d.setAuthTag(data.subarray(-16));
  return Buffer.concat([d.update(data.subarray(12, -16)), d.final()]);
}
function derive(pass, salt) {
  return scryptSync(pass, salt, 32, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
}
function wrap(key, pass) {
  const salt = bytes(16);
  return Buffer.concat([salt, seal(derive(pass, salt), 'MyLife-v1', key)]).toString('base64');
}
function unlock(header, pass, recover = false) {
  if (header.local) return Buffer.from(header.local, 'base64');
  try {
    const slot = Buffer.from(recover ? header.recovery : header.password, 'base64');
    return open(
      derive(recover ? pass.trim().toUpperCase() : pass, slot.subarray(0, 16)),
      'MyLife-v1',
      slot.subarray(16),
    );
  } catch {
    throw Error(recover ? '备用码不匹配，请检查所选年鉴。' : '密码不正确，请重试。');
  }
}
function validatePassword(pass) {
  if (typeof pass !== 'string' || !pass.trim()) throw Error('请输入密码，不能只填空格。');
  if (pass.length > 256) throw Error('密码最多可输入 256 个字符。');
}
function headerFor(key, pass, code) {
  if (!pass) return { version: 1, local: key.toString('base64') };
  validatePassword(pass);
  return { version: 1, password: wrap(key, pass), recovery: wrap(key, code) };
}
const recoveryCode = () => bytes(20).toString('hex').toUpperCase().match(/.{5}/g).join('-');
module.exports = { validatePassword, seal, open, unlock, headerFor, recoveryCode };
