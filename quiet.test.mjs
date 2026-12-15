import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuietPeriod} from './public/quiet.js';
test('automatic speech initially permitted',()=>{const q=createQuietPeriod();assert.equal(q.allowsAutomaticSpeech(q.snapshot(),0),true);});
test('interaction pauses automatic speech for eight seconds',()=>{const q=createQuietPeriod();q.interrupt(100);assert.equal(q.isQuiet(8099),true);assert.equal(q.isQuiet(8100),false);});
test('interaction during pause extends it',()=>{const q=createQuietPeriod();q.interrupt(100);q.interrupt(5000);assert.equal(q.isQuiet(8100),true);assert.equal(q.isQuiet(13000),false);});
test('late result cannot speak even after pause expires',()=>{const q=createQuietPeriod();const before=q.snapshot();q.interrupt(100);assert.equal(q.allowsAutomaticSpeech(before,20000),false);assert.equal(q.allowsAutomaticSpeech(q.snapshot(),20000),true);});
test('reset clears pause and invalidates previous requests',()=>{const q=createQuietPeriod();q.interrupt(100);const before=q.snapshot();q.reset();assert.equal(q.isQuiet(200),false);assert.equal(q.allowsAutomaticSpeech(before,200),false);});
