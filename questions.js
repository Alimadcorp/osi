const questions = [
  // q0: how did this page reach you?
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
  },
  // q1: drop it or resend it?
  (answer) => {
    if (typeof answer !== 'string') return 1;
    const text = answer.toLowerCase();
    if (/\b(resend|retransmit|again|retry|ask)\b/.test(text)) {
      return 0;
    } else if (/\b(drop)\b/.test(text)) {
      return 1;
    }
  }
];
