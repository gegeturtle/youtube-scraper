export function buildVideoSummarySourcePrompt(videoUrl: string) {
  return [
    "Analyze the attached public YouTube video itself, using its spoken content and visuals where relevant.",
    "Video URL: " + videoUrl,
    "Write a concise note capturing the video's central subject, specific ideas or techniques it explores, and the practical insight a software developer could gain by watching it.",
    "Use only information supported by the video. Do not use or infer details from outside metadata. If the video content is unavailable, say so plainly.",
    "Return plain text only, in 2–4 sentences.",
  ].join("\n");
}

export function buildDailySummaryPrompt(videoNotes: string[]) {
  return [
    "Write one concise, cohesive paragraph presenting the source notes as today's digest for software developers.",
    "Refer to the subjects as part of today's digest. Briefly connect the most useful ideas and say what developers can explore by watching; recommend one specific idea to start with only when the notes support it.",
    "Use a warm, polished, thoughtful, forward-looking editorial voice. Do not use generic framing such as 'this collection of videos' or 'these videos'. Do not list or simply concatenate the notes. Use only claims grounded in the notes; do not invent connections.",
    "Keep the paragraph to 45-65 words. Return only one paragraph, with no heading, bullets, quotation marks, or markdown.",
    "",
    "Source notes:",
    ...videoNotes.map((note, index) => `${index + 1}. ${note}`),
  ].join("\n");
}
