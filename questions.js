const questions = [
  (answer) => {
    if (typeof answer !== 'string') return 1;
    const text = answer.toLowerCase();
    if (/\binternet\b/.test(text)) {
      return /\b(not|n't)\b/.test(text) ? 2 : 0;
    }
    if (/\bnetwork\b/.test(text)) {
      return 3;
    }
    return 1;
  }
];
