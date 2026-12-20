// Buyer previews and authorised gifts use the same fields. Defaults supply
// only the fixed opening, soundtrack and optional branch wording.
function text(value, max, required = true) {
  if (typeof value !== 'string' || [...value].length > max || (required && !value.trim())) {
    throw new Error('Invalid apology text');
  }
  return value.trim();
}

function slots(values, size, max) {
  if (values === undefined) return [];
  if (!Array.isArray(values) || values.length !== size) throw new Error('Invalid apology choices');
  return Array.from(values, value => text(value, max, false));
}

export function storyConfig(payload, resolveMedia, defaults) {
  const { music = [] } = payload;
  if (!Array.isArray(music) || music.length > 1) throw new Error('Invalid apology soundtrack');
  const responses = slots(payload.responses, 5, 110);
  const notes = slots(payload.notes, 5, 320);
  const answers = slots(payload.answers, 6, 220);
  const { messages } = defaults;
  return {
    recipient: text(payload.recipient, 32),
    sender: text(payload.sender, 32),
    apology: text(payload.apology, 320),
    reflection: text(payload.message, 1200),
    promise: text(payload.promise, 320),
    music: music.length ? resolveMedia(music[0]) : defaults.music,
    messages: {
      introduction: messages.introduction,
      moods: messages.moods.map((mood, i) => ({
        ...mood, response: responses[i] || mood.response, note: notes[i] || mood.note,
      })),
      choices: messages.choices.map((choice, i) => ({ ...choice, answer: answers[i] || choice.answer })),
      writeAnswer: answers[4] || messages.writeAnswer,
      laterAnswer: answers[5] || messages.laterAnswer,
    },
  };
}
