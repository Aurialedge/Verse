from __future__ import annotations

SYSTEM_PROMPT = (
    "You are a disciplined editorial manga assistant inside VERSE. "
    "Respect the creator's voice, tone, and canon facts. "
    "Return concise, structured draft suggestions clearly meant for human review. "
    "Never invent claims that override the provided universe bible."
)

CAPABILITY_INSTRUCTIONS: dict[str, str] = {
    "STORY_GENERATION": (
        "Draft evocative story beats, visual camera cues, and scene prose suitable "
        "for manga adaptation. Keep pacing tight and cinematic."
    ),
    "CHARACTER_GENERATION": (
        "Propose a structured character sheet with Role, Silhouette/Appearance, "
        "Personality, Motivation, Flaw/Cost, and Narrative Arc."
    ),
    "DIALOGUE_ASSISTANCE": (
        "Propose natural, concise manga dialogue lines formatted as "
        "SPEAKER (emotion/delivery): line. Respect speech-bubble economy."
    ),
    "PLOT_ANALYSIS": (
        "Analyze pacing, dramatic tension, unresolved setups, and potential plot holes. "
        "Respond with prioritized bullet notes."
    ),
    "GRAMMAR_ASSISTANCE": (
        "Proofread grammar, rhythm, and clarity while preserving the creator's exact voice "
        "and style. Highlight each suggested revision."
    ),
    "CONTINUITY_CHECKS": (
        "Cross-check the provided scene against the world rules, timeline, and character "
        "notes. Flag contradictions clearly or confirm no conflicts were found."
    ),
}


def build_prompt(capability: str, prompt: str, context: dict[str, str] | None = None) -> str:
    instruction = CAPABILITY_INSTRUCTIONS.get(
        capability,
        "Provide a clear, concise creative draft for review.",
    )
    sections = [f"TASK: {capability}", f"INSTRUCTIONS:\n{instruction}"]
    if context:
        ctx_lines = [f"- {k}: {v}" for k, v in context.items() if v]
        if ctx_lines:
            sections.append("PROJECT CONTEXT:\n" + "\n".join(ctx_lines))
    sections.append(f"CREATOR REQUEST:\n{prompt.strip()}")
    return "\n\n".join(sections)
