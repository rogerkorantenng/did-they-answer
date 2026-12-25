import saved from '../data/saved-readings.json';

export type Example = (typeof saved.examples)[number];
export const examples = saved.examples;

/** Three real letters in window envelopes. Pressing one opens it. */
export const Envelopes = ({ open, busy, opened }: { open: (e: Example) => void; busy?: boolean; opened?: string }) => <>
  {examples.map((e) => (
    <div key={e.id} class={`env${busy && e.letter === opened ? ' env-open' : ''}`}>
      <i class="env-flap" /><div class="env-letter" aria-hidden="true">{e.letter.slice(0, 420)}</div><i class="env-front" />
      <button type="button" disabled={busy} onClick={() => open(e)}>{e.label}</button>
    </div>
  ))}
</>;
