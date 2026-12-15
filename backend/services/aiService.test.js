const assert = require('node:assert/strict');
const { test } = require('node:test');

// Load the real analyzer with offline dependencies. A cache hit avoids parsing
// and AI calls; an unexpected AI request fails the test immediately.
const keys = [];
const replacements = {
    openai: class OfflineOpenAI {
        constructor() {
            this.chat = { completions: { create: async () => {
                throw new Error('Unexpected AI request in offline test');
            } } };
        }
    },
    dotenv: { config() {} },
    './cacheService': {
        getCachedValue: async (key) => {
            keys.push(key);
            return 'cached fixture analysis';
        },
        setCachedValue: async () => {
            throw new Error('Unexpected cache write on cache hit');
        },
    },
};
const previous = new Map();
let analyzeDocument;
try {
    for (const [name, exports] of Object.entries(replacements)) {
        const id = require.resolve(name);
        previous.set(id, require.cache[id]);
        require.cache[id] = { exports };
    }
    ({ analyzeDocument } = require('./aiService'));
} finally {
    for (const [id, original] of previous) {
        if (original) require.cache[id] = original;
        else delete require.cache[id];
    }
}

async function cacheKeyFor(buffer, query) {
    const result = await analyzeDocument(buffer, 'application/pdf', query);
    assert.equal(result, 'cached fixture analysis');
    return keys.pop();
}

test('different PDFs sharing the old base64 prefix use different full-file SHA-256 keys', async (t) => {
    t.mock.method(console, 'log', () => {});
    const first = Buffer.from('%PDF-1.7\nshared header\nFirst document');
    const second = Buffer.from('%PDF-1.7\nshared header\nSecond document');
    assert.equal(first.toString('base64').slice(0, 20), second.toString('base64').slice(0, 20));

    const firstKey = await cacheKeyFor(first, 'Summarize');
    const secondKey = await cacheKeyFor(second, 'Summarize');
    assert.notEqual(firstKey, secondKey);
    assert.match(firstKey, /^analysis:[a-f0-9]{64}:Summarize$/);
    assert.match(secondKey, /^analysis:[a-f0-9]{64}:Summarize$/);
});

test('identical bytes and query reuse the same key', async (t) => {
    t.mock.method(console, 'log', () => {});
    const document = Buffer.from('%PDF-1.7\nSame document');
    assert.equal(
        await cacheKeyFor(document, 'Summarize'),
        await cacheKeyFor(Buffer.from(document), 'Summarize'),
    );
});

test('the same document with different queries uses different keys', async (t) => {
    t.mock.method(console, 'log', () => {});
    const document = Buffer.from('%PDF-1.7\nSame document');
    assert.notEqual(
        await cacheKeyFor(document, 'Summarize'),
        await cacheKeyFor(document, 'List key facts'),
    );
});
