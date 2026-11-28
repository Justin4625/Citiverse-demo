// Everything the demo says, in one place: tools/voices.mjs records these lines, and js/tts.js finds
// the recordings by their exact words. Plain Dutch for 11-15, short sentences.

export const NOTICE = {
  title: 'Dit is een demo',
  lines: [
    'Normaal speel je Citiverse met gps. Je loopt dan zelf naar plekken in Rotterdam.',
    'In deze demo hoeft dat niet. Een Buddy laat je alles zien.',
  ],
  button: 'Start de demo',
};

export const here = (loc) => `Je staat nu bij ${loc.name}.`;

// One tip per tutorial step, said by the Buddy you started with.
export const TIPS = {
  rotate: 'Draai de kaart. Sleep met één vinger in een rondje.',
  zoomIn: 'Zoom in. Schuif twee vingers uit elkaar.',
  zoomOut: 'Zoom nu uit. Schuif je vingers naar elkaar toe.',
  stop1: 'Tik op mijn stop. Dan kun je mij helpen.',
  profile: 'Tik op het logo. Daar zie je je level en badges.',
  profileClose: 'Kijk maar rond. Klaar? Tik op het kruisje.',
  go: 'Tik op GO. Daar staan al je stempels.',
  route: 'Kijk maar rond. Klaar? Tik op de Route-knop die oplicht.',
  walk: 'We lopen erheen.',
  stop2: 'We zijn er! Tik op de stop.',
};

export const END = {
  title: 'Bedankt voor het spelen!',
  line: 'In de echte game zijn er nog veel meer stops en digitale rechten om te ontdekken.',
  button: 'Afsluiten',
};

// Which of the three designed Dutch voices each Buddy speaks with (tools/voices.mjs records them;
// js/tts.js looks them up as `<voice>|<text>`).
export const BUDDY_VOICE = {
  centraal: 'jongen',
  markthal: 'vrolijk',
  kubuswoningen: 'jongen',
  erasmusbrug: 'jongen',
  rechtbank: 'verteller',
  euromast: 'vrolijk',
  hetpark: 'jongen',
  politiebureau: 'vrolijk',
  stadhuis: 'jongen',
  bibliotheek: 'vrolijk',
};
