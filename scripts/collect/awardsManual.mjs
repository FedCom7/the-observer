// Winners typed in by hand, from the organiser's own site, for editions Wikipedia has not
// written yet. Used only while the Wikipedia page has no categories: once it does, it wins.
const win = (name, film, people = null) => ({ name, nominees: [{ film, people, role: null, song: null, winner: true }] });

export const MANUAL = {
  nyfcc: {
    season: 2026,
    url: 'https://www.nyfcc.com/awards/',
    categories: [
      win('Best Film', 'You Can See Everything'),
      win('Best Director', 'Paper Tiger', 'James Gray'),
      win('Best Actor', 'The Only Living Pickpocket in New York', 'John Turturro'),
      win('Best Actress', 'Possible Love', 'Jeon Do-yeon'),
      win('Best Supporting Actor', 'Tony', 'Antonio Banderas'),
      win('Best Supporting Actress', 'Mouse', 'Sophie Okonedo'),
      win('Best Screenplay', 'Possible Love', 'Lee Chang-dong and Oh Jung-mi'),
      win('Best International Film', 'All of a Sudden'),
      win('Best Animated Film', 'Coyote vs. Acme'),
      win('Best Cinematography', 'Everytime', 'Gregory Oke'),
      win('Best Non-Fiction Film', 'Once Upon a Time in Harlem'),
      win('Best First Film', 'Blue Heron', 'Sophy Romvari'),
    ],
  },
};
