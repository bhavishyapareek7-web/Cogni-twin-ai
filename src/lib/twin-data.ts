export type Slide = {
  title: string;
  bullets: string[];
  visual: string;
  narration: string;
};

export const lesson = {
  topic: "Anatomy of a Black Hole",
  subject: "Physics · Gravitation",
  slides: [
    {
      title: "What is a black hole?",
      bullets: [
        "A region where gravity is so intense that escape velocity exceeds the speed of light.",
        "Formed when a massive star collapses under its own weight.",
        "Defined entirely by three numbers: mass, spin and charge.",
      ],
      visual: "Collapsing star → singularity",
      narration:
        "Imagine squeezing the entire Sun into a city the size of Mumbai. That is the kind of density we're talking about.",
    },
    {
      title: "The Event Horizon",
      bullets: [
        "The spherical boundary where escape velocity equals the speed of light.",
        "Nothing that crosses it — not even light — can return.",
        "Its radius is the Schwarzschild radius, r = 2GM/c².",
      ],
      visual: "Sphere of no return",
      narration:
        "Think of a waterfall. Past a certain point the current is faster than you can swim. That point is the event horizon.",
    },
    {
      title: "The Singularity",
      bullets: [
        "At the very centre lies the singularity, where matter is crushed to a point of infinite density.",
        "Our current physics stops making predictions here.",
        "Quantum gravity is the missing piece.",
      ],
      visual: "Infinite density point",
      narration:
        "This is where general relativity throws up its hands and says: I don't know what happens next.",
    },
    {
      title: "The Photon Sphere",
      bullets: [
        "A region outside the horizon where gravity is strong enough to force light into circular orbits.",
        "Sits at 1.5 times the Schwarzschild radius.",
        "It creates the glowing ring you see in black hole images.",
      ],
      visual: "Light bending into orbit",
      narration:
        "Light itself goes into orbit here. In principle you could see the back of your own head.",
    },
  ] satisfies Slide[],
};

export const lessonQuiz = {
  question: "If a black hole's mass doubles, its Schwarzschild radius…",
  options: ["Stays the same", "Doubles", "Quadruples", "Halves"],
  answerIndex: 1,
  explanation: "r = 2GM/c² is linear in M, so doubling the mass doubles the radius.",
};
