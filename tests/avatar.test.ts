import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_AVATAR_INPUT_BYTES,
  MAX_PHOTO_URL_LENGTH,
  sanitizePhotoURL,
  validateImageFile,
} from '../src/lib/avatarUpload';

function makeFakeFile(name: string, type: string, size: number): File {
  return { name, type, size } as unknown as File;
}

describe('Avatar Upload Validation', () => {
  it('accepts standard and uncommon image MIME types', () => {
    assert.equal(validateImageFile(makeFakeFile('pic.png', 'image/png', 1024)), null);
    assert.equal(validateImageFile(makeFakeFile('pic.jpg', 'image/jpeg', 2048)), null);
    assert.equal(validateImageFile(makeFakeFile('pic.webp', 'image/webp', 512)), null);
    assert.equal(validateImageFile(makeFakeFile('pic.gif', 'image/gif', 4096)), null);
    assert.equal(validateImageFile(makeFakeFile('pic.svg', 'image/svg+xml', 1024)), null);
    assert.equal(validateImageFile(makeFakeFile('pic.avif', 'image/avif', 1024)), null);
  });

  it('falls back to file extension when MIME type is empty', () => {
    assert.equal(validateImageFile(makeFakeFile('avatar.PNG', '', 1024)), null);
    assert.equal(validateImageFile(makeFakeFile('photo.webp', '', 1024)), null);
  });

  it('rejects non-image files, empty files, and oversized files', () => {
    assert.ok(validateImageFile(makeFakeFile('doc.pdf', 'application/pdf', 1024)));
    assert.ok(validateImageFile(makeFakeFile('empty.png', 'image/png', 0)));
    assert.ok(validateImageFile(makeFakeFile('huge.png', 'image/png', MAX_AVATAR_INPUT_BYTES + 1)));
  });
});

describe('sanitizePhotoURL', () => {
  it('allows https, http, local asset paths, and safe raster data URLs', () => {
    assert.equal(sanitizePhotoURL('https://example.com/a.png'), 'https://example.com/a.png');
    assert.equal(sanitizePhotoURL('/src/assets/images/bot.png'), '/src/assets/images/bot.png');
    const validWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    assert.equal(sanitizePhotoURL(validWebp), validWebp);
  });

  it('rejects unsafe schemes (javascript:, data:image/svg+xml) and oversized strings', () => {
    assert.equal(sanitizePhotoURL('javascript:alert(1)'), '');
    assert.equal(sanitizePhotoURL('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), '');
    const oversized = `data:image/png;base64,${'A'.repeat(MAX_PHOTO_URL_LENGTH)}`;
    assert.equal(sanitizePhotoURL(oversized), '');
  });
});
