// Hidden easter-egg anchors + copy for the /explore world (J3). All physical,
// all discovered by driving into things. Positions sit in clear gaps between the
// paths/spokes (see terrain.ts SPOKES) and are easy to nudge after a look.

/** Wishing well — near the plaza (north-east gap, off the spur). */
export const WELL_POS: [number, number] = [6, 9];
/** Mailbox — by the Contact court (beacon at [-30,32] after the S1 court swap). */
export const MAILBOX_POS: [number, number] = [-26.5, 27.5];
/** Smashable log pile — an open meadow woodland vignette. */
export const LOGPILE_POS: [number, number] = [16, 5];
/** Flower-pot bowling lane — the playground corner near the log pile. */
export const BOWLING_POS: [number, number] = [22, 12];

/** Proximity to trigger the well / mailbox (they also have colliders to bump). */
export const SECRET_RADIUS = 4.5;

// Rotating dev-fortunes for the wishing well (a fresh one each visit). Numbers
// match the reconciled résumé facts.
export const WELL_FORTUNES = [
  "123 bugs pulled at Necxis — statistically, some were mine.",
  "190 open-source contributions and counting.",
  "May your builds be green and your merges clean.",
  "150 commits planted in a year. The garden grows.",
  "Ship it — you can always refactor next season.",
  "Hacktoberfest survivor. Ask me about the tote bag.",
];

// The mailbox letter — the human version of the Contact court.
export const MAILBOX_LETTER = {
  note: "Hi, I'm Vishal — a full-stack dev who likes shipping things that work. If you're hiring (or just want to talk shop), my door's open.",
  email: "vishal2983kumar@gmail.com",
};
