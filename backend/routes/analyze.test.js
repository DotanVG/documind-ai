const assert = require('node:assert/strict');
const { test } = require('node:test');
const express = require('express');
const request = require('supertest');
const errorHandler = require('../middleware/errorHandler');

// Install an offline analyzer before importing the existing route. Neither its
// production AI module nor a database/cache connection is started by this test.
const service = require.resolve('../services/aiService');
const prior = require.cache[service];
const calls = [];
let analyzeRoute;
try {
    require.cache[service] = {
        exports: {
            analyzeDocument: async (...args) => {
                calls.push(args);
                return 'fixture analysis';
            },
        },
    };
    analyzeRoute = require('./analyze');
} finally {
    if (prior) require.cache[service] = prior;
    else delete require.cache[service];
}

const app = express();
app.use('/api/analyze', analyzeRoute);
app.use(errorHandler);

test('passes an ordinary in-memory upload and its query to the analyzer', async (t) => {
    t.mock.method(console, 'log', () => {});
    calls.length = 0;
    const document = Buffer.from('A short plain text document.');
    const response = await request(app)
        .post('/api/analyze')
        .field('query', 'Summarize this document.')
        .attach('file', document, { filename: 'sample.txt', contentType: 'text/plain' });
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { result: 'fixture analysis' });
    assert.deepEqual(calls, [[document, 'text/plain', 'Summarize this document.']]);
});

test('still reports a missing query without calling the analyzer', async (t) => {
    t.mock.method(console, 'log', () => {});
    calls.length = 0;
    const response = await request(app)
        .post('/api/analyze')
        .attach('file', Buffer.from('A short plain text document.'), 'sample.txt');
    assert.equal(response.status, 400);
    assert.deepEqual(response.body, { error: 'No query provided' });
    assert.deepEqual(calls, []);
});
