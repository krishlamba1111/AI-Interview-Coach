export const HR_QUESTIONS = [
  "Tell me about yourself.",
  "Why should we hire you?",
  "What are your strengths?",
  "Why this company?",
  "Explain your projects.",
  "Where do you see yourself in five years?",
];

export const HR_BANK = HR_QUESTIONS.map((q, index) => ({
  q,
  tip: [
    "Summarize your current focus, relevant experience, and interest in the role.",
    "Connect two concrete achievements to the role.",
    "Pair a strength with a specific example.",
    "Connect your interests to the company's work.",
    "Explain the goal, your contribution, and the outcome.",
    "Describe the skills and responsibilities you hope to develop.",
  ][index],
}));
