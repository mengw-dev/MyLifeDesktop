// Only run on the new copy produced by release.ps1, never on the user's active journal.
const { Library, required } = require('../main/library.cjs');
const book = new Library(process.argv[2]);
try {
  required(
    !book.writer && !book.protected && book.list('entry').length === 1480,
    '请使用全新示例副本。',
  );
  const settings = book.read('prefs', 'user');
  if (settings?.title === '大学四年') {
    book.tx(() => book.put('prefs', 'user', { ...settings, title: '体验年鉴' }));
  }
  book.setWriter('12345678', true);
  book.verifyWriter('12345678');
} finally {
  book.close();
}
