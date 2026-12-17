import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { VoicePicker } from '../src/components/VoicePicker';
import { DEMO_MISS_MESSAGE } from '../src/services/ttsService';

describe('voice source presentation', () => {
  it.each(['kokoro', 'gemini', 'device'] as const)(
    'shows the selected %s voice without repeating the source icon',
    (engine) => {
      const html = renderToStaticMarkup(React.createElement(VoicePicker, {
        engine,
        groups: [],
        selectedId: '',
        onSelect: () => {},
      }));
      expect(html.match(/<svg\b/g)).toHaveLength(1);
      expect(html).toContain('aria-label="Select narrator voice"');
      expect(html).toContain('voice: Default Voice');
    },
  );
  it('offers the browser model instead of requiring a computer for Kokoro', () => {
    expect(DEMO_MISS_MESSAGE).toContain('your browser');
    expect(DEMO_MISS_MESSAGE).not.toContain('run Sagia Narrate on your computer');
  });
});
