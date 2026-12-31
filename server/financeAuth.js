import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const PASSWORD = process.env.FINANCE_PASSWORD || '';
const SESSION_MS = 12 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 10;

const sessions = new Map(); // token -> thời điểm hết hạn
const fails = new Map(); // ip -> { count, until }

const digest = (s) => createHash('sha256').update(String(s)).digest();

export function login(req, res) {
  if (!PASSWORD) {
    return res.status(503).json({ error: 'Chưa đặt FINANCE_PASSWORD trên máy chủ.' });
  }
  const now = Date.now();
  for (const [t, exp] of sessions) if (exp < now) sessions.delete(t);
  for (const [k, f] of fails) if (f.until < now) fails.delete(k);

  const entry = fails.get(req.ip);
  if (entry && entry.count >= MAX_FAILS) {
    return res.status(429).json({ error: 'Sai quá nhiều lần. Thử lại sau 15 phút.' });
  }
  if (!timingSafeEqual(digest(req.body?.password ?? ''), digest(PASSWORD))) {
    fails.set(req.ip, { count: (entry?.count || 0) + 1, until: now + WINDOW_MS });
    return res.status(401).json({ error: 'Sai mật khẩu, vui lòng thử lại.' });
  }
  fails.delete(req.ip);
  const token = randomBytes(32).toString('hex');
  sessions.set(token, now + SESSION_MS);
  res.json({ token });
}

function tokenOf(req) {
  return (req.get('authorization') || '').replace(/^Bearer /, '');
}

export function logout(req, res) {
  sessions.delete(tokenOf(req));
  res.json({ success: true });
}

export function requireFinance(req, res, next) {
  const exp = sessions.get(tokenOf(req));
  if (!exp || exp < Date.now()) {
    return res.status(401).json({ error: 'Phiên đăng nhập tài chính đã hết hạn.' });
  }
  res.set('Cache-Control', 'no-store');
  next();
}
