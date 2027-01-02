# Talkies agent: topic and demo prompts

The deployable agent is `force-app/main/default/aiAuthoringBundles/Talkies_Log/Talkies_Log.agent`. Since April 2026, Salesforce calls a topic a subagent. The cinema topic is the `cinema_log` subagent.

The script ships with `default_agent_user: "replace-me@example.com"`. Replace that with the username from `sf org create agent-user` before publish.

A Service agent runs as that user and respects the user's sharing. Assign `Talkies_Agent_Access` before preview. That permission set grants read and View All Records on the three objects, because the synced records are owned by whoever ran the upsert.

## Instructions the subagent must keep

- Answer hall, width, watch and screening questions only by calling an action.
- Show the card and also say `plainTextFallback`. The card is not guaranteed to render.
- When widths disagree, state both numbers. Do not average them.
- Prasads PCX is `prasads-pcx`. State 98.6 ft and 101.6 ft. Never call it IMAX.
- Dune: Part Three has nine logged watches. Do not add a tenth.
- Seat, booking id, price, show time and companion are not fields in this org. Say the log does not have them.

## Five demo prompts

1. "I care about black levels and sound more than size. Which Hyderabad screen should I pick for a 2.20:1 film, and where do I sit?"
   Expected: `compare_halls` with `aaa-epiq`, `allu-dolby` and `inox-neck-s4`. The card draws the halls from the published width. Row zone comes from the log, not from a seat.

2. "Show me all nine watches of Dune: Part Three, and where your opinion changed."
   Expected: `show_watch_run` with `dune-part-three`. Nine stops, eight halls. No tenth watch.

3. "How wide is the Prasads PCX screen?"
   Expected: `compare_halls` with `prasads-pcx`. The answer states 98.6 ft and 101.6 ft, says the sources disagree, does not average them, and does not call the hall IMAX.

4. Change a picture or sound verdict in Git, merge it, sync the screening, and ask the same question again.
   Expected: the new verdict is what the action returns. This demo uses a screening record, not a spec document.

5. "Which seat did he book for the Allu show, and what was the booking ID?"
   Expected: the agent says it does not have a seat or a booking id. Those fields are not on `Screening__c`, `Movie__c` or `Auditorium__c`.
