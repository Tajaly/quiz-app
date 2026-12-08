# Power Quiz: live race accessibility

- Check the shared host screen and a player's phone separately; [the race test](../e2e/race.spec.ts)
  exercises both. On the host's open-answer wall, neither visible text nor screen-reader labels should
  reveal who wrote an answer or repeat a response the host has hidden.
- On phones, picking a multiple-choice answer is not the same as pressing **Submit answer**. Players can
  switch picks, and the last saved pick counts when the question closes. Don't announce a pick as locked in.
- Questions and reveals change without navigation. Announce those transitions once, not on every
  100 ms tick of `useRemainingMs`.
