// Both the buyer's full preview and the authorised recipient use this adapter.
// Never fill a missing personal field from a fictional question or letter.
export function storyConfig(p, resolveMedia, sample) {
  const text = (value, max) => typeof value === 'string' && value.trim() && [...value].length <= max;
  const optional = (value, max) => value === undefined || value === '' || text(value, max);
  const only = (obj, keys) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(name => keys.includes(name));
  const validQuestion = q =>
    only(q, ['question', 'choices', 'answer', 'reaction', 'dare']) &&
    text(q.question, 120) && text(q.dare, 120) && optional(q.reaction, 120) &&
    Array.isArray(q.choices) && q.choices.length >= 2 && q.choices.length <= 6 &&
    q.choices.every(choice => text(choice, 60)) &&
    text(q.answer, 1) && 'ABCDEF'.slice(0, q.choices.length).includes(q.answer);
  if (!only(p, ['recipient', 'sender', 'message', 'closing_note', 'questions', 'music']) ||
      !text(p.recipient, 32) || !text(p.sender, 32) || !text(p.message, 600) ||
      !optional(p.closing_note, 300) || !Array.isArray(p.questions) ||
      !p.questions.length || p.questions.length > 20 || !p.questions.every(validQuestion) ||
      (p.music !== undefined && (!Array.isArray(p.music) || p.music.length > 1))) {
    throw new Error('Incomplete exam');
  }
  return {
    recipientName: p.recipient,
    senderName: p.sender,
    letter: p.message,
    closingNote: p.closing_note || '',
    questions: p.questions,
    music: p.music?.length ? resolveMedia(p.music[0]) : sample.music,
  };
}
