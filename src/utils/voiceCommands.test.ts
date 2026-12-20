import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVoiceCommand } from './voiceCommands';

test('parseVoiceCommand recognizes search commands', () => {
  const res = parseVoiceCommand('Search for information about photosynthesis');
  assert.equal(res.kind, 'search');
  if (res.kind === 'search') {
    assert.equal(res.query, 'photosynthesis');
  }
});

test('parseVoiceCommand recognizes explain and ask commands', () => {
  const exp = parseVoiceCommand('Explain quantum entanglement.');
  assert.equal(exp.kind, 'ask');
  if (exp.kind === 'ask') {
    assert.ok(exp.prompt.toLowerCase().includes('quantum entanglement'));
    assert.ok(exp.prompt.toLowerCase().includes('step by step'));
  }

  const ask = parseVoiceCommand('Ask a question about Newton second law');
  assert.equal(ask.kind, 'ask');
});

test('parseVoiceCommand recognizes navigation, studio, settings, theme, and audio controls', () => {
  assert.equal(parseVoiceCommand('new chat').kind, 'new_chat');
  assert.equal(parseVoiceCommand('Open library').kind, 'navigate');
  assert.equal(parseVoiceCommand('Open voice assistant').kind, 'navigate');
  assert.equal(parseVoiceCommand('Create a lesson plan').kind, 'navigate');
  assert.equal(parseVoiceCommand('Generate a quiz').kind, 'navigate');
  assert.equal(parseVoiceCommand('Open settings').kind, 'open_settings');
  assert.deepEqual(parseVoiceCommand('Switch to dark mode'), {
    kind: 'set_theme',
    theme: 'dark',
    label: 'Switching to dark theme',
  });
  assert.equal(parseVoiceCommand('Stop audio').kind, 'stop_audio');
  assert.equal(parseVoiceCommand('Read last answer').kind, 'read_last');
});

test('parseVoiceCommand falls back to asking Sahi for open-ended questions', () => {
  const res = parseVoiceCommand('How do black holes form?');
  assert.equal(res.kind, 'ask');
  if (res.kind === 'ask') {
    assert.equal(res.prompt, 'How do black holes form');
  }
});
