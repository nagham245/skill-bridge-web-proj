const { matchesSignature } = require('../../src/middleware/upload');

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

describe('upload content check (matchesSignature)', () => {
  test.each([
    ['application/pdf', Buffer.from('%PDF-1.7\n...')],
    ['image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])],
    ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00])],
    ['image/webp', Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')])],
    ['text/plain', Buffer.from('hello world')],
    [DOCX, Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14])],
  ])('accepts a real %s file', (mime, buf) => {
    expect(matchesSignature(mime, buf)).toBe(true);
  });

  test.each([
    ['application/pdf', Buffer.from('MZ fake executable')],
    ['image/png', Buffer.from('%PDF-1.7')],
    ['image/jpeg', Buffer.from('hello')],
    ['image/webp', Buffer.from('RIFF0000AVI ')],
    ['text/plain', Buffer.from([0x68, 0x00, 0x69])],
    [DOCX, Buffer.from('not a zip')],
  ])('rejects %s whose content does not match', (mime, buf) => {
    expect(matchesSignature(mime, buf)).toBe(false);
  });

  test('rejects unknown types and empty buffers', () => {
    expect(matchesSignature('application/x-msdownload', Buffer.from('MZ'))).toBe(false);
    expect(matchesSignature('application/pdf', Buffer.alloc(0))).toBe(false);
  });
});
